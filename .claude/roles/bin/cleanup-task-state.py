#!/usr/bin/env python3
"""Archive stale task state so session-start context stays small."""

import argparse
import datetime as dt
import re
from pathlib import Path

DATE_RE = re.compile(r"(20\d{2})-(\d{2})-(\d{2})")
CURRENT_CARD_RE = re.compile(r"当前卡\s*[：:]")
ARCHIVE_MARKER = "历史归档：`.claude/state/archive/"


def parse_args():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--state-dir",
        default=str(Path(__file__).resolve().parents[2] / "state"),
    )
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--current-keep-days", type=int, default=0)
    parser.add_argument("--current-keep-min", type=int, default=2)
    parser.add_argument("--backlog-keep-days", type=int, default=1)
    parser.add_argument("--now", help="ISO timestamp for deterministic runs")
    return parser.parse_args()


def latest_date(text, today):
    dates = []
    for match in DATE_RE.finditer(text):
        try:
            dates.append(dt.date(int(match.group(1)), int(match.group(2)), int(match.group(3))))
        except ValueError:
            continue
    return max(dates) if dates else None


def is_active_block(text):
    return bool(CURRENT_CARD_RE.search(text))


def split_current(lines):
    starts = [
        idx
        for idx, line in enumerate(lines)
        if line.startswith("- ") and not re.match(r"^- 更新[：:]", line)
    ]
    if not starts:
        return lines, []
    prefix = lines[: starts[0]]
    blocks = []
    for pos, start in enumerate(starts):
        end = starts[pos + 1] if pos + 1 < len(starts) else len(lines)
        block = [line for line in lines[start:end] if not re.match(r"^- 更新[：:]", line)]
        while block and not block[-1].strip():
            block.pop()
        blocks.append("\n".join(block))
    return prefix, blocks


def plan_current(text, args, today):
    lines = text.splitlines()
    _, blocks = split_current(lines)
    if not blocks:
        return text, [], 0
    cutoff = today - dt.timedelta(days=args.current_keep_days)
    kept = []
    archived = []
    for idx, block in enumerate(blocks):
        date = latest_date(block, today)
        keep = (
            idx < args.current_keep_min
            or is_active_block(block)
            or (date is not None and date >= cutoff)
        )
        (kept if keep else archived).append(block)

    header = [
        "# CURRENT",
        "",
        f"- 更新：{args.now.strftime('%Y-%m-%d %H:%M')}（每日自动清理；{ARCHIVE_MARKER}CURRENT-archive.md`）",
    ]
    if not archived and len(lines) <= 40 and text.lstrip().startswith("# CURRENT"):
        return text, [], len(kept)

    rebuilt = "\n".join(header + [""] + [f"{block}\n" for block in kept]).rstrip() + "\n"
    while len(rebuilt.splitlines()) > 40 and len(kept) > 1:
        archived.insert(0, kept.pop())
        rebuilt = "\n".join(header + [""] + [f"{block}\n" for block in kept]).rstrip() + "\n"
    return rebuilt, archived, len(kept)


def split_notes(preamble_lines):
    blocks = []
    current = []
    for line in preamble_lines:
        if line.lstrip().startswith(">"):
            current.append(line)
        else:
            if current:
                blocks.append("\n".join(current))
                current = []
    if current:
        blocks.append("\n".join(current))
    return blocks


