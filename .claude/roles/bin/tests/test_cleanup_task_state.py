import argparse
import datetime as dt
import importlib.util
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

BIN_DIR = Path(__file__).resolve().parents[1]
SCRIPT = BIN_DIR / "cleanup-task-state.py"
UPDATE_RE = re.compile(r"^- 更新[：:]")


def load_cleanup_module():
    spec = importlib.util.spec_from_file_location("cleanup_task_state", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def make_args(**overrides):
    values = {
        "state_dir": None,
        "apply": False,
        "current_keep_days": 0,
        "current_keep_min": 2,
        "backlog_keep_days": 1,
        "now": None,
    }
    values.update(overrides)
    return argparse.Namespace(**values)


def meaningful_lines(text):
    return [line for line in text.splitlines() if line.strip() and not UPDATE_RE.match(line)]


CURRENT_FIXTURE = """# CURRENT

- 更新：2026-12-01 08:00（手写）

- **任务 1（2026-12-22）**：最新现场
- **任务 2（2026-12-21）**：次新现场
- **任务 3（2026-12-05）**：旧现场
- **任务 4（2026-12-01）**：更旧现场
- **任务 5**：当前卡：card-active
"""

BACKLOG_FIXTURE = """# backlog · 任务队列（跨会话）

> 队列说明：每行一条。

> 旧备注（2026-12-01）：已过期

## 队列

| # | 任务 | 优先级 | 提出日期 | 状态 | 备注 |
|---|---|---|---|---|---|

## 约定

- 状态：`待拆卡`

---

# 计划：旧计划（2026-12-01）
旧计划正文

# 计划：今日计划（2026-12-22）
今日计划正文

# 计划：无日期计划
无日期正文
"""


class PlanCurrentTest(unittest.TestCase):
    def setUp(self):
        self.module = load_cleanup_module()
        self.now = dt.datetime(2026, 12, 22, 0, 10)
        self.today = self.now.date()

    def test_split_current_ignores_update_lines(self):
        lines = CURRENT_FIXTURE.splitlines()
        _, blocks = self.module.split_current(lines)
        self.assertEqual(len(blocks), 5)
        self.assertTrue(all(block.startswith("- ") for block in blocks))
        self.assertEqual(blocks[0], "- **任务 1（2026-12-22）**：最新现场")

    def test_update_line_inside_block_is_dropped_not_split(self):
        text = (
            "# CURRENT\n\n"
            "- 更新：2026-12-01 08:00（手写）\n\n"
            "- **新 1（2026-12-22）**：内容\n"
            "- **新 2（2026-12-22）**：内容\n"
            "- **旧（2026-12-01）**：内容\n"
            "- 更新：2026-12-02 08:00（块内元数据）\n"
            "- **当前**：当前卡：card-x\n"
        )
        args = make_args(now=self.now)
        new_text, archived, kept = self.module.plan_current(text, args, self.today)
        self.assertEqual(len(archived), 1)
        self.assertEqual(kept, 3)
        self.assertNotIn("块内元数据", new_text)
        self.assertEqual(new_text.count("- 更新："), 1)
        self.assertIn("- **新 1（2026-12-22）**：内容", new_text)
        self.assertIn("- **新 2（2026-12-22）**：内容", new_text)
        self.assertIn("- **当前**：当前卡：card-x", new_text)
        self.assertNotIn("- **旧（2026-12-01）**：内容", new_text)

    def test_keeps_first_two_active_card_and_today(self):
        text = CURRENT_FIXTURE + "- **任务 6（2026-12-22）**：今日附记\n"
        args = make_args(now=self.now)
        new_text, archived, kept = self.module.plan_current(text, args, self.today)
        self.assertEqual(kept, 4)
        self.assertEqual(len(archived), 2)
        self.assertIn("任务 1", new_text)
        self.assertIn("任务 2", new_text)
        self.assertIn("当前卡：card-active", new_text)
        self.assertIn("任务 6", new_text)
        self.assertNotIn("任务 3", new_text)
        self.assertNotIn("任务 4", new_text)
        self.assertIn("任务 3", archived[0])
        self.assertIn("任务 4", archived[1])

    def test_keep_days_retains_recent_dated_block(self):
        text = CURRENT_FIXTURE.replace("任务 3（2026-12-05）", "任务 3（2026-12-21）")
        args = make_args(now=self.now, current_keep_days=1)
        new_text, archived, _ = self.module.plan_current(text, args, self.today)
        self.assertIn("任务 3", new_text)
        self.assertEqual([block for block in archived if "任务 3" in block], [])
        self.assertEqual(len(archived), 1)
        self.assertIn("任务 4", archived[0])

    def test_header_points_at_archive_and_uses_now(self):
        args = make_args(now=self.now)
        new_text, _, _ = self.module.plan_current(CURRENT_FIXTURE, args, self.today)
        self.assertTrue(new_text.startswith("# CURRENT\n"))
        self.assertIn("- 更新：2026-12-22 00:10（每日自动清理；", new_text)
        self.assertIn("历史归档：`.claude/state/archive/CURRENT-archive.md`）", new_text)

    def test_idempotent_second_run_returns_text_unchanged(self):
        args = make_args(now=self.now)
        first, _, _ = self.module.plan_current(CURRENT_FIXTURE, args, self.today)
        second, archived, kept = self.module.plan_current(first, args, self.today)
        self.assertEqual(second, first)
        self.assertEqual(archived, [])
        self.assertEqual(kept, 3)

    def test_line_cap_moves_oldest_kept_blocks_to_archive(self):
        blocks = []
        for index in range(1, 5):
            body = [f"- **任务 {index}（2026-12-22）**：正文"]
            body.extend(f"  续行 {index}-{line}" for line in range(1, 16))
            blocks.append("\n".join(body))
        text = "# CURRENT\n\n- 更新：2026-12-01 08:00（手写）\n\n" + "\n".join(blocks) + "\n"
        args = make_args(now=self.now, current_keep_min=4)
        new_text, archived, kept = self.module.plan_current(text, args, self.today)
        self.assertLessEqual(len(new_text.splitlines()), 40)
        self.assertGreater(len(archived), 0)
        self.assertLess(kept, 4)
        archived_blob = "\n\n".join(archived)
        self.assertLess(archived_blob.index("任务 3"), archived_blob.index("任务 4"))
        for index in range(1, 5):
            self.assertTrue(
                f"任务 {index}" in new_text or f"任务 {index}" in archived_blob,
                f"任务 {index} 丢失",
            )

    def test_no_blocks_returns_input(self):
        text = "# CURRENT\n\n- 更新：2026-12-01 08:00\n"
        args = make_args(now=self.now)
        new_text, archived, kept = self.module.plan_current(text, args, self.today)
        self.assertEqual(new_text, text)
        self.assertEqual(archived, [])
        self.assertEqual(kept, 0)


class PlanBacklogTest(unittest.TestCase):
    def setUp(self):
        self.module = load_cleanup_module()
        self.now = dt.datetime(2026, 12, 22, 0, 10)
        self.today = self.now.date()

    def test_keeps_queue_recent_plan_and_undated_plan(self):
        args = make_args(now=self.now)
        new_text, archived, kept_sections = self.module.plan_backlog(
            BACKLOG_FIXTURE, args, self.today
        )
        self.assertEqual(kept_sections, 2)
        self.assertIn("## 队列", new_text)
        self.assertIn("## 约定", new_text)
        self.assertIn("今日计划正文", new_text)
        self.assertIn("无日期正文", new_text)
        self.assertNotIn("旧计划正文", new_text)
        self.assertNotIn("旧备注（2026-12-01）", new_text)
        self.assertIn("> 队列说明：每行一条。", new_text)
        self.assertIn("archive/backlog-archive.md", new_text)
        self.assertEqual(len(archived), 2)
        self.assertIn("旧备注（2026-12-01）", archived[0])
        self.assertIn("旧计划正文", archived[1])

    def test_archive_pointer_inserted_once_below_title(self):
        args = make_args(now=self.now)
        first, _, _ = self.module.plan_backlog(BACKLOG_FIXTURE, args, self.today)
        self.assertEqual(first.count("archive/backlog-archive.md"), 1)
        self.assertEqual(first.splitlines()[0], "# backlog · 任务队列（跨会话）")
        self.assertTrue(first.splitlines()[1].startswith("> 历史计划与旧备注已归档到"))

    def test_idempotent_second_run_returns_text_unchanged(self):
        args = make_args(now=self.now)
        first, _, _ = self.module.plan_backlog(BACKLOG_FIXTURE, args, self.today)
        second, archived, kept_sections = self.module.plan_backlog(first, args, self.today)
        self.assertEqual(second, first)
        self.assertEqual(archived, [])
        self.assertEqual(kept_sections, 0)

    def test_no_archived_content_returns_input(self):
        text = "# backlog\n\n> 队列说明：待拆卡。\n\n# 计划：今日（2026-12-22）\n正文\n"
        args = make_args(now=self.now)
        new_text, archived, _ = self.module.plan_backlog(text, args, self.today)
        self.assertEqual(new_text, text)
        self.assertEqual(archived, [])

    def test_old_plan_becomes_kept_when_keep_days_covers_it(self):
        text = (
            "# backlog\n\n"
            "> 旧备注（2026-12-01）：过期\n\n"
            "# 计划：旧计划（2026-12-10）\n旧计划正文\n\n"
            "# 计划：今日计划（2026-12-22）\n今日计划正文\n"
        )
        args = make_args(now=self.now, backlog_keep_days=15)
        new_text, archived, kept_sections = self.module.plan_backlog(text, args, self.today)
        self.assertIn("旧计划正文", new_text)
        self.assertIn("今日计划正文", new_text)
        self.assertEqual(kept_sections, 2)
        self.assertEqual(len(archived), 1)
        self.assertIn("旧备注（2026-12-01）", archived[0])


class CleanupCliTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="cleanup-task-state-"))
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.state = self.tmp / ".claude" / "state"
        self.state.mkdir(parents=True)
        (self.state / "CURRENT.md").write_text(CURRENT_FIXTURE, encoding="utf-8")
        (self.state / "backlog.md").write_text(BACKLOG_FIXTURE, encoding="utf-8")

    def run_cli(self, *extra, script=SCRIPT):
        return subprocess.run(
            [sys.executable, str(script), *extra],
            text=True,
            capture_output=True,
        )

    def test_dry_run_reports_without_writing(self):
        result = self.run_cli("--state-dir", str(self.state), "--now", "2026-12-22T00:10:00")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("CURRENT.md:", result.stdout)
        self.assertIn("backlog.md:", result.stdout)
        self.assertIn("dry-run: use --apply to write", result.stdout)
        self.assertEqual((self.state / "CURRENT.md").read_text(encoding="utf-8"), CURRENT_FIXTURE)
        self.assertEqual((self.state / "backlog.md").read_text(encoding="utf-8"), BACKLOG_FIXTURE)
        self.assertFalse((self.state / "archive").exists())

    def test_apply_archives_without_losing_content(self):
        archive_dir = self.state / "archive"
        archive_dir.mkdir()
        existing = archive_dir / "CURRENT-archive.md"
        existing.write_text("旧归档前言\n", encoding="utf-8")
        result = self.run_cli(
            "--state-dir", str(self.state), "--now", "2026-12-22T00:10:00", "--apply"
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("applied", result.stdout)

        new_current = (self.state / "CURRENT.md").read_text(encoding="utf-8")
        archive_current = existing.read_text(encoding="utf-8")
        self.assertTrue(archive_current.startswith("旧归档前言\n"))
        self.assertIn("## 2026-12-22 00:10 CURRENT 归档（2 条）", archive_current)
        self.assertLess(len(new_current), len(CURRENT_FIXTURE))
        self.assertLessEqual(len(new_current.splitlines()), 40)

        combined = new_current + "\n" + archive_current
        for line in meaningful_lines(CURRENT_FIXTURE):
            self.assertIn(line, combined)

        new_backlog = (self.state / "backlog.md").read_text(encoding="utf-8")
        archive_backlog = (archive_dir / "backlog-archive.md").read_text(encoding="utf-8")
        self.assertIn("## 2026-12-22 00:10 backlog 归档（2 节）", archive_backlog)
        combined_backlog = new_backlog + "\n" + archive_backlog
        for line in meaningful_lines(BACKLOG_FIXTURE):
            self.assertIn(line, combined_backlog)

    def test_second_apply_is_idempotent(self):
        first = self.run_cli(
            "--state-dir", str(self.state), "--now", "2026-12-22T00:10:00", "--apply"
        )
        self.assertEqual(first.returncode, 0, first.stderr)
        current_after_first = (self.state / "CURRENT.md").read_text(encoding="utf-8")
        backlog_after_first = (self.state / "backlog.md").read_text(encoding="utf-8")
        archive_current = (self.state / "archive" / "CURRENT-archive.md").read_text(
            encoding="utf-8"
        )
        archive_backlog = (self.state / "archive" / "backlog-archive.md").read_text(
            encoding="utf-8"
        )

        second = self.run_cli(
            "--state-dir", str(self.state), "--now", "2026-12-22T00:10:00", "--apply"
        )
        self.assertEqual(second.returncode, 0, second.stderr)
        self.assertIn("archived=0", second.stdout)
        self.assertEqual((self.state / "CURRENT.md").read_text(encoding="utf-8"), current_after_first)
        self.assertEqual((self.state / "backlog.md").read_text(encoding="utf-8"), backlog_after_first)
        self.assertEqual(
            (self.state / "archive" / "CURRENT-archive.md").read_text(encoding="utf-8"),
            archive_current,
        )
        self.assertEqual(
            (self.state / "archive" / "backlog-archive.md").read_text(encoding="utf-8"),
            archive_backlog,
        )

    def test_backlog_is_optional(self):
        (self.state / "backlog.md").unlink()
        result = self.run_cli(
            "--state-dir", str(self.state), "--now", "2026-12-22T00:10:00", "--apply"
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("CURRENT.md:", result.stdout)
        self.assertNotIn("backlog.md:", result.stdout)
        self.assertTrue((self.state / "archive" / "CURRENT-archive.md").exists())

    def test_missing_current_fails_without_writing(self):
        (self.state / "CURRENT.md").unlink()
        result = self.run_cli(
            "--state-dir", str(self.state), "--now", "2026-12-22T00:10:00", "--apply"
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("missing", result.stderr)
        self.assertFalse((self.state / "archive").exists())
        self.assertEqual((self.state / "backlog.md").read_text(encoding="utf-8"), BACKLOG_FIXTURE)

    def test_default_state_dir_resolves_from_script_location(self):
        copied_script = self.tmp / ".claude" / "roles" / "bin" / "cleanup-task-state.py"
        copied_script.parent.mkdir(parents=True)
        shutil.copy2(SCRIPT, copied_script)
        result = self.run_cli("--now", "2026-12-22T00:10:00", "--apply", script=copied_script)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("applied", result.stdout)
        new_current = (self.state / "CURRENT.md").read_text(encoding="utf-8")
        self.assertIn("每日自动清理", new_current)
        self.assertTrue((self.state / "archive" / "CURRENT-archive.md").exists())


if __name__ == "__main__":
    unittest.main()
