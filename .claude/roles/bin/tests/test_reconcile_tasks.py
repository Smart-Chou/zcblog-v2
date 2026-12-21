import contextlib
import importlib.util
import io
import json
import math
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]
SCRIPT = BIN_DIR / "reconcile-tasks.py"


def load_reconcile_module():
    spec = importlib.util.spec_from_file_location("reconcile_tasks", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def git(repo: Path, *args: str) -> str:
    result = subprocess.run(["git", "-C", str(repo), *args], text=True, capture_output=True)
    if result.returncode != 0:
        raise AssertionError(f"git {' '.join(args)} failed: {result.stderr}")
    return result.stdout.strip()


class ReconcileTasksTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="reconcile-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.repo = self.tmp / "repo"
        self.state = self.tmp / "state"
        self.bots = self.tmp / "bots"
        self.items_db = self.tmp / "bot-items.sqlite"
        self.look_around = self.tmp / "bot-look-around.json"
        self.real_git = shutil.which("git")
        assert self.real_git, "git is required for reconcile-tasks tests"
        self.fake_git_dir = self.tmp / "fake-git-bin"
        self.fake_git_dir.mkdir()
        self._write_fake_git()
        self.no_git_dir = self.tmp / "no-git-bin"
        self.no_git_dir.mkdir()
        self._build_fixture()

    def _write_fake_git(self):
        fake = self.fake_git_dir / "git"
        fake.write_text(
            f"""#!{sys.executable}
import os
import sys
import time

args = sys.argv[1:]
fail = os.environ.get("FAKE_GIT_FAIL", "")
if fail and any(arg == fail for arg in args):
    print("fake git failure: " + fail, file=sys.stderr)
    sys.exit(int(os.environ.get("FAKE_GIT_FAIL_EXIT", "1")))
delay = float(os.environ.get("FAKE_GIT_SLEEP", "0"))
sleep_match = os.environ.get("FAKE_GIT_SLEEP_MATCH", "")
if delay and (not sleep_match or any(arg == sleep_match for arg in args)):
    time.sleep(delay)
list_file = os.environ.get("FAKE_GIT_WORKTREE_LIST_FILE", "")
if list_file and "worktree" in args and "list" in args:
    with open(list_file, encoding="utf-8") as fh:
        sys.stdout.write(fh.read())
    sys.exit(0)
os.execv({self.real_git!r}, [{self.real_git!r}, *args])
""",
            encoding="utf-8",
        )
        fake.chmod(0o755)

    @contextlib.contextmanager
    def _env(self, **updates):
        old = {key: os.environ.get(key) for key in updates}
        os.environ.update(updates)
        try:
            yield
        finally:
            for key, value in old.items():
                if value is None:
                    os.environ.pop(key, None)
                else:
                    os.environ[key] = value

    def _fake_git_env(self, **extra):
        env = {"PATH": f"{self.fake_git_dir}:{os.environ['PATH']}"}
        env.update(extra)
        return env

    def _new_repo(self, name: str) -> Path:
        repo = self.tmp / name
        repo.mkdir(parents=True)
        git(repo, "init", "-b", "main")
        git(repo, "config", "user.email", "test@example.com")
        git(repo, "config", "user.name", "Test")
        (repo / "README.md").write_text("init\n", encoding="utf-8")
        git(repo, "add", "README.md")
        git(repo, "commit", "-m", "init")
        return repo

    def _build_fixture(self):
        repo = self.repo
        repo.mkdir()
        git(repo, "init", "-b", "main")
        git(repo, "config", "user.email", "test@example.com")
        git(repo, "config", "user.name", "Test")
        (repo / "README.md").write_text("init\n", encoding="utf-8")
        git(repo, "add", "README.md")
        git(repo, "commit", "-m", "init")

        (repo / "pr.txt").write_text("pr\n", encoding="utf-8")
        git(repo, "add", "pr.txt")
        git(repo, "commit", "-m", "fix: test (#47)")
        self.pr_sha = git(repo, "rev-parse", "HEAD")

        git(repo, "checkout", "-b", "card/merged-card")
        (repo / "merged.txt").write_text("merged\n", encoding="utf-8")
        git(repo, "add", "merged.txt")
        git(repo, "commit", "-m", "card merged")
        self.card_sha = git(repo, "rev-parse", "HEAD")
        git(repo, "checkout", "main")
        git(repo, "cherry-pick", self.card_sha)
        self.main_sha = git(repo, "rev-parse", "HEAD")

        git(repo, "checkout", "-b", "feature/merged-non-card")
        (repo / "feature.txt").write_text("feature\n", encoding="utf-8")
        git(repo, "add", "feature.txt")
        git(repo, "commit", "-m", "feature merged")
        feature_sha = git(repo, "rev-parse", "HEAD")
        git(repo, "checkout", "main")
        git(repo, "cherry-pick", feature_sha)

        git(repo, "checkout", "-b", "card/wt-merged")
        (repo / "wt.txt").write_text("wt\n", encoding="utf-8")
        git(repo, "add", "wt.txt")
        git(repo, "commit", "-m", "worktree merged")
        wt_sha = git(repo, "rev-parse", "HEAD")
        git(repo, "checkout", "main")
        git(repo, "cherry-pick", wt_sha)
        self.worktree_path = self.tmp / "wt-merged"
        git(repo, "worktree", "add", str(self.worktree_path), "card/wt-merged")

        git(repo, "checkout", "-b", "card/wip")
        (repo / "wip.txt").write_text("wip\n", encoding="utf-8")
        git(repo, "add", "wip.txt")
        git(repo, "commit", "-m", "wip")
        git(repo, "checkout", "main")

        cards = self.state / "cards"
        cards.mkdir(parents=True)
        (cards / "merged-card.md").write_text("# Card: merged-card\n\n- 目标（一句话）：test\n", encoding="utf-8")
        (self.state / "backlog.md").write_text(
            "\n".join(
                [
                    "# Backlog",
                    "",
                    "| # | 任务（一句话） | 优先级 | 提出日期 | 状态 | 备注 |",
                    "|---|---|---|---|---|---|",
                    "| 1 | 完成的任务 | P1 | 2026-12-16 | 已合入 main 并 push | note |",
                    "| 2 | 进行中的任务 | P1 | 2026-12-17 | 进行中 | note |",
                ]
            )
            + "\n",
            encoding="utf-8",
        )

        for slug, bot_id, name in (
            ("planner", "planner-id", "Planner"),
            ("builder", "builder-id", "Builder"),
            ("content-ops", "content-id", "Content-ops"),
        ):
            bot_dir = self.bots / slug
            bot_dir.mkdir(parents=True)
            (bot_dir / "bot.json").write_text(json.dumps({"id": bot_id, "name": name}), encoding="utf-8")

        now = 1797603450495
        look_around = {
            "bots": {
                "planner-id": {
                    "suggestions": [
                        {"id": "s1", "title": "IndexNow 全量推送", "status": "open", "createdAt": now},
                        {
                            "id": "s6",
                            "title": "清理残留分支",
                            "why": "PR #47 已合入，但本地仍有残留分支待清理。",
                            "status": "open",
                            "createdAt": now,
                        },
                        {
                            "id": "s8",
                            "title": "处理历史缓存",
                            "why": f"改动已由 {self.pr_sha[:10]} 完成，确认是否需要补记录。",
                            "ask": "确认是否还要继续处理。",
                            "status": "open",
                            "createdAt": now,
                        },
                        {
                            "id": "s9",
                            "title": "跟进遗留事项",
                            "why": "巡检发现一条遗留记录。",
                            "ask": "确认是否关闭：关联 item #2 已处理。",
                            "status": "open",
                            "createdAt": now,
                        },
                    ]
                },
                "builder-id": {
                    "suggestions": [
                        {"id": "s2", "title": "给 paid-keys 补 .gitignore 规则", "status": "started", "createdAt": now},
                        {"id": "s3", "title": "给 paid-keys 补 .gitignore 规则", "status": "started", "createdAt": now},
                        {"id": "s5", "title": "合并 PR 47 的文档改动", "status": "open", "createdAt": now},
                    ]
                },
                "content-id": {
                    "suggestions": [
                        {"id": "s4", "title": "给 paid-keys 补 .gitignore 规则", "status": "replaced", "createdAt": now},
                        {"id": "s7", "title": "修复 A11y nightly 构建", "status": "started", "createdAt": now},
                    ]
                },
            }
        }
        self.look_around.write_text(json.dumps(look_around, ensure_ascii=False), encoding="utf-8")

        connection = sqlite3.connect(self.items_db)
        connection.executescript(
            """
            CREATE TABLE items (
                uid TEXT PRIMARY KEY,
                number INTEGER,
                owner_bot_id TEXT,
                title TEXT,
                description TEXT,
                close_note TEXT,
                status TEXT,
                created_at INTEGER,
                updated_at INTEGER
            );
            CREATE TABLE item_links (item_uid TEXT, kind TEXT, ref TEXT);
            CREATE TABLE item_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_uid TEXT,
                kind TEXT,
                actor TEXT,
                data TEXT,
                created_at INTEGER
            );
            """
        )
        items = [
            ("u1", 1, "planner-id", "IndexNow 全量推送", "", "", "done"),
            ("u2", 2, "builder-id", "修复 A11y nightly 构建", "", "", "done"),
            (
                "u3",
                3,
                "planner-id",
                "H-18 页头对比度",
                f"卡规格：`.claude/state/cards/merged-card.md`；已合入 main：cherry-pick {self.card_sha} → {self.main_sha}",
                "",
                "waiting",
            ),
            ("u4", 4, "builder-id", "未合入的任务", "", "", "waiting"),
            ("u5", 5, "builder-id", "重复任务标题", "", "", "done"),
            ("u6", 6, "builder-id", "重复任务标题", "", "", "done"),
        ]
        for uid, number, owner, title, description, close_note, status in items:
            connection.execute(
                "INSERT INTO items (uid, number, owner_bot_id, title, description, close_note, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (uid, number, owner, title, description, close_note, status, now, now),
            )
        connection.execute(
            "INSERT INTO item_events (item_uid, kind, actor, data, created_at) VALUES (?, ?, ?, ?, ?)",
            ("u3", "status", "bot", json.dumps({"from": "working", "to": "waiting", "note": "已合入 main"}, ensure_ascii=False), now),
        )
        connection.commit()
        connection.close()

    def _run(self, *extra: str, env_extra=None) -> subprocess.CompletedProcess[str]:
        env = {**os.environ}
        if env_extra:
            env.update(env_extra)
        return subprocess.run(
            [
                sys.executable,
                str(SCRIPT),
                "--repo",
                str(self.repo),
                "--state-dir",
                str(self.state),
                "--items-db",
                str(self.items_db),
                "--look-around",
                str(self.look_around),
                "--bots-dir",
                str(self.bots),
                "--base",
                "main",
                *extra,
            ],
            text=True,
            capture_output=True,
            env=env,
        )

    def _add_open_suggestions(self, entries):
        data = json.loads(self.look_around.read_text(encoding="utf-8"))
        data["bots"]["planner-id"]["suggestions"].extend(entries)
        self.look_around.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    def test_json_report_findings(self):
        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        counts = report["counts"]
        self.assertEqual(counts["suggestions"], 9)
        self.assertEqual(counts["suggestion_clusters"], 1)
        self.assertEqual(counts["open_suggestions"], 5)
        self.assertEqual(counts["open_suggestions_with_stale_evidence"], 4)
        self.assertEqual(counts["open_suggestions_with_active_evidence"], 1)
        self.assertEqual(counts["started_suggestions_matching_closed_items"], 1)
        self.assertEqual(counts["stale_open_items"], 1)
        self.assertEqual(counts["duplicate_item_clusters"], 1)
        self.assertEqual(counts["merged_worktrees"], 1)
        self.assertEqual(counts["stale_branches"], 2)
        self.assertEqual(counts["backlog_completed_rows"], 1)

        cluster = report["suggestion_clusters"][0]
        self.assertEqual(cluster["size"], 3)
        self.assertEqual(cluster["bots"], ["Builder", "Content-ops"])
        self.assertIn("same-title", cluster["reasons"])

        open_by_title = {entry["title"]: entry for entry in report["open_suggestions"]}
        indexnow = open_by_title["IndexNow 全量推送"]
        self.assertTrue(any("#1" in item for item in indexnow["stale_evidence"]))
        self.assertEqual(indexnow["active_evidence"], [])
        pr47 = open_by_title["合并 PR 47 的文档改动"]
        self.assertTrue(any("PR #47" in item for item in pr47["stale_evidence"]))
        cleanup = open_by_title["清理残留分支"]
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(any("已合入 worktree" in item for item in cleanup["active_evidence"]))
        self.assertTrue(any("本地分支待清理" in item for item in cleanup["active_evidence"]))
        sha_hit = open_by_title["处理历史缓存"]
        self.assertTrue(any(self.pr_sha[:10] in item for item in sha_hit["stale_evidence"]))
        self.assertEqual(sha_hit["active_evidence"], [])
        item_hit = open_by_title["跟进遗留事项"]
        self.assertTrue(any("显式引用 item #2 已关闭" in item for item in item_hit["stale_evidence"]))
        self.assertEqual(item_hit["active_evidence"], [])
        self.assertEqual(indexnow["id"], "s1")
        self.assertEqual(indexnow["bot_id"], "planner-id")

        started = report["started_closed_matches"][0]
        self.assertEqual(started["item_number"], 2)
        self.assertEqual(started["id"], "s7")
        self.assertEqual(started["bot_id"], "content-id")

        stale = report["stale_open_items"][0]
        self.assertEqual(stale["number"], 3)
        self.assertTrue(any("cherry-pick" in item for item in stale["evidence"]))

        self.assertEqual(report["merged_worktrees"][0]["branch"], "card/wt-merged")
        self.assertEqual(
            [entry["branch"] for entry in report["stale_branches"]],
            ["card/merged-card", "feature/merged-non-card"],
        )
        self.assertEqual(report["backlog_completed"][0]["number"], "1")

    def test_markdown_output_to_file(self):
        out = self.state / "reports" / "report.md"
        result = self._run("--out", str(out))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("wrote", result.stdout)
        text = out.read_text(encoding="utf-8")
        self.assertIn("# 任务对账报告", text)
        self.assertIn("## 1. 重复建议簇", text)
        self.assertIn("## 5. 已合入但残留的 worktree", text)
        self.assertIn("card/wt-merged", text)
        self.assertIn("## 6. 已合入但未删的本地分支", text)
        self.assertIn("feature/merged-non-card", text)
        self.assertIn("| id | bot_id | bot |", text)
        self.assertIn("stale_evidence", text)
        self.assertIn("active_evidence", text)
        self.assertIn("## 7. backlog 中已完成但仍在队列的行", text)

    def test_out_outside_state_dir_is_rejected(self):
        out = self.tmp / "report.md"
        result = self._run("--out", str(out))
        self.assertEqual(result.returncode, 2)
        self.assertIn("--out must be inside state dir", result.stderr)
        self.assertFalse(out.exists())

    def test_residue_cleanup_flips_to_stale_evidence_when_branches_are_gone(self):
        git(self.repo, "worktree", "remove", "--force", str(self.worktree_path))
        git(self.repo, "branch", "-D", "card/merged-card", "card/wt-merged", "feature/merged-non-card")

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        counts = report["counts"]
        self.assertEqual(counts["merged_worktrees"], 0)
        self.assertEqual(counts["stale_branches"], 0)
        self.assertEqual(counts["open_suggestions_with_active_evidence"], 0)
        self.assertEqual(counts["open_suggestions_with_stale_evidence"], 5)

        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["active_evidence"], [])
        self.assertTrue(any("已无已合入的残留" in item for item in cleanup["stale_evidence"]))

    def test_cleanup_title_requires_action_and_branch_or_worktree_object(self):
        mod = load_reconcile_module()
        for title in (
            "清理残留分支",
            "清理已合入 worktree",
            "删除旧 worktree",
            "分支清理",
            "cleanup stale branches",
        ):
            with self.subTest(cleanup=title):
                self.assertTrue(mod.is_cleanup_title(title))
        for title in (
            "排查残留连接泄漏",
            "处理历史残留",
            "分析残留 worktree 原因",
            "修复残留缓存",
        ):
            with self.subTest(not_cleanup=title):
                self.assertFalse(mod.is_cleanup_title(title))

        git(self.repo, "worktree", "remove", "--force", str(self.worktree_path))
        git(self.repo, "branch", "-D", "card/merged-card", "card/wt-merged", "feature/merged-non-card")
        now = 1797603450495
        self._add_open_suggestions(
            [
                {
                    "id": "neg-residue-connection",
                    "title": "排查残留连接泄漏",
                    "why": "持续观察连接数，不需要清理分支。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-residue-worktree",
                    "title": "分析残留 worktree 原因",
                    "why": "先确认根因。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "pos-cleanup-worktree",
                    "title": "删除已合入 worktree",
                    "why": "已合入 main。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "pos-cleanup-branch",
                    "title": "清理本地分支",
                    "why": "已合入 main。",
                    "status": "open",
                    "createdAt": now,
                },
            ]
        )

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        by_id = {entry["id"]: entry for entry in report["open_suggestions"]}
        for identifier in ("neg-residue-connection", "neg-residue-worktree"):
            with self.subTest(identifier=identifier):
                self.assertEqual(by_id[identifier]["stale_evidence"], [])
                self.assertEqual(by_id[identifier]["active_evidence"], [])
        for identifier in ("pos-cleanup-worktree", "pos-cleanup-branch"):
            with self.subTest(identifier=identifier):
                self.assertTrue(
                    any("已无已合入的残留" in item for item in by_id[identifier]["stale_evidence"])
                )

    def test_pr_and_commit_references_are_not_treated_as_resolved(self):
        now = 1797603450495
        short_sha = self.pr_sha[:10]
        self._add_open_suggestions(
            [
                {
                    "id": "neg-pr-regression",
                    "title": "修复 PR #47 引入的回归",
                    "why": "PR #47 已在 base 中，但回归仍待修复。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-pr-rollback",
                    "title": "回滚 PR #47 的改动",
                    "why": "PR #47 引入问题。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-pr-refs",
                    "title": "整理 refs PR #47 记录",
                    "why": "仅记录引用。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-sha-rollback",
                    "title": f"回滚 commit {short_sha}",
                    "why": "恢复该提交前的行为。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-sha-regression",
                    "title": f"修复 {short_sha} 引入的回归",
                    "why": "该提交在 base 中，但引入的回归待修复。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "pos-pr-merge",
                    "title": "合并 PR #47 的文档改动",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "pos-sha-complete",
                    "title": f"核对 {short_sha} 的落地记录",
                    "why": f"commit {short_sha} 已合入 main。",
                    "status": "open",
                    "createdAt": now,
                },
            ]
        )

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        by_id = {entry["id"]: entry for entry in report["open_suggestions"]}
        for identifier in (
            "neg-pr-regression",
            "neg-pr-rollback",
            "neg-pr-refs",
            "neg-sha-rollback",
            "neg-sha-regression",
        ):
            with self.subTest(identifier=identifier):
                self.assertEqual(by_id[identifier]["stale_evidence"], [])
                self.assertEqual(by_id[identifier]["active_evidence"], [])
        self.assertTrue(any("PR #47" in item for item in by_id["pos-pr-merge"]["stale_evidence"]))
        self.assertTrue(
            any(short_sha in item for item in by_id["pos-sha-complete"]["stale_evidence"])
        )

    def test_missing_look_around_fails(self):
        self.look_around.unlink()
        result = self._run("--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("look-around file not found", result.stderr)


    def test_collect_git_state_worktree_states(self):
        mod = load_reconcile_module()
        repo = self.repo

        wt_unmerged = self.tmp / "wt-unmerged"
        git(repo, "worktree", "add", "-q", str(wt_unmerged), "card/wip")

        wt_dirty = self.tmp / "wt-dirty-merged"
        git(repo, "worktree", "add", "-q", "-b", "card/dirty-merged", str(wt_dirty), "main")
        (wt_dirty / "untracked.txt").write_text("dirty\n", encoding="utf-8")

        wt_locked = self.tmp / "wt-locked-merged"
        git(repo, "worktree", "add", "-q", "-b", "card/locked-merged", str(wt_locked), "main")
        git(repo, "worktree", "lock", str(wt_locked))

        wt_prunable = self.tmp / "wt-prunable"
        git(repo, "worktree", "add", "-q", "-b", "card/prunable", str(wt_prunable), "main")
        shutil.rmtree(wt_prunable)

        wt_detached = self.tmp / "wt-detached"
        git(repo, "worktree", "add", "-q", "--detach", str(wt_detached), "main")

        git(repo, "checkout", "-b", "feature/done")
        (repo / "feature-done.txt").write_text("done\n", encoding="utf-8")
        git(repo, "add", "feature-done.txt")
        git(repo, "commit", "-m", "feature done")
        feature_sha = git(repo, "rev-parse", "HEAD")
        git(repo, "checkout", "main")
        git(repo, "cherry-pick", feature_sha)
        wt_feature = self.tmp / "wt-feature"
        git(repo, "worktree", "add", "-q", str(wt_feature), "feature/done")

        wt_base = self.tmp / "wt-base"
        git(repo, "worktree", "add", "-q", "--force", str(wt_base), "main")

        worktrees, _stale = mod.collect_git_state(repo, "main")
        by_path = {row["path"]: row for row in worktrees}

        def row(path: Path) -> dict:
            return by_path[str(path.resolve())]

        self.assertEqual(row(self.worktree_path)["state"], "merged")
        self.assertTrue(row(self.worktree_path)["merged"])
        self.assertEqual(row(wt_feature)["state"], "merged")
        self.assertTrue(row(wt_feature)["merged"])

        dirty = row(wt_dirty)
        self.assertEqual(dirty["state"], "dirty")
        self.assertFalse(dirty["merged"])

        locked = row(wt_locked)
        self.assertEqual(locked["state"], "locked")
        self.assertFalse(locked["merged"])

        prunable = row(wt_prunable)
        self.assertEqual(prunable["state"], "prunable")
        self.assertFalse(prunable["merged"])

        detached = row(wt_detached)
        self.assertEqual(detached["state"], "detached")
        self.assertEqual(detached["branch"], "")
        self.assertFalse(detached["merged"])

        base = row(wt_base)
        self.assertEqual(base["state"], "base")
        self.assertFalse(base["merged"])

        unmerged = row(wt_unmerged)
        self.assertEqual(unmerged["state"], "unmerged")
        self.assertFalse(unmerged["merged"])
        self.assertGreaterEqual(unmerged["unapplied"], 1)

        merged_branches = {w["branch"] for w in worktrees if w["merged"]}
        self.assertEqual(merged_branches, {"card/wt-merged", "feature/done"})

    def test_collect_git_state_missing_worktree_path(self):
        mod = load_reconcile_module()
        gone = self.tmp / "gone-worktree"
        list_file = self.tmp / "worktree-list.txt"
        list_file.write_text(
            f"worktree {self.repo}\n"
            "HEAD 1234567\n"
            "branch refs/heads/main\n"
            "\n"
            f"worktree {gone}\n"
            "HEAD 1234567\n"
            "branch refs/heads/card/missing\n",
            encoding="utf-8",
        )
        env = self._fake_git_env(FAKE_GIT_WORKTREE_LIST_FILE=str(list_file))
        with self._env(**env):
            worktrees, _stale = mod.collect_git_state(self.repo, "main")
        self.assertEqual(len(worktrees), 1)
        self.assertEqual(worktrees[0]["path"], str(gone))
        self.assertEqual(worktrees[0]["state"], "missing")
        self.assertFalse(worktrees[0]["merged"])

    def test_dirty_merged_worktree_not_counted_as_cleanable(self):
        repo = self.repo
        wt_dirty = self.tmp / "wt-dirty-merged"
        git(repo, "worktree", "add", "-q", "-b", "card/dirty-merged", str(wt_dirty), "main")
        (wt_dirty / "untracked.txt").write_text("dirty\n", encoding="utf-8")

        git(repo, "worktree", "remove", "--force", str(self.worktree_path))
        git(repo, "branch", "-D", "card/merged-card", "card/wt-merged", "feature/merged-non-card")

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        counts = report["counts"]
        self.assertEqual(counts["worktrees"], 1)
        self.assertEqual(counts["merged_worktrees"], 0)
        self.assertEqual(counts["stale_branches"], 0)
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["active_evidence"], [])
        self.assertTrue(any("已无已合入的残留" in line for line in cleanup["stale_evidence"]))

    def test_git_subcommand_failures_degrade(self):
        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="worktree"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("worktree list" in item for item in report["git_state"]["errors"]))
        self.assertEqual(report["counts"]["worktrees"], 0)
        self.assertEqual(report["counts"]["merged_worktrees"], 0)
        self.assertEqual(report["counts"]["stale_branches"], 0)

        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="for-each-ref"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("for-each-ref" in item for item in report["git_state"]["errors"]))
        self.assertEqual(report["counts"]["worktrees"], 1)
        self.assertEqual(report["counts"]["merged_worktrees"], 1)
        self.assertEqual(report["counts"]["stale_branches"], 0)
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(cleanup["unknown_evidence"])

        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="cherry"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("cherry" in item for item in report["git_state"]["errors"]))
        self.assertEqual(report["counts"]["worktrees"], 1)
        self.assertEqual(report["counts"]["merged_worktrees"], 0)
        self.assertEqual(report["counts"]["stale_branches"], 0)
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(cleanup["unknown_evidence"])

        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="log"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertTrue(report["git_state"]["complete"])
        pr_suggestion = next(entry for entry in report["open_suggestions"] if entry["title"] == "合并 PR 47 的文档改动")
        self.assertFalse(any("PR #47" in line for line in pr_suggestion["stale_evidence"]))

    def test_cleanup_not_stale_when_git_state_incomplete(self):
        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="worktree"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("worktree list" in item for item in report["git_state"]["errors"]))
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertEqual(cleanup["active_evidence"], [])
        self.assertTrue(any("git 状态采集不完整" in item for item in cleanup["unknown_evidence"]))
        self.assertTrue(any("git 状态采集不完整" in item for item in report["warnings"]))
        self.assertEqual(report["counts"]["open_suggestions_with_stale_evidence"], 4)
        self.assertEqual(report["counts"]["open_suggestions_with_unknown_evidence"], 1)

        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="cherry"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(any("cherry" in item for item in cleanup["unknown_evidence"]))

        git(self.repo, "worktree", "remove", "--force", str(self.worktree_path))
        result = self._run("--json", env_extra=self._fake_git_env(FAKE_GIT_FAIL="for-each-ref"))
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["counts"]["merged_worktrees"], 0)
        self.assertEqual(report["counts"]["stale_branches"], 0)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("for-each-ref" in item for item in report["git_state"]["errors"]))
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(any("git 状态采集不完整" in item for item in cleanup["unknown_evidence"]))

        result = self._run(
            "--json",
            env_extra=self._fake_git_env(
                FAKE_GIT_SLEEP="0.5",
                FAKE_GIT_SLEEP_MATCH="for-each-ref",
                RECONCILE_TASKS_TIMEOUT="0.05",
            ),
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertFalse(report["git_state"]["complete"])
        self.assertTrue(any("timed out" in item for item in report["git_state"]["errors"]))
        cleanup = next(entry for entry in report["open_suggestions"] if entry["title"] == "清理残留分支")
        self.assertEqual(cleanup["stale_evidence"], [])
        self.assertTrue(any("git 状态采集不完整" in item for item in cleanup["unknown_evidence"]))

    def test_git_timeout_and_missing_git_degrade(self):
        mod = load_reconcile_module()
        old_timeout = mod.RUN_TIMEOUT
        mod.RUN_TIMEOUT = 0.05
        try:
            env = self._fake_git_env(FAKE_GIT_SLEEP="0.5")
            with self._env(**env):
                self.assertEqual(mod.git(self.repo, "rev-parse", "HEAD").returncode, 124)
                self.assertIsNone(mod.branch_cherry(self.repo, "main", "card/wip"))
                self.assertIsNone(mod.pr_merge_evidence(self.repo, "main", "47"))
                worktrees, stale, errors = mod.collect_git_state_with_errors(self.repo, "main")
                self.assertEqual((worktrees, stale), ([], []))
                self.assertTrue(any("timed out" in item for item in errors))
        finally:
            mod.RUN_TIMEOUT = old_timeout

        with self._env(PATH=str(self.no_git_dir)):
            self.assertEqual(mod.git(self.repo, "rev-parse", "HEAD").returncode, 127)
            self.assertIsNone(mod.branch_cherry(self.repo, "main", "card/wip"))
            self.assertIsNone(mod.pr_merge_evidence(self.repo, "main", "47"))
            worktrees, stale, errors = mod.collect_git_state_with_errors(self.repo, "main")
            self.assertEqual((worktrees, stale), ([], []))
            self.assertTrue(errors)

        result = self._run(
            "--json",
            env_extra=self._fake_git_env(FAKE_GIT_SLEEP="0.5", RECONCILE_TASKS_TIMEOUT="0.05"),
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("not a git repository", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

        result = self._run("--json", env_extra={"PATH": str(self.no_git_dir)})
        self.assertEqual(result.returncode, 2)
        self.assertIn("not a git repository", result.stderr)
        self.assertNotIn("Traceback", result.stderr)


    def test_items_db_missing_link_and_event_tables_fallback(self):
        mod = load_reconcile_module()
        db = self.tmp / "no-link-tables.sqlite"
        connection = sqlite3.connect(db)
        connection.executescript(
            """
            CREATE TABLE items (
                uid TEXT, number INTEGER, owner_bot_id TEXT, title TEXT,
                description TEXT, close_note TEXT, status TEXT,
                created_at INTEGER, updated_at INTEGER
            );
            INSERT INTO items VALUES
                ('u1', 1, 'planner-id', 'test item', 'desc text', 'close note', 'waiting', 0, 0);
            """
        )
        connection.commit()
        connection.close()

        items = mod.load_items(db, {"planner-id": "Planner"})
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["owner"], "Planner")
        self.assertEqual(items[0]["links"], [])
        self.assertEqual(items[0]["events"], [])
        self.assertEqual(items[0]["texts"], ["desc text", "close note"])

        self.items_db = db
        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["counts"]["items"], 1)
        self.assertEqual(report["counts"]["open_items"], 1)

    def test_items_table_missing_fails_cleanly(self):
        mod = load_reconcile_module()
        db = self.tmp / "no-items-table.sqlite"
        connection = sqlite3.connect(db)
        connection.execute("CREATE TABLE item_links (item_uid TEXT, kind TEXT, ref TEXT)")
        connection.commit()
        connection.close()

        with self.assertRaises(sqlite3.Error):
            mod.load_items(db, {})

        self.items_db = db
        result = self._run("--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("items db error", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_items_missing_columns_tolerated(self):
        mod = load_reconcile_module()
        cases = [
            ("narrow-number-title", "CREATE TABLE items (number INTEGER, title TEXT)", "INSERT INTO items VALUES (1, 'narrow')"),
            (
                "no-number",
                "CREATE TABLE items (uid TEXT, title TEXT, status TEXT)",
                "INSERT INTO items VALUES ('u1', 'no number', 'waiting')",
            ),
            (
                "no-uid",
                "CREATE TABLE items (number INTEGER, title TEXT, status TEXT)",
                "INSERT INTO items VALUES (2, 'no uid', 'waiting')",
            ),
        ]
        for name, schema, insert in cases:
            with self.subTest(case=name):
                db = self.tmp / f"{name}.sqlite"
                connection = sqlite3.connect(db)
                connection.executescript(f"{schema}; {insert};")
                connection.commit()
                connection.close()

                items = mod.load_items(db, {})
                self.assertEqual(len(items), 1)
                self.assertEqual(items[0]["owner"], "")
                self.assertEqual(items[0]["links"], [])
                self.assertEqual(items[0]["events"], [])
                self.assertEqual(items[0]["texts"], [])

                self.items_db = db
                result = self._run("--json")
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(json.loads(result.stdout)["counts"]["items"], 1)

    def test_item_events_missing_columns_tolerated(self):
        mod = load_reconcile_module()
        db = self.tmp / "events-narrow.sqlite"
        connection = sqlite3.connect(db)
        connection.executescript(
            """
            CREATE TABLE items (uid TEXT, number INTEGER, title TEXT, description TEXT, status TEXT);
            INSERT INTO items VALUES ('u1', 1, 'event narrow', '', 'waiting');
            CREATE TABLE item_links (item_uid TEXT, kind TEXT, ref TEXT);
            INSERT INTO item_links VALUES ('u1', 'doc', 'cards/example.md');
            CREATE TABLE item_events (item_uid TEXT, data TEXT);
            INSERT INTO item_events VALUES ('u1', '{"note": "kept note"}');
            """
        )
        connection.commit()
        connection.close()

        items = mod.load_items(db, {})
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["links"], [{"kind": "doc", "ref": "cards/example.md"}])
        self.assertEqual(len(items[0]["events"]), 1)
        self.assertEqual(items[0]["events"][0]["data"], '{"note": "kept note"}')
        self.assertIn("kept note", items[0]["texts"])

    def test_corrupt_items_db_fails_cleanly(self):
        mod = load_reconcile_module()
        self.items_db.write_bytes(b"this is not a sqlite database")
        with self.assertRaises(sqlite3.Error):
            mod.load_items(self.items_db, {})

        result = self._run("--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("items db error", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_locked_items_db_fails_cleanly(self):
        writer = sqlite3.connect(self.items_db)
        writer.execute("BEGIN EXCLUSIVE")
        try:
            result = self._run("--json", env_extra={"RECONCILE_SQLITE_TIMEOUT": "0.05"})
        finally:
            writer.rollback()
            writer.close()
        self.assertEqual(result.returncode, 2)
        self.assertIn("items db error", result.stderr)
        self.assertIn("locked", result.stderr.lower())
        self.assertNotIn("Traceback", result.stderr)

    def test_items_db_read_only_connection_creates_no_writes(self):
        db_dir = self.tmp / "readonly-db"
        db_dir.mkdir()
        db = db_dir / "items.sqlite"
        shutil.copy2(self.items_db, db)
        before_bytes = db.read_bytes()
        before_mtime = db.stat().st_mtime_ns
        before_entries = sorted(path.name for path in db_dir.iterdir())

        self.items_db = db
        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)

        self.assertEqual(db.read_bytes(), before_bytes)
        self.assertEqual(db.stat().st_mtime_ns, before_mtime)
        self.assertEqual(sorted(path.name for path in db_dir.iterdir()), before_entries)

    def test_items_db_path_with_special_characters(self):
        special_dir = self.tmp / "odd?dir#x%25 y"
        special_dir.mkdir()
        db = special_dir / "items.sqlite"
        shutil.copy2(self.items_db, db)
        self.items_db = db

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["counts"]["items"], 6)

    def test_items_db_snapshot_consistent_during_concurrent_writes(self):
        mod = load_reconcile_module()
        old_timeout = mod.SQLITE_TIMEOUT
        mod.SQLITE_TIMEOUT = 5.0
        db = self.tmp / "snapshot.sqlite"
        count = 120
        connection = sqlite3.connect(db)
        connection.executescript(
            """
            CREATE TABLE items (
                uid TEXT PRIMARY KEY, number INTEGER, owner_bot_id TEXT, title TEXT,
                description TEXT, close_note TEXT, status TEXT,
                created_at INTEGER, updated_at INTEGER
            );
            CREATE TABLE item_links (item_uid TEXT, kind TEXT, ref TEXT);
            CREATE TABLE item_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT, item_uid TEXT,
                kind TEXT, actor TEXT, data TEXT, created_at INTEGER
            );
            """
        )
        for index in range(count):
            connection.execute(
                "INSERT INTO items VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (f"u{index}", index, "planner-id", f"task {index}", "v0", "", "waiting", 0, 0),
            )
            connection.execute(
                "INSERT INTO item_events (item_uid, kind, actor, data, created_at) VALUES (?, ?, ?, ?, ?)",
                (f"u{index}", "status", "bot", json.dumps({"note": "v0"}), 0),
            )
        connection.commit()
        connection.close()

        stop = threading.Event()
        started = threading.Event()
        writer_errors = []
        progress = {"count": 0}

        def writer():
            conn = sqlite3.connect(db, timeout=5)
            conn.execute("PRAGMA busy_timeout=5000")
            version = 1
            try:
                while not stop.is_set():
                    uid = f"u{version % count}"
                    try:
                        conn.execute("BEGIN IMMEDIATE")
                        conn.execute("UPDATE items SET description = ? WHERE uid = ?", (f"v{version}", uid))
                        conn.execute(
                            "UPDATE item_events SET data = ? WHERE item_uid = ?",
                            (json.dumps({"note": f"v{version}"}), uid),
                        )
                        conn.commit()
                        progress["count"] += 1
                    except sqlite3.OperationalError as exc:
                        conn.rollback()
                        message = str(exc).lower()
                        if "locked" not in message and "busy" not in message:
                            writer_errors.append(str(exc))
                            break
                    version += 1
                    started.set()
                    time.sleep(0.0005)
            finally:
                conn.close()

        thread = threading.Thread(target=writer, daemon=True)
        thread.start()

        def cleanup():
            stop.set()
            thread.join(timeout=5)

        self.addCleanup(cleanup)
        try:
            self.assertTrue(started.wait(timeout=3))
            for _ in range(5):
                items = mod.load_items(db, {})
                self.assertEqual(len(items), count)
                for item in items:
                    self.assertEqual(len(item["events"]), 1)
                    note = json.loads(item["events"][0]["data"])["note"]
                    self.assertEqual(item["description"], note)
        finally:
            stop.set()
            thread.join(timeout=5)
            mod.SQLITE_TIMEOUT = old_timeout
        self.assertEqual(writer_errors, [])
        self.assertGreater(progress["count"], 0)

    def test_threshold_boundaries(self):
        result = self._run("--json", "--threshold", "0")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["counts"]["suggestion_clusters"], 1)
        self.assertEqual(report["counts"]["duplicate_suggestions_in_clusters"], 9)
        self.assertIn("near-title", report["suggestion_clusters"][0]["reasons"])

        result = self._run("--json", "--threshold", "1")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["counts"]["suggestion_clusters"], 1)
        cluster = report["suggestion_clusters"][0]
        self.assertEqual(cluster["size"], 3)
        self.assertEqual(cluster["reasons"], ["same-title"])

        for value in ("-0.1", "1.1"):
            with self.subTest(threshold=value):
                result = self._run("--json", "--threshold", value)
                self.assertEqual(result.returncode, 2)
                self.assertIn("threshold must be between 0 and 1", result.stderr)

    def test_invalid_repo_base_and_missing_items_db_fail(self):
        bad_repo = self.tmp / "not-a-repo"
        bad_repo.mkdir()
        result = self._run("--repo", str(bad_repo), "--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("not a git repository", result.stderr)

        result = self._run("--base", "no-such-base", "--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("base ref not found", result.stderr)

        self.items_db = self.tmp / "missing-items.sqlite"
        result = self._run("--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("items db not found", result.stderr)

    def test_invalid_look_around_json_or_shape_fails_cleanly(self):
        for content in ("{broken", "[]", '{"bots": []}'):
            with self.subTest(content=content):
                self.look_around.write_text(content, encoding="utf-8")
                result = self._run("--json")
                self.assertEqual(result.returncode, 2)
                self.assertIn("invalid look-around file", result.stderr)
                self.assertNotIn("Traceback", result.stderr)

    def test_json_out_nested_dir_and_write_failure(self):
        out = self.state / "reports" / "nested" / "deep" / "report.json"
        result = self._run("--json", "--out", str(out))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(out.is_file())
        self.assertIn("wrote", result.stdout)
        self.assertNotIn('"counts"', result.stdout)
        report = json.loads(out.read_text(encoding="utf-8"))
        self.assertEqual(report["counts"]["items"], 6)

        blocker = self.state / "blocker"
        blocker.write_text("file\n", encoding="utf-8")
        result = self._run("--out", str(blocker / "report.md"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("cannot write output", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

        directory_out = self.state / "reports" / "directory"
        directory_out.mkdir(parents=True)
        result = self._run("--out", str(directory_out))
        self.assertEqual(result.returncode, 2)
        self.assertIn("cannot write output", result.stderr)
        self.assertNotIn("Traceback", result.stderr)

    def test_main_empty_argv_uses_defaults_and_ignores_sys_argv(self):
        mod = load_reconcile_module()
        shutil.copytree(self.state, self.repo / ".claude" / "state")
        old_globals = (mod.ROOT, mod.DEFAULT_ITEMS_DB, mod.DEFAULT_LOOK_AROUND, mod.DEFAULT_BOTS_DIR)
        mod.ROOT = self.repo
        mod.DEFAULT_ITEMS_DB = self.items_db
        mod.DEFAULT_LOOK_AROUND = self.look_around
        mod.DEFAULT_BOTS_DIR = self.bots
        old_argv = sys.argv
        sys.argv = [
            "reconcile-tasks.py",
            "--repo",
            str(self.tmp / "does-not-exist"),
            "--threshold",
            "9",
            "--unknown-flag",
        ]
        stdout, stderr = io.StringIO(), io.StringIO()
        try:
            with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
                code = mod.main([])
        finally:
            sys.argv = old_argv
            (
                mod.ROOT,
                mod.DEFAULT_ITEMS_DB,
                mod.DEFAULT_LOOK_AROUND,
                mod.DEFAULT_BOTS_DIR,
            ) = old_globals
        self.assertEqual(code, 0)
        self.assertIn("# 任务对账报告", stdout.getvalue())
        self.assertEqual(stderr.getvalue(), "")


    def test_fmt_ms_edge_cases(self):
        mod = load_reconcile_module()
        self.assertEqual(mod.fmt_ms(None), "")
        self.assertEqual(mod.fmt_ms(0), "1970-01-01")
        self.assertEqual(mod.fmt_ms(1_700_000_000_000), "2023-11-14")
        self.assertEqual(mod.fmt_ms(-1000), "1969-12-31")
        self.assertEqual(mod.fmt_ms("2026-12-19T10:00:00Z"), "2026-12-19")
        self.assertEqual(mod.fmt_ms("short"), "short")
        self.assertEqual(mod.fmt_ms("x" * 20), "x" * 10)
        for value in (True, False, float("nan"), float("inf"), float("-inf"), 10**30, -(10**30)):
            with self.subTest(value=value):
                self.assertEqual(mod.fmt_ms(value), "")

    def test_event_texts_edge_cases(self):
        mod = load_reconcile_module()
        self.assertEqual(
            mod.event_texts({"text": " t ", "note": "n", "description": "d"}),
            [" t ", "n", "d"],
        )
        self.assertEqual(mod.event_texts('{"note": "from json"}'), ["from json"])
        self.assertEqual(mod.event_texts('{"text": "   "}'), [])
        self.assertEqual(mod.event_texts("not json"), [])
        self.assertEqual(mod.event_texts("[]"), [])
        self.assertEqual(mod.event_texts(["text"]), [])
        self.assertEqual(mod.event_texts(None), [])
        self.assertEqual(mod.event_texts(42), [])
        self.assertEqual(mod.event_texts({"text": 123, "note": None, "description": ""}), [])

    def test_load_cards_titles_and_invalid_utf8(self):
        mod = load_reconcile_module()
        cards_dir = self.tmp / "cards-edge"
        cards_dir.mkdir()
        (cards_dir / "alpha.md").write_text("# Card: Alpha\n\nbody\n", encoding="utf-8")
        (cards_dir / "fallback.md").write_text("intro\n# Fallback Title\n", encoding="utf-8")
        (cards_dir / "noheading.md").write_text("just text\n", encoding="utf-8")
        (cards_dir / "emptycard.md").write_text("# Card:\n# Later Title\n", encoding="utf-8")
        (cards_dir / "first.md").write_text("# Card: First\n# Second\n", encoding="utf-8")
        (cards_dir / "bad.md").write_bytes(b"\xff\xfe\x00bad")

        cards = {card["slug"]: card["title"] for card in mod.load_cards(cards_dir)}
        self.assertEqual(
            cards,
            {
                "alpha": "Alpha",
                "fallback": "Fallback Title",
                "noheading": "noheading",
                "emptycard": "Later Title",
                "first": "First",
                "bad": "bad",
            },
        )
        self.assertEqual(mod.load_cards(self.tmp / "no-cards-dir"), [])

    def test_backlog_escaped_pipes_statuses_and_missing_columns(self):
        mod = load_reconcile_module()
        backlog = self.tmp / "backlog-edge.md"
        backlog.write_text(
            "\n".join(
                [
                    "| # | 任务（一句话） | 提出日期 | 状态 | 备注 |",
                    "|---|---|---|---|---|",
                    "| 1 | 含 \\| 竖线 | 2026-12-19 | 已合入 main | note \\| x |",
                    "| 2 | 缺列行 |",
                ]
            )
            + "\n",
            encoding="utf-8",
        )
        rows = mod.parse_backlog(backlog)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["_task"], "含 | 竖线")
        self.assertEqual(rows[0]["_note"], "note | x")
        self.assertEqual(rows[0]["_status"], "已合入 main")
        self.assertEqual(rows[1]["_task"], "缺列行")
        self.assertEqual(rows[1]["_status"], "")
        self.assertEqual(rows[1]["_date"], "")

        statuses = [
            "已合入 main",
            "已完成",
            "已决",
            "已关闭",
            "已取消",
            "已收口",
            "已解决",
            "done",
            "canceled",
            "未完成",
            "进行中",
            "",
            "未完成但已合入 main",
        ]
        lines = ["| # | 任务（一句话） | 提出日期 | 状态 | 备注 |", "|---|---|---|---|---|"]
        for index, status in enumerate(statuses, 1):
            task = "含 \\| 竖线任务" if index == 2 else f"任务 {index}"
            lines.append(f"| {index} | {task} | 2026-12-19 | {status} | note |")
        (self.state / "backlog.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        completed = [entry["number"] for entry in report["backlog_completed"]]
        self.assertEqual(completed, [str(index) for index in range(1, 10)])

        markdown = self._run()
        self.assertEqual(markdown.returncode, 0, markdown.stderr)
        self.assertIn("含 \\| 竖线任务", markdown.stdout)
        self.assertNotIn("含 \\\\| 竖线任务", markdown.stdout)

    def test_load_suggestions_malformed_shapes(self):
        mod = load_reconcile_module()
        path = self.tmp / "look-around-edge.json"
        path.write_text(
            json.dumps(
                {
                    "bots": {
                        "b": {
                            "suggestions": [
                                {"title": " ok ", "status": "open"},
                                {"title": 123},
                                "not-a-dict",
                                {"title": "   "},
                            ]
                        },
                        "bad": "not-a-dict",
                        "list": {"suggestions": "not-a-list"},
                    }
                }
            ),
            encoding="utf-8",
        )
        suggestions = mod.load_suggestions(path, {"b": "Bot"})
        self.assertEqual(len(suggestions), 1)
        self.assertEqual(suggestions[0]["title"], "ok")
        self.assertEqual(suggestions[0]["bot"], "Bot")
        self.assertEqual(suggestions[0]["status"], "open")
        self.assertEqual(suggestions[0]["why"], "")
        self.assertEqual(suggestions[0]["ask"], "")

        for content in ("{broken", "[]", '{"bots": []}'):
            with self.subTest(content=content):
                path.write_text(content, encoding="utf-8")
                with self.assertRaises(ValueError):
                    mod.load_suggestions(path, {})

    def test_tokenize_empty_and_single_cjk(self):
        mod = load_reconcile_module()
        self.assertEqual(mod.tokenize_title(""), set())
        self.assertEqual(mod.tokenize_title("   "), set())
        self.assertEqual(mod.tokenize_title("页"), {"页"})
        self.assertEqual(mod.tokenize_title("页头"), {"页头"})
        self.assertEqual(mod.tokenize_title("alpha beta"), {"alpha", "beta"})
        self.assertEqual(mod.normalize_title("A_b c!"), "abc")
        self.assertEqual(mod.jaccard(set(), {"x"}), 0.0)
        self.assertEqual(mod.jaccard({"x"}, set()), 0.0)

        entries = [
            {"title": "", "status": "open", "bot": "B", "created_at": "2026-01-01"},
            {"title": "   ", "status": "open", "bot": "B", "created_at": "2026-01-01"},
            {"title": "!!!", "status": "open", "bot": "B", "created_at": "2026-01-01"},
        ]
        self.assertEqual(mod.cluster_entries(entries, 0), [])

    def _cluster_entries(self, pairs):
        return [
            {
                "id": identifier,
                "title": title,
                "status": "open",
                "bot": "B",
                "created_at": "2026-01-01",
            }
            for identifier, title in pairs
        ]

    def test_extract_refs_and_ref_clustering(self):
        mod = load_reconcile_module()
        refs = mod.extract_refs(
            "PR #47 issue #12 item #3 DEADBEEF1 branch-deadbeef2 long-card-slug short",
            ["long-card-slug", "short"],
        )
        self.assertEqual(
            refs,
            {
                "pr:47",
                "issue:12",
                "item:3",
                "sha:deadbeef1",
                "card:long-card-slug",
            },
        )

        entries = self._cluster_entries(
            [
                ("p1", "alpha PR #47"),
                ("p2", "beta PR #47"),
                ("i1", "gamma issue #12"),
                ("i2", "delta issue #12"),
                ("t1", "epsilon item #3"),
                ("t2", "zeta item #3"),
                ("s1", "eta deadbeef1"),
                ("s2", "theta deadbeef1"),
                ("c1", "iota long-card-slug"),
                ("c2", "kappa long-card-slug"),
            ]
        )
        clusters = mod.cluster_entries(entries, 1.0, ["long-card-slug"])
        self.assertEqual(len(clusters), 5)
        by_pair = {
            tuple(sorted(entry["id"] for entry in cluster["entries"])): cluster["reasons"]
            for cluster in clusters
        }
        self.assertEqual(by_pair[("p1", "p2")], ["ref:pr:47"])
        self.assertEqual(by_pair[("i1", "i2")], ["ref:issue:12"])
        self.assertEqual(by_pair[("t1", "t2")], ["ref:item:3"])
        self.assertEqual(by_pair[("s1", "s2")], ["ref:sha:deadbeef1"])
        self.assertEqual(by_pair[("c1", "c2")], ["ref:card:long-card-slug"])
        self.assertEqual(mod.cluster_entries(entries, 1.0, ["long-card-slug"], include_refs=False), [])

    def test_extract_refs_accepts_all_numeric_short_sha(self):
        mod = load_reconcile_module()
        refs = mod.extract_refs("核对 1234567890 的落地记录", [])
        self.assertEqual(refs, {"sha:1234567890"})
        self.assertEqual(
            mod.extract_refs("2026-12-20 123456 123456789012345678901234567890123456789012", []),
            set(),
        )

    def test_numeric_short_sha_evidence_end_to_end(self):
        tree = git(self.repo, "rev-parse", "main^{tree}")
        env = {**os.environ, "GIT_AUTHOR_DATE": "2026-12-20T00:00:00 +0800", "GIT_COMMITTER_DATE": "2026-12-20T00:00:00 +0800"}
        full_sha = ""
        for nonce in range(10000):
            result = subprocess.run(
                ["git", "-C", str(self.repo), "commit-tree", tree, "-p", "main", "-m", f"numeric sha {nonce}"],
                text=True,
                capture_output=True,
                env=env,
            )
            if result.returncode != 0:
                raise AssertionError(f"git commit-tree failed: {result.stderr}")
            candidate = result.stdout.strip()
            if candidate[:10].isdigit():
                full_sha = candidate
                break
        self.assertTrue(full_sha, "未找到前 10 位全数字的 commit")
        git(self.repo, "update-ref", "refs/heads/main", full_sha)
        short_sha = full_sha[:10]
        self.assertTrue(short_sha.isdigit())
        self.assertEqual(len(short_sha), 10)

        baseline = self._run("--json")
        self.assertEqual(baseline.returncode, 0, baseline.stderr)
        stale_before = json.loads(baseline.stdout)["counts"]["open_suggestions_with_stale_evidence"]

        now = 1797603450495
        self._add_open_suggestions(
            [
                {
                    "id": "pos-sha-complete",
                    "title": f"核对 {short_sha} 的落地记录",
                    "why": f"commit {short_sha} 已合入 main。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-sha-rollback",
                    "title": f"回滚 commit {short_sha}",
                    "why": "恢复该提交前的行为。",
                    "status": "open",
                    "createdAt": now,
                },
                {
                    "id": "neg-sha-regression",
                    "title": f"修复 {short_sha} 引入的回归",
                    "why": "该提交在 base 中，但引入的回归待修复。",
                    "status": "open",
                    "createdAt": now,
                },
            ]
        )

        result = self._run("--json")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        by_id = {entry["id"]: entry for entry in report["open_suggestions"]}
        self.assertTrue(
            any(short_sha in item for item in by_id["pos-sha-complete"]["stale_evidence"])
        )
        self.assertEqual(by_id["pos-sha-complete"]["active_evidence"], [])
        for identifier in ("neg-sha-rollback", "neg-sha-regression"):
            with self.subTest(identifier=identifier):
                self.assertEqual(by_id[identifier]["stale_evidence"], [])
                self.assertEqual(by_id[identifier]["active_evidence"], [])
        self.assertEqual(
            report["counts"]["open_suggestions_with_stale_evidence"],
            stale_before + 1,
        )

    def test_transitive_clustering_and_threshold_semantics(self):
        mod = load_reconcile_module()
        entries = self._cluster_entries(
            [
                ("a", "alpha beta"),
                ("b", "alpha beta gamma issue #9"),
                ("c", "omega pi issue #9"),
            ]
        )
        clusters = mod.cluster_entries(entries, 0.5)
        self.assertEqual(len(clusters), 1)
        cluster = clusters[0]
        self.assertEqual(cluster["size"], 3)
        self.assertEqual({entry["id"] for entry in cluster["entries"]}, {"a", "b", "c"})
        self.assertEqual(cluster["reasons"], ["near-title", "ref:issue:9"])

        disjoint = self._cluster_entries([("x", "alpha"), ("y", "beta")])
        self.assertEqual(len(mod.cluster_entries(disjoint, 0)), 1)
        self.assertEqual(mod.cluster_entries(disjoint, 0.01), [])

        same_title = self._cluster_entries([("x", "Alpha"), ("y", "alpha")])
        self.assertEqual(len(mod.cluster_entries(same_title, 1.5)), 1)

        partial = self._cluster_entries([("x", "alpha beta"), ("y", "alpha beta gamma")])
        self.assertEqual(mod.cluster_entries(partial, 0.9), [])
        self.assertEqual(len(mod.cluster_entries(partial, 0.6)), 1)

    def test_merge_patterns_and_open_item_merge_evidence(self):
        mod = load_reconcile_module()
        for text in (
            "已合入 main",
            "已合入main",
            "已合并到 main",
            "已合入到 main",
            "merged into main",
            "Merged TO main",
        ):
            with self.subTest(match=text):
                self.assertIsNotNone(mod.MERGE_TEXT_RE.search(text))
        for text in ("merged into mainline", "已合入 mainline", "已合入 develop", "merged to dev", "已合入到main_x"):
            with self.subTest(nonmatch=text):
                self.assertIsNone(mod.MERGE_TEXT_RE.search(text))

        match = mod.CARD_PATH_RE.search(".claude/state/cards/foo-bar_1.2.md")
        self.assertIsNotNone(match)
        self.assertEqual(match.group(1), "foo-bar_1.2")
        self.assertIsNone(mod.CARD_PATH_RE.search("cards/no-extension"))

        evidence = mod.open_item_merge_evidence(
            {"texts": [], "links": [{"kind": "doc", "ref": ".claude/state/cards/merged-card.md"}]},
            self.repo,
            "main",
            [],
        )
        self.assertTrue(any("卡分支 card/merged-card 已合入 main" in line for line in evidence))

        self.assertEqual(
            mod.open_item_merge_evidence({"texts": ["cards/wip.md"], "links": []}, self.repo, "main", []),
            [],
        )

        evidence = mod.open_item_merge_evidence(
            {"texts": ["cards/no-such-branch.md"], "links": []},
            self.repo,
            "main",
            [{"path": "/tmp/wt-x", "branch": "card/no-such-branch"}],
        )
        self.assertEqual(evidence, ["worktree /tmp/wt-x 的分支 card/no-such-branch 已合入 main"])

        evidence = mod.open_item_merge_evidence(
            {"texts": ["记录：merged into main"], "links": []}, self.repo, "main", []
        )
        self.assertEqual(evidence, ["事件/描述记录已合入 main"])
        self.assertEqual(
            mod.open_item_merge_evidence(
                {"texts": ["记录：merged into mainline"], "links": []}, self.repo, "main", []
            ),
            [],
        )

        evidence = mod.open_item_merge_evidence(
            {
                "texts": [f"cherry-pick {self.card_sha} → {self.main_sha}\n已合入 main"],
                "links": [],
            },
            self.repo,
            "main",
            [],
        )
        self.assertEqual(len(evidence), 1)
        self.assertIn("cherry-pick", evidence[0])

    def test_pr_merge_evidence_direct(self):
        mod = load_reconcile_module()
        repo470 = self._new_repo("only-470")
        git(repo470, "commit", "--allow-empty", "-m", "feat: only (#470)")
        self.assertIsNone(mod.pr_merge_evidence(repo470, "main", "47"))
        evidence = mod.pr_merge_evidence(repo470, "main", "470")
        self.assertIsNotNone(evidence)
        self.assertIn("#470", evidence)

        git(self.repo, "commit", "--allow-empty", "-m", "fix: other (#470)")
        evidence = mod.pr_merge_evidence(self.repo, "main", "47")
        self.assertIsNotNone(evidence)
        self.assertIn("fix: test (#47)", evidence)
        self.assertNotIn("#470", evidence)
        self.assertIsNone(mod.pr_merge_evidence(self.repo, "main", "999"))
        self.assertIsNone(mod.pr_merge_evidence(self.repo, "no-such-base", "47"))

    def test_pr_merge_evidence_rejects_negative_commit_semantics(self):
        mod = load_reconcile_module()
        repo = self._new_repo("pr-semantics")
        negatives = [
            ("49", 'revert: fix (#49)'),
            ("50", "refs #50"),
            ("51", "follow-up to #51"),
            ("52", "fix regression from #52"),
            ("53", "fix: follow-up (#53)"),
            ("54", "see #54"),
            ("55", 'Revert "fix: test (#55)"'),
        ]
        for _number, message in negatives:
            git(repo, "commit", "--allow-empty", "-m", message)
        for number, _message in negatives:
            with self.subTest(negative=number):
                self.assertIsNone(mod.pr_merge_evidence(repo, "main", number))

        positives = [
            ("56", "Merge pull request #56 from feature"),
            ("57", "合并 PR #57"),
            ("58", "PR #58 已关闭"),
            ("59", "fix: squash (#59)"),
        ]
        for _number, message in positives:
            git(repo, "commit", "--allow-empty", "-m", message)
        for number, _message in positives:
            with self.subTest(positive=number):
                evidence = mod.pr_merge_evidence(repo, "main", number)
                self.assertIsNotNone(evidence)
                self.assertIn(f"#{number}", evidence)

    def test_card_merge_evidence_direct(self):
        mod = load_reconcile_module()
        evidence = mod.card_merge_evidence(self.repo, "main", "merged-card")
        self.assertIsNotNone(evidence)
        self.assertIn("分支 card/merged-card 已合入 main", evidence)

        git(self.repo, "commit", "--allow-empty", "-m", "note about card/wip in base")
        self.assertIsNone(mod.card_merge_evidence(self.repo, "main", "wip"))

        git(self.repo, "commit", "--allow-empty", "-m", "merge card/ghost done")
        evidence = mod.card_merge_evidence(self.repo, "main", "ghost")
        self.assertIsNotNone(evidence)
        self.assertIn("含匹配 ghost 的提交", evidence)
        self.assertIn("merge card/ghost done", evidence)

        git(self.repo, "commit", "--allow-empty", "-m", "merge card/foo-bar-long")
        self.assertIsNone(mod.card_merge_evidence(self.repo, "main", "foo-bar"))

        repo = self._new_repo("slug-metachar")
        git(repo, "commit", "--allow-empty", "-m", "note axb")
        self.assertIsNone(mod.card_merge_evidence(repo, "main", "a.b"))
        git(repo, "commit", "--allow-empty", "-m", "note c.d-extra")
        self.assertIsNone(mod.card_merge_evidence(repo, "main", "c.d"))
        git(repo, "commit", "--allow-empty", "-m", "note a.b done")
        evidence = mod.card_merge_evidence(repo, "main", "a.b")
        self.assertIsNotNone(evidence)
        self.assertIn("note a.b done", evidence)

        with self._env(**self._fake_git_env(FAKE_GIT_FAIL="log")):
            self.assertIsNone(mod.pr_merge_evidence(self.repo, "main", "47"))
            self.assertIsNone(mod.card_merge_evidence(repo, "main", "a.b"))

    def test_load_bot_names_skips_invalid_files(self):
        mod = load_reconcile_module()
        bots_dir = self.tmp / "bots-edge"
        entries = {
            "good1": json.dumps({"id": "b1", "name": "Bot One"}),
            "good2": json.dumps({"id": "b3", "name": "Bot Three"}),
            "badjson": "{not json",
            "listjson": "[]",
            "stringjson": '"hello"',
            "badutf8": b"\xff\xfe",
            "missingname": json.dumps({"id": "b9"}),
            "nonstring": json.dumps({"id": 123, "name": ["x"]}),
            "emptyid": json.dumps({"id": "", "name": "Empty"}),
        }
        for directory, content in entries.items():
            target = bots_dir / directory
            target.mkdir(parents=True)
            path = target / "bot.json"
            if isinstance(content, bytes):
                path.write_bytes(content)
            else:
                path.write_text(content, encoding="utf-8")

        self.assertEqual(
            mod.load_bot_names(bots_dir),
            {"b1": "Bot One", "b3": "Bot Three"},
        )
        self.assertEqual(mod.load_bot_names(self.tmp / "no-bots-dir"), {})


if __name__ == "__main__":
    unittest.main()
