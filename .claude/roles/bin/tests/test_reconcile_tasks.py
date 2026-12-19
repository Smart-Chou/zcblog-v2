import json
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]
SCRIPT = BIN_DIR / "reconcile-tasks.py"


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
        self._build_fixture()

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

    def _run(self, *extra: str) -> subprocess.CompletedProcess[str]:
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
        )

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
        out = self.tmp / "report.md"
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

    def test_missing_look_around_fails(self):
        self.look_around.unlink()
        result = self._run("--json")
        self.assertEqual(result.returncode, 2)
        self.assertIn("look-around file not found", result.stderr)


if __name__ == "__main__":
    unittest.main()