def plan_backlog(text, args, today):
    matches = list(re.finditer(r"(?m)^# 计划：", text))
    if not matches:
        preamble = text
        sections = []
    else:
        preamble = text[: matches[0].start()]
        sections = []
        for idx, match in enumerate(matches):
            end = matches[idx + 1].start() if idx + 1 < len(matches) else len(text)
            sections.append(text[match.start() : end].rstrip() + "\n")

    keep_cutoff = today - dt.timedelta(days=args.backlog_keep_days)
    def should_keep(block, heading=None):
        date = latest_date(heading, today) if heading else None
        if date is None:
            date = latest_date(block, today)
        if date is None:
            return True
        return date >= keep_cutoff

    preamble_lines = preamble.splitlines()
    kept_preamble = []
    archived_notes = []
    note_buffer = []
    for line in preamble_lines:
        if line.lstrip().startswith(">"):
            note_buffer.append(line)
            continue
        if note_buffer:
            note = "\n".join(note_buffer)
            if should_keep(note):
                kept_preamble.extend(note_buffer)
            else:
                archived_notes.append(note)
            note_buffer = []
        kept_preamble.append(line)
    if note_buffer:
        note = "\n".join(note_buffer)
        if should_keep(note):
            kept_preamble.extend(note_buffer)
        else:
            archived_notes.append(note)

    kept_sections = []
    archived_sections = []
    for section in sections:
        heading = section.splitlines()[0] if section.splitlines() else ""
        (kept_sections if should_keep(section, heading) else archived_sections).append(section)

    if not archived_notes and not archived_sections:
        return text, [], 0

    preamble_text = "\n".join(kept_preamble).rstrip() + "\n"
    if "archive/backlog-archive.md" not in preamble_text:
        lines = preamble_text.splitlines()
        insert_at = 1 if lines and lines[0].startswith("# ") else 0
        lines.insert(
            insert_at,
            f"> 历史计划与旧备注已归档到 `.claude/state/archive/backlog-archive.md`（每日自动清理）。",
        )
        preamble_text = "\n".join(lines) + "\n"

    rebuilt = preamble_text + "\n" + "\n".join(kept_sections)
    if not kept_sections:
        rebuilt = preamble_text
    return rebuilt.rstrip() + "\n", archived_notes + archived_sections, len(kept_sections)


def append_archive(path, heading, blocks):
    if not blocks:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    existing = path.read_text(encoding="utf-8") if path.exists() else ""
    if existing and not existing.endswith("\n"):
        existing += "\n"
    payload = f"{existing}\n## {heading}\n\n" + "\n\n".join(blocks) + "\n"
    path.write_text(payload, encoding="utf-8")


def main():
    args = parse_args()
    state = Path(args.state_dir)
    current_path = state / "CURRENT.md"
    backlog_path = state / "backlog.md"
    archive_dir = state / "archive"
    now = dt.datetime.fromisoformat(args.now) if args.now else dt.datetime.now()
    args.now = now
    today = now.date()

    if not current_path.exists():
        raise SystemExit(f"missing {current_path}")

    current_text = current_path.read_text(encoding="utf-8")
    new_current, archived_current, kept_current = plan_current(current_text, args, today)

    backlog_text = backlog_path.read_text(encoding="utf-8") if backlog_path.exists() else ""
    new_backlog, archived_backlog, kept_sections = (
        plan_backlog(backlog_text, args, today) if backlog_path.exists() else (backlog_text, [], 0)
    )

    print(f"CURRENT.md: {len(current_text)} -> {len(new_current)} chars, "
          f"{len(current_text.splitlines())} -> {len(new_current.splitlines())} lines, "
          f"kept={kept_current} archived={len(archived_current)}")
    if backlog_path.exists():
        print(f"backlog.md: {len(backlog_text)} -> {len(new_backlog)} chars, "
              f"{len(backlog_text.splitlines())} -> {len(new_backlog.splitlines())} lines, "
              f"kept_sections={kept_sections} archived={len(archived_backlog)}")

    if not args.apply:
        print("dry-run: use --apply to write")
        return

    if new_current != current_text:
        current_path.write_text(new_current, encoding="utf-8")
        append_archive(
            archive_dir / "CURRENT-archive.md",
            f"{now.strftime('%Y-%m-%d %H:%M')} CURRENT 归档（{len(archived_current)} 条）",
            archived_current,
        )
    if backlog_path.exists() and new_backlog != backlog_text:
        backlog_path.write_text(new_backlog, encoding="utf-8")
        append_archive(
            archive_dir / "backlog-archive.md",
            f"{now.strftime('%Y-%m-%d %H:%M')} backlog 归档（{len(archived_backlog)} 节）",
            archived_backlog,
        )
    print("applied")


if __name__ == "__main__":
    main()
