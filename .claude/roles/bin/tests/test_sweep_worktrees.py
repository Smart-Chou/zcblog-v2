import json
import os
import shlex
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]
SCRIPT = BIN_DIR / "sweep-worktrees.py"

FAKE_ORCA = r'''#!/usr/bin/env python3
import json
import os
import subprocess
import sys

args = sys.argv[1:]
log = os.environ.get("FAKE_ORCA_LOG")
if log:
    with open(log, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(args, ensure_ascii=False) + "\n")

if args[:2] == ["worktree", "list"]:
    with open(os.environ["FAKE_ORCA_LIST_FILE"], encoding="utf-8") as fh:
        print(fh.read())
    sys.exit(0)

if args[:2] == ["worktree", "rm"]:
    exit_code = int(os.environ.get("FAKE_ORCA_RM_EXIT", "0"))
    if exit_code != 0:
        print("fake rm failure", file=sys.stderr)
        sys.exit(exit_code)
    if os.environ.get("FAKE_ORCA_RM_REMOVE") == "1":
        worktree = args[args.index("--worktree") + 1]
        path = worktree.removeprefix("path:")
        subprocess.run(
            ["git", "-C", os.environ["FAKE_ORCA_REPO"], "worktree", "remove", "--force", path],
            check=False,
        )
    response = os.environ.get(
        "FAKE_ORCA_RM_RESPONSE",
        '{"result": {"branchDeleted": true, "branchDeleteOutcome": "deleted"}}',
    )
    print(response)
    sys.exit(0)

print(json.dumps({"result": {}}))
'''


class SweepWorktreesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="sweep-test-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.fake = self.tmp / "fake_orca.py"
        self.fake.write_text(FAKE_ORCA, encoding="utf-8")
        self.log = self.tmp / "orca.log"
        self.list_file = self.tmp / "worktrees.json"

    def git(self, cwd, *args, check=True):
        result = subprocess.run(
            ["git", "-C", str(cwd), *args], capture_output=True, text=True
        )
        if check and result.returncode != 0:
            raise AssertionError(
                f"git {' '.join(args)} failed: {result.stderr.strip()} {result.stdout.strip()}"
            )
        return result

    def init_repo(self, path):
        path.mkdir(parents=True, exist_ok=True)
        self.git(path, "init", "-q", "-b", "main")
        self.git(path, "config", "user.email", "test@example.com")
        self.git(path, "config", "user.name", "test")
        (path / "base.txt").write_text("base\n", encoding="utf-8")
        self.git(path, "add", "base.txt")
        self.git(path, "commit", "-qm", "init")
        return path

    def entry(
        self,
        path,
        branch,
        display,
        *,
        is_main=False,
        host="local",
        repo_id="repo-1",
    ):
        return {
            "path": str(path),
            "displayName": display,
            "branch": branch,
            "hostId": host,
            "isMainWorktree": is_main,
            "repoId": repo_id,
        }

    def write_worktrees(self, entries):
        self.list_file.write_text(
            json.dumps({"result": {"worktrees": entries}}, ensure_ascii=False),
            encoding="utf-8",
        )

    def run_sweep(self, *args, env_extra=None, script=None, cwd=None):
        env = {**os.environ}
        env.pop("ORCA_ENV", None)
        env["ORCA_CLI_COMMAND"] = (
            f"{shlex.quote(sys.executable)} {shlex.quote(str(self.fake))}"
        )
        env["FAKE_ORCA_LOG"] = str(self.log)
        env["FAKE_ORCA_LIST_FILE"] = str(self.list_file)
        env["FAKE_ORCA_RM_REMOVE"] = "1"
        if env_extra:
            env.update(env_extra)
        return subprocess.run(
            [sys.executable, str(script or SCRIPT), *args],
            capture_output=True,
            text=True,
            env=env,
            cwd=cwd,
        )

    def calls(self):
        if not self.log.exists():
            return []
        return [
            json.loads(line)
            for line in self.log.read_text(encoding="utf-8").splitlines()
            if line.strip()
        ]

    def merged_fixture(self, base):
        repo = self.init_repo(base / "repo")
        wt = base / "wt"
        branch = "card/merged"
        self.git(repo, "worktree", "add", "-q", "-b", branch, str(wt), "main")
        self.write_worktrees(
            [
                self.entry(repo, "refs/heads/main", "main", is_main=True),
                self.entry(wt, f"refs/heads/{branch}", "wt-merged"),
            ]
        )
        return repo, wt, branch

    def run_apply_delete(self, repo, **env_extra):
        env_extra.setdefault("FAKE_ORCA_REPO", str(repo))
        return self.run_sweep(
            "--repo",
            str(repo),
            "--apply",
            "--delete-branches",
            "--json",
            env_extra=env_extra,
        )

    def test_classification_states_and_environment_flag(self):
        repo = self.init_repo(self.tmp / "repo")

        wt_merged = self.tmp / "wt-merged"
        self.git(
            repo, "worktree", "add", "-q", "-b", "card/merged", str(wt_merged), "main"
        )

        wt_unmerged = self.tmp / "wt-unmerged"
        self.git(
            repo,
            "worktree",
            "add",
            "-q",
            "-b",
            "card/unmerged",
            str(wt_unmerged),
            "main",
        )
        (wt_unmerged / "u.txt").write_text("u\n", encoding="utf-8")
        self.git(wt_unmerged, "add", "u.txt")
        self.git(wt_unmerged, "commit", "-qm", "unmerged")

        wt_dirty = self.tmp / "wt-dirty"
        self.git(
            repo, "worktree", "add", "-q", "-b", "card/dirty", str(wt_dirty), "main"
        )
        (wt_dirty / "draft.txt").write_text("dirty\n", encoding="utf-8")

        wt_detached = self.tmp / "wt-detached"
        self.git(
            repo, "worktree", "add", "-q", "--detach", str(wt_detached), "main"
        )

        wt_nobranch = self.tmp / "wt-nobranch"
        wt_nobranch.mkdir()

        wt_shared1 = self.tmp / "wt-shared-1"
        self.git(
            repo, "worktree", "add", "-q", "-b", "card/shared", str(wt_shared1), "main"
        )
        wt_shared2 = self.tmp / "wt-shared-2"
        self.git(repo, "worktree", "add", "-q", "--force", str(wt_shared2), "card/shared")

        wt_remote = self.tmp / "wt-remote"
        self.write_worktrees(
            [
                self.entry(repo, "refs/heads/main", "main", is_main=True),
                self.entry(wt_merged, "refs/heads/card/merged", "wt-merged"),
                self.entry(wt_unmerged, "refs/heads/card/unmerged", "wt-unmerged"),
                self.entry(wt_dirty, "refs/heads/card/dirty", "wt-dirty"),
                self.entry(wt_detached, "", "wt-detached"),
                self.entry(wt_nobranch, "refs/heads/card/gone", "wt-nobranch"),
                self.entry(wt_shared1, "refs/heads/card/shared", "wt-shared-1"),
                self.entry(wt_shared2, "refs/heads/card/shared", "wt-shared-2"),
                self.entry(wt_remote, "refs/heads/card/remote", "wt-remote", host="cloud"),
                self.entry(
                    self.tmp / "elsewhere",
                    "refs/heads/card/merged",
                    "other-repo",
                    repo_id="repo-2",
                ),
            ]
        )

        result = self.run_sweep("--repo", str(repo), "--json")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        by_display = {row["display"]: row for row in data["worktrees"]}

        self.assertEqual(by_display["wt-merged"]["state"], "merged")
        self.assertEqual(by_display["wt-merged"]["action"], "would-remove")
        self.assertEqual(by_display["wt-unmerged"]["state"], "unmerged")
        self.assertEqual(by_display["wt-dirty"]["state"], "dirty")
        self.assertEqual(by_display["wt-detached"]["state"], "detached")
        self.assertEqual(by_display["wt-nobranch"]["state"], "no-branch")
        self.assertEqual(by_display["wt-shared-1"]["state"], "shared")
        self.assertEqual(by_display["wt-shared-1"]["action"], "keep")
        self.assertEqual(by_display["wt-shared-2"]["state"], "shared")
        self.assertEqual(by_display["wt-remote"]["state"], "remote")
        self.assertNotIn("other-repo", by_display)
        self.assertEqual(data["summary"]["removable"], 1)
        self.assertEqual(data["summary"]["kept"], 7)
        self.assertEqual(data["summary"]["failed"], 0)

        calls = self.calls()
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0][:2], ["worktree", "list"])
        self.assertEqual(calls[0][calls[0].index("--environment") + 1], "local")

    def test_repo_option_reads_checkouts_from_target_repo(self):
        repo_a = self.init_repo(self.tmp / "repo-a")
        repo_b = self.init_repo(self.tmp / "repo-b")
        copy_dir = repo_a / ".claude" / "roles" / "bin"
        copy_dir.mkdir(parents=True)
        script = copy_dir / "sweep-worktrees.py"
        shutil.copy2(SCRIPT, script)

        wt1 = self.tmp / "b-wt1"
        wt2 = self.tmp / "b-wt2"
        self.git(repo_b, "worktree", "add", "-q", "-b", "card/b-shared", str(wt1), "main")
        self.git(repo_b, "worktree", "add", "-q", "--force", str(wt2), "card/b-shared")
        self.write_worktrees(
            [
                self.entry(repo_b, "refs/heads/main", "main", is_main=True),
                self.entry(wt1, "refs/heads/card/b-shared", "b-wt1"),
                self.entry(wt2, "refs/heads/card/b-shared", "b-wt2"),
            ]
        )

        result = self.run_sweep(
            "--repo", str(repo_b), "--json", script=script, cwd=repo_a
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        by_display = {
            row["display"]: row for row in json.loads(result.stdout)["worktrees"]
        }
        self.assertEqual(by_display["b-wt1"]["state"], "shared")
        self.assertEqual(by_display["b-wt1"]["action"], "keep")
        self.assertEqual(by_display["b-wt2"]["state"], "shared")
        self.assertEqual(by_display["b-wt2"]["action"], "keep")

    def test_branch_deleted_true_succeeds(self):
        repo, _wt, _branch = self.merged_fixture(self.tmp)
        result = self.run_apply_delete(
            repo,
            FAKE_ORCA_RM_RESPONSE=json.dumps(
                {"result": {"branchDeleted": True, "branchDeleteOutcome": "deleted"}}
            ),
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["action"], "removed")
        self.assertTrue(row["branch_deleted"])
        self.assertEqual(data["summary"]["removed"], 1)
        self.assertEqual(data["summary"]["failed"], 0)

        calls = self.calls()
        self.assertEqual(len(calls), 2)
        rm_call = calls[1]
        self.assertEqual(rm_call[:2], ["worktree", "rm"])
        self.assertIn("--delete-branch", rm_call)
        self.assertEqual(rm_call[rm_call.index("--environment") + 1], "local")

    def test_branch_deleted_false_records_outcome_and_fails_without_fallback(self):
        for outcome in ("checked-out", "preserved"):
            with self.subTest(outcome=outcome):
                base = self.tmp / outcome
                base.mkdir()
                self.log.unlink(missing_ok=True)
                repo, _wt, branch = self.merged_fixture(base)
                result = self.run_apply_delete(
                    repo,
                    FAKE_ORCA_RM_RESPONSE=json.dumps(
                        {
                            "result": {
                                "branchDeleted": False,
                                "branchDeleteOutcome": outcome,
                            }
                        }
                    ),
                )
                self.assertEqual(
                    result.returncode, 1, result.stdout + result.stderr
                )
                data = json.loads(result.stdout)
                row = data["worktrees"][0]
                self.assertEqual(row["action"], "failed")
                self.assertFalse(row["branch_deleted"])
                self.assertEqual(row["branch_delete_outcome"], outcome)
                self.assertIn(outcome, row["error"])
                self.assertEqual(data["summary"]["failed"], 1)
                self.assertEqual(data["summary"]["removed"], 0)
                verify = self.git(
                    repo,
                    "rev-parse",
                    "--verify",
                    f"refs/heads/{branch}",
                    check=False,
                )
                self.assertEqual(
                    verify.returncode,
                    0,
                    "branch must stay when Orca reports branchDeleted=false",
                )

    def test_old_host_without_branch_deleted_falls_back_to_git(self):
        repo, _wt, branch = self.merged_fixture(self.tmp)
        result = self.run_apply_delete(repo, FAKE_ORCA_RM_RESPONSE='{"result": {}}')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["action"], "removed")
        self.assertTrue(row["branch_deleted"])
        self.assertEqual(data["summary"]["failed"], 0)
        verify = self.git(
            repo, "rev-parse", "--verify", f"refs/heads/{branch}", check=False
        )
        self.assertNotEqual(verify.returncode, 0)

    def test_old_host_fallback_failure_counts_as_failed(self):
        repo, _wt, branch = self.merged_fixture(self.tmp)
        result = self.run_apply_delete(
            repo,
            FAKE_ORCA_RM_RESPONSE='{"result": {}}',
            FAKE_ORCA_RM_REMOVE="0",
        )
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["action"], "failed")
        self.assertFalse(row["branch_deleted"])
        self.assertTrue(row["error"])
        self.assertEqual(data["summary"]["failed"], 1)
        verify = self.git(
            repo, "rev-parse", "--verify", f"refs/heads/{branch}", check=False
        )
        self.assertEqual(verify.returncode, 0)

    def test_worktree_rm_failure_counts_as_failed(self):
        repo, _wt, _branch = self.merged_fixture(self.tmp)
        result = self.run_apply_delete(repo, FAKE_ORCA_RM_EXIT="1")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["action"], "failed")
        self.assertIn("fake rm failure", row["error"])
        self.assertEqual(data["summary"]["failed"], 1)

    def test_non_local_env_refuses_without_orca_calls(self):
        repo, _wt, _branch = self.merged_fixture(self.tmp)
        result = self.run_apply_delete(repo, ORCA_ENV="staging")
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("ORCA_ENV", result.stderr)
        self.assertIn("local", result.stderr)
        self.assertEqual(self.calls(), [])


    def test_dirty_merged_worktree_kept_even_when_apply(self):
        repo = self.init_repo(self.tmp / "repo-dirty")
        wt = self.tmp / "wt-dirty-merged"
        self.git(repo, "worktree", "add", "-q", "-b", "card/merged", str(wt), "main")
        (wt / "feat.txt").write_text("feat\n", encoding="utf-8")
        self.git(wt, "add", "feat.txt")
        self.git(wt, "commit", "-qm", "feature commit")
        sha = self.git(wt, "rev-parse", "HEAD").stdout.strip()
        self.git(repo, "cherry-pick", sha)
        (wt / "untracked.txt").write_text("dirty\n", encoding="utf-8")
        self.write_worktrees(
            [
                self.entry(repo, "refs/heads/main", "main", is_main=True),
                self.entry(wt, "refs/heads/card/merged", "wt-dirty-merged"),
            ]
        )

        result = self.run_sweep("--repo", str(repo), "--apply", "--json")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["state"], "dirty")
        self.assertEqual(row["action"], "keep")
        self.assertEqual(data["summary"]["removable"], 0)
        self.assertEqual(data["summary"]["removed"], 0)
        self.assertEqual(data["summary"]["kept"], 1)
        self.assertTrue(wt.exists())
        self.assertEqual(len(self.calls()), 1)

    def test_missing_path_base_and_non_card_branch_states(self):
        repo = self.init_repo(self.tmp / "repo-states")
        wt_base = self.tmp / "wt-base"
        self.git(repo, "worktree", "add", "-q", "--force", str(wt_base), "main")
        wt_feature = self.tmp / "wt-feature"
        self.git(repo, "worktree", "add", "-q", "-b", "feature/merged", str(wt_feature), "main")
        missing = self.tmp / "wt-missing"
        self.write_worktrees(
            [
                self.entry(repo, "refs/heads/main", "main", is_main=True),
                self.entry(wt_base, "refs/heads/main", "wt-base"),
                self.entry(wt_feature, "refs/heads/feature/merged", "wt-feature"),
                self.entry(missing, "refs/heads/card/missing", "wt-missing"),
            ]
        )

        result = self.run_sweep("--repo", str(repo), "--json")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        by_display = {row["display"]: row for row in data["worktrees"]}
        self.assertEqual(by_display["wt-base"]["state"], "base")
        self.assertEqual(by_display["wt-base"]["action"], "keep")
        self.assertEqual(by_display["wt-feature"]["state"], "merged")
        self.assertEqual(by_display["wt-feature"]["action"], "would-remove")
        self.assertEqual(by_display["wt-feature"]["branch_action"], "keep")
        self.assertEqual(by_display["wt-feature"]["branch_keep_reason"], "non-card")
        self.assertEqual(by_display["wt-missing"]["state"], "missing")
        self.assertEqual(by_display["wt-missing"]["action"], "keep")
        self.assertEqual(data["summary"]["removable"], 1)
        self.assertEqual(data["summary"]["kept"], 2)
        self.assertEqual(data["summary"]["failed"], 0)
        self.assertEqual(data["summary"]["non_card_branches_kept"], 1)

    def test_apply_delete_branches_keeps_non_card_branch_but_removes_worktree(self):
        repo = self.init_repo(self.tmp / "repo-non-card")
        wt = self.tmp / "wt-feature"
        branch = "feature/merged"
        self.git(repo, "worktree", "add", "-q", "-b", branch, str(wt), "main")
        (wt / "feature.txt").write_text("feature\n", encoding="utf-8")
        self.git(wt, "add", "feature.txt")
        self.git(wt, "commit", "-qm", "feature commit")
        sha = self.git(wt, "rev-parse", "HEAD").stdout.strip()
        self.git(repo, "cherry-pick", sha)
        self.write_worktrees(
            [
                self.entry(repo, "refs/heads/main", "main", is_main=True),
                self.entry(wt, f"refs/heads/{branch}", "wt-feature"),
            ]
        )

        dry_run = self.run_sweep("--repo", str(repo), "--delete-branches", "--json")
        self.assertEqual(dry_run.returncode, 0, dry_run.stdout + dry_run.stderr)
        dry_data = json.loads(dry_run.stdout)
        dry_row = dry_data["worktrees"][0]
        self.assertEqual(dry_row["action"], "would-remove")
        self.assertEqual(dry_row["branch_action"], "keep")
        self.assertEqual(dry_row["branch_keep_reason"], "non-card")
        self.assertEqual(dry_data["summary"]["non_card_branches_kept"], 1)

        text = self.run_sweep("--repo", str(repo), "--delete-branches")
        self.assertEqual(text.returncode, 0, text.stdout + text.stderr)
        self.assertIn("BRANCH_ACTION", text.stdout)
        self.assertIn("keep (non-card)", text.stdout)
        self.assertIn("non-card/* branches are always kept", text.stdout)

        self.log.unlink(missing_ok=True)
        result = self.run_apply_delete(repo, FAKE_ORCA_RM_RESPONSE='{"result": {}}')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        data = json.loads(result.stdout)
        row = data["worktrees"][0]
        self.assertEqual(row["action"], "removed")
        self.assertEqual(row["branch_action"], "keep")
        self.assertEqual(row["branch_keep_reason"], "non-card")
        self.assertFalse(row["branch_deleted"])
        self.assertEqual(row["branch_delete_outcome"], "preserved-non-card")
        self.assertEqual(row["error"], "")
        self.assertEqual(data["summary"]["removed"], 1)
        self.assertEqual(data["summary"]["failed"], 0)
        self.assertEqual(data["summary"]["non_card_branches_kept"], 1)
        self.assertFalse(wt.exists())

        verify = self.git(repo, "rev-parse", "--verify", f"refs/heads/{branch}", check=False)
        self.assertEqual(verify.returncode, 0, "non-card branch must be preserved")
        calls = self.calls()
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[1][:2], ["worktree", "rm"])
        self.assertNotIn("--delete-branch", calls[1])


if __name__ == "__main__":
    unittest.main()
