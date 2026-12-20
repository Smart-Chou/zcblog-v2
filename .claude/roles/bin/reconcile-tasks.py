#!/usr/bin/env python3
"""Reconciliation report for Orca bot suggestions, items, worktrees, and backlog state.

Reports go to stdout by default; --out only accepts paths under the state directory.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import re
import sqlite3
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ITEMS_DB = Path.home() / ".config" / "orca" / "bot-items.sqlite"
DEFAULT_LOOK_AROUND = Path.home() / ".config" / "orca" / "bot-look-around.json"
DEFAULT_BOTS_DIR = Path.home() / ".orca" / "bots"
RUN_TIMEOUT = float(os.environ.get("RECONCILE_TASKS_TIMEOUT", "30"))
SQLITE_TIMEOUT = float(os.environ.get("RECONCILE_SQLITE_TIMEOUT", "1.0"))

CLOSED_STATUSES = {"done", "canceled"}
OPEN_ITEM_STATUSES = {"planned", "working", "waiting", "needs_you"}
BACKLOG_DONE_RE = re.compile(r"已合入|已完成|已决|已关闭|已取消|已收口|已解决|\bdone\b|\bcanceled\b", re.I)
MERGE_TEXT_RE = re.compile(
    r"(?:已合入\s*main|已合并到\s*main|已合入\s*到\s*main|merged\s+(?:into|to)\s+main)(?![A-Za-z0-9_-])",
    re.I,
)
CHERRY_RE = re.compile(r"cherry-pick\s+([0-9a-f]{7,40})[^\n]*?(?:→|->|=>)\s*([0-9a-f]{7,40})", re.I)
CARD_PATH_RE = re.compile(r"cards/([A-Za-z0-9._-]+)\.md")
SHA_RE = re.compile(r"(?<![0-9a-z-])(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![0-9a-z-])", re.I)
CLEANUP_ACTION_RE = re.compile(r"清理|清除|删除|移除|清掉|删掉|clean(?:up)?|remove|delete", re.I)
CLEANUP_OBJECT_RE = re.compile(r"分支|branch(?:es)?|worktree(?:s)?|工作区", re.I)


def run(cmd: list[str], cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    try:
        return subprocess.run(
            cmd,
            cwd=str(cwd) if cwd else None,
            text=True,
            capture_output=True,
            timeout=RUN_TIMEOUT,
        )
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(cmd, 124, "", f"timed out after {RUN_TIMEOUT}s")
    except FileNotFoundError as exc:
        return subprocess.CompletedProcess(cmd, 127, "", str(exc))
    except OSError as exc:
        return subprocess.CompletedProcess(cmd, 126, "", str(exc))


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    return run(["git", "-C", str(repo), *args])


def git_query_error(label: str, result: subprocess.CompletedProcess[str]) -> str:
    detail = " ".join((result.stderr or result.stdout).split())
    if not detail:
        detail = f"exit {result.returncode}"
    return f"{label} 失败（exit {result.returncode}）：{detail}"


def fmt_ms(value: object) -> str:
    if value is None or isinstance(value, bool):
        return ""
    if isinstance(value, (int, float)):
        if isinstance(value, float) and not math.isfinite(value):
            return ""
        try:
            return dt.datetime.fromtimestamp(value / 1000, tz=dt.timezone.utc).strftime("%Y-%m-%d")
        except (OverflowError, OSError, ValueError):
            return ""
    text = value if isinstance(value, str) else str(value)
    return text[:10]


def load_bot_names(bots_dir: Path) -> dict[str, str]:
    names: dict[str, str] = {}
    if not bots_dir.is_dir():
        return names
    for path in sorted(bots_dir.glob("*/bot.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError):
            continue
        if not isinstance(data, dict):
            continue
        bot_id = data.get("id")
        name = data.get("name")
        if isinstance(bot_id, str) and isinstance(name, str) and bot_id and name:
            names[bot_id] = name
    return names


def normalize_title(text: str) -> str:
    return re.sub(r"[\s\W_]+", "", text.lower())


def tokenize_title(text: str) -> set[str]:
    tokens: set[str] = set()
    for match in re.finditer(r"[a-z0-9]+", text.lower()):
        if len(match.group()) >= 2:
            tokens.add(match.group())
    cjk = "".join(re.findall(r"[\u4e00-\u9fff]+", text))
    for i in range(len(cjk) - 1):
        tokens.add(cjk[i : i + 2])
    if len(cjk) == 1:
        tokens.add(cjk)
    return tokens


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def extract_refs(text: str, card_slugs: list[str] | None = None) -> set[str]:
    refs: set[str] = set()
    for pattern, prefix in (
        (r"\bPR\s*#?\s*(\d+)\b", "pr"),
        (r"\bissue\s*#?\s*(\d+)\b", "issue"),
        (r"\bitem\s*#?\s*(\d+)\b", "item"),
    ):
        for match in re.finditer(pattern, text, re.I):
            refs.add(f"{prefix}:{match.group(1)}")
    for match in SHA_RE.finditer(text):
        refs.add(f"sha:{match.group().lower()}")
    for slug in card_slugs or []:
        if len(slug) >= 8 and slug in text:
            refs.add(f"card:{slug}")
    return refs


def cluster_entries(
    entries: list[dict],
    threshold: float,
    card_slugs: list[str] | None = None,
    include_refs: bool = True,
) -> list[dict]:
    n = len(entries)
    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    tokens = [tokenize_title(e["title"]) for e in entries]
    norms = [normalize_title(e["title"]) for e in entries]
    refs = [extract_refs(e["title"], card_slugs) for e in entries]
    pair_reasons: dict[int, set[str]] = defaultdict(set)

    for i in range(n):
        for j in range(i + 1, n):
            if norms[i] and norms[i] == norms[j]:
                union(i, j)
                pair_reasons[i].add("same-title")
            elif tokens[i] and tokens[j] and jaccard(tokens[i], tokens[j]) >= threshold:
                union(i, j)
                pair_reasons[i].add("near-title")

    ref_indices: dict[str, list[int]] = defaultdict(list)
    if include_refs:
        for i, ref_set in enumerate(refs):
            for ref in ref_set:
                ref_indices[ref].append(i)
    for ref, idxs in ref_indices.items():
        if len(idxs) < 2:
            continue
        first = idxs[0]
        for other in idxs[1:]:
            union(first, other)
            pair_reasons[first].add(f"ref:{ref}")

    groups: dict[int, list[int]] = defaultdict(list)
    for i in range(n):
        groups[find(i)].append(i)

    clusters = []
    for root, idxs in groups.items():
        if len(idxs) < 2:
            continue
        reasons: set[str] = set()
        for i in idxs:
            reasons |= pair_reasons.get(i, set())
        statuses = Counter(entries[i]["status"] for i in idxs if entries[i].get("status"))
        bots = sorted({entries[i]["bot"] for i in idxs})
        ordered = sorted(idxs, key=lambda i: (entries[i].get("created_at", ""), entries[i]["title"]))
        clusters.append(
            {
                "size": len(idxs),
                "bots": bots,
                "statuses": dict(sorted(statuses.items())),
                "reasons": sorted(reasons),
                "entries": [entries[i] for i in ordered],
            }
        )
    clusters.sort(key=lambda c: (-c["size"], c["entries"][0]["title"]))
    return clusters


def load_suggestions(path: Path, bot_names: dict[str, str]) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("look-around root must be a JSON object")
    raw_bots = data.get("bots")
    if raw_bots is None:
        bots: dict = {}
    elif isinstance(raw_bots, dict):
        bots = raw_bots
    else:
        raise ValueError("look-around 'bots' must be a JSON object")
    suggestions = []
    for bot_id, bot_data in bots.items():
        if not isinstance(bot_data, dict):
            continue
        raw_suggestions = bot_data.get("suggestions") or []
        if not isinstance(raw_suggestions, list):
            continue
        for raw in raw_suggestions:
            if not isinstance(raw, dict):
                continue
            raw_title = raw.get("title")
            title = raw_title.strip() if isinstance(raw_title, str) else ""
            if not title:
                continue
            why = raw.get("why")
            ask = raw.get("ask")
            status = raw.get("status")
            suggestions.append(
                {
                    "id": raw.get("id"),
                    "bot_id": bot_id,
                    "bot": bot_names.get(bot_id, bot_id),
                    "title": title,
                    "why": why if isinstance(why, str) else "",
                    "ask": ask if isinstance(ask, str) else "",
                    "status": status if isinstance(status, str) and status else "unknown",
                    "created_at": fmt_ms(raw.get("createdAt")),
                    "resolved_at": fmt_ms(raw.get("resolvedAt")),
                }
            )
    suggestions.sort(key=lambda s: (s["created_at"], s["bot"], s["title"]))
    return suggestions


def event_texts(data_raw: object) -> list[str]:
    data = data_raw
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            data = {}
    texts = []
    if isinstance(data, dict):
        for key in ("text", "note", "description"):
            value = data.get(key)
            if isinstance(value, str) and value.strip():
                texts.append(value)
    return texts


def load_items(db_path: Path, bot_names: dict[str, str]) -> list[dict]:
    uri = db_path.resolve().as_uri() + "?mode=ro"
    connection = sqlite3.connect(uri, uri=True, timeout=SQLITE_TIMEOUT)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("BEGIN")
        raw_items = [dict(row) for row in connection.execute("SELECT * FROM items")]

        def sort_key(item: dict) -> tuple[int, float, str]:
            number = item.get("number")
            if isinstance(number, bool):
                return (2, 0, str(number))
            if isinstance(number, (int, float)):
                return (0, number, "")
            if number is None:
                return (2, 0, "")
            return (1, 0, str(number))

        raw_items.sort(key=sort_key)

        def query_item_table(
            table: str, columns: list[str], params: tuple, order_by: str | None = None
        ) -> list[dict]:
            def run_query(selected: list[str], order: str | None) -> list[dict]:
                sql = f"SELECT {', '.join(selected)} FROM {table} WHERE item_uid = ?"
                if order:
                    sql += f" ORDER BY {order}"
                return [dict(r) for r in connection.execute(sql, params)]

            try:
                return run_query(columns, order_by)
            except sqlite3.OperationalError as exc:
                message = str(exc).lower()
                if "no such table" in message:
                    return []
                if "no such column" not in message:
                    raise
            available = {row["name"] for row in connection.execute(f"PRAGMA table_info({table})")}
            if "item_uid" not in available:
                return []
            selected = [column for column in columns if column in available]
            if not selected:
                return []
            order = order_by if order_by in available else None
            return run_query(selected, order)

        items = []
        for item in raw_items:
            uid = item.get("uid")
            links = []
            events = []
            if uid is not None:
                links = query_item_table("item_links", ["kind", "ref"], (uid,))
                events = query_item_table(
                    "item_events",
                    ["kind", "actor", "data", "created_at"],
                    (uid,),
                    order_by="id",
                )
            texts = []
            if item.get("description"):
                texts.append(str(item["description"]))
            if item.get("close_note"):
                texts.append(str(item["close_note"]))
            for event in events:
                texts.extend(event_texts(event.get("data")))
            owner_id = item.get("owner_bot_id") or ""
            item["owner"] = bot_names.get(owner_id, owner_id)
            item["links"] = links
            item["events"] = events
            item["texts"] = texts
            items.append(item)
        return items
    finally:
        connection.close()


def load_cards(cards_dir: Path) -> list[dict]:
    cards = []
    if not cards_dir.is_dir():
        return cards
    for path in sorted(cards_dir.glob("*.md")):
        try:
            content = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            cards.append({"slug": path.stem, "title": path.stem})
            continue
        title = ""
        for line in content.splitlines():
            if line.startswith("# Card:"):
                value = line.split(":", 1)[1].strip()
                if value:
                    title = value
                    break
            elif line.startswith("# ") and not title:
                title = line[2:].strip()
        cards.append({"slug": path.stem, "title": title or path.stem})
    return cards


def split_backlog_cells(line: str) -> list[str]:
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|") and not body.endswith("\\|"):
        body = body[:-1]
    cells: list[str] = []
    chars: list[str] = []
    escaping = False
    for ch in body:
        if escaping:
            if ch == "|":
                chars.append("|")
            else:
                chars.append("\\")
                chars.append(ch)
            escaping = False
        elif ch == "\\":
            escaping = True
        elif ch == "|":
            cells.append("".join(chars).strip())
            chars = []
        else:
            chars.append(ch)
    if escaping:
        chars.append("\\")
    cells.append("".join(chars).strip())
    return cells


def parse_backlog(path: Path) -> list[dict]:
    if not path.is_file():
        return []
    rows: list[dict] = []
    header: list[str] | None = None
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line.startswith("|"):
            header = None
            continue
        cells = split_backlog_cells(line)
        if header is None:
            if any("任务" in c for c in cells) and any("状态" in c for c in cells):
                header = cells
            continue
        if all(not c or re.fullmatch(r":?-{2,}:?", c) for c in cells):
            continue
        if len(cells) < len(header):
            cells.extend([""] * (len(header) - len(cells)))
        row = dict(zip(header, cells))
        row["_task"] = next((v for k, v in row.items() if "任务" in k), "")
        row["_status"] = row.get("状态", "")
        row["_date"] = next((v for k, v in row.items() if "日期" in k), "")
        row["_number"] = row.get("#", "")
        row["_note"] = row.get("备注", "")
        rows.append(row)
    return rows


def branch_cherry(repo: Path, base: str, branch: str) -> list[str] | None:
    result = branch_cherry_result(repo, base, branch)
    if result.returncode != 0:
        return None
    return [line for line in result.stdout.splitlines() if line.strip()]


def branch_cherry_result(repo: Path, base: str, branch: str) -> subprocess.CompletedProcess[str]:
    return git(repo, "cherry", base, branch)


def is_merged(cherry_lines: list[str] | None) -> bool:
    if cherry_lines is None:
        return False
    return not any(line.startswith("+") for line in cherry_lines)


def is_ancestor(repo: Path, sha: str, base: str) -> bool:
    exists = git(repo, "cat-file", "-e", f"{sha}^{{commit}}")
    if exists.returncode != 0:
        return False
    return git(repo, "merge-base", "--is-ancestor", sha, base).returncode == 0


def branch_exists(repo: Path, branch: str) -> bool:
    return git(repo, "rev-parse", "--verify", "--quiet", f"refs/heads/{branch}").returncode == 0


def collect_git_state(repo: Path, base: str) -> tuple[list[dict], list[dict]]:
    worktrees, stale_branches, _errors = collect_git_state_with_errors(repo, base)
    return worktrees, stale_branches


def collect_git_state_with_errors(repo: Path, base: str) -> tuple[list[dict], list[dict], list[str]]:
    worktrees: list[dict] = []
    errors: list[str] = []
    result = git(repo, "worktree", "list", "--porcelain")
    if result.returncode != 0:
        return worktrees, [], [git_query_error("git worktree list", result)]
    blocks = [b for b in result.stdout.split("\n\n") if b.strip()]
    checked_out: set[str] = set()
    for index, block in enumerate(blocks):
        fields: dict[str, str] = {}
        for line in block.splitlines():
            if " " in line:
                key, value = line.split(" ", 1)
                fields[key] = value
            else:
                fields[line] = ""
        branch_ref = fields.get("branch", "")
        branch = branch_ref.removeprefix("refs/heads/") if branch_ref.startswith("refs/heads/") else ""
        if branch:
            checked_out.add(branch)
        if index == 0:
            continue
        path = fields.get("worktree", "")
        row = {
            "path": path,
            "branch": branch,
            "head": fields.get("HEAD", ""),
            "state": "",
            "merged": False,
            "patches": 0,
            "unapplied": 0,
        }
        if "prunable" in fields:
            row["state"] = "prunable"
        elif not path or not Path(path).is_dir():
            row["state"] = "missing"
        elif not branch:
            row["state"] = "detached"
        elif branch == base:
            row["state"] = "base"
        elif "locked" in fields:
            row["state"] = "locked"
        else:
            status = run(["git", "-C", path, "status", "--porcelain"])
            if status.returncode != 0:
                row["state"] = "status-failed"
                errors.append(git_query_error(f"git status --porcelain（{path}）", status))
            elif status.stdout.strip():
                row["state"] = "dirty"
            else:
                cherry = branch_cherry_result(repo, base, branch)
                if cherry.returncode != 0:
                    row["state"] = "cherry-failed"
                    errors.append(git_query_error(f"git cherry {base} {branch}（{path}）", cherry))
                else:
                    cherry_lines = [line for line in cherry.stdout.splitlines() if line.strip()]
                    row["patches"] = len(cherry_lines)
                    row["unapplied"] = sum(1 for line in cherry_lines if line.startswith("+"))
                    if row["unapplied"]:
                        row["state"] = "unmerged"
                    else:
                        row["state"] = "merged"
                        row["merged"] = True
        worktrees.append(row)

    stale_branches: list[dict] = []
    refs = git(repo, "for-each-ref", "--format=%(refname:short) %(objectname:short)", "refs/heads")
    if refs.returncode != 0:
        errors.append(git_query_error("git for-each-ref refs/heads", refs))
    else:
        for line in refs.stdout.splitlines():
            parts = line.split()
            if len(parts) < 2:
                continue
            branch, sha = parts[0], parts[1]
            if branch == base or branch in checked_out:
                continue
            cherry = branch_cherry_result(repo, base, branch)
            if cherry.returncode != 0:
                errors.append(git_query_error(f"git cherry {base} {branch}", cherry))
                continue
            cherry_lines = [line for line in cherry.stdout.splitlines() if line.strip()]
            if is_merged(cherry_lines):
                stale_branches.append(
                    {
                        "branch": branch,
                        "head": sha,
                        "merged": True,
                        "patches": len(cherry_lines or []),
                        "unapplied": sum(1 for line in (cherry_lines or []) if line.startswith("+")),
                    }
                )
    stale_branches.sort(key=lambda b: b["branch"])
    return worktrees, stale_branches, list(dict.fromkeys(errors))


def _git_log_messages(repo: Path, base: str, needle: str) -> list[tuple[str, str, str]]:
    result = git(
        repo,
        "log",
        base,
        "--format=%h%x09%s%x09%B%x1e",
        "--fixed-strings",
        f"--grep={needle}",
    )
    if result.returncode != 0:
        return []
    messages: list[tuple[str, str, str]] = []
    for record in result.stdout.split("\x1e"):
        record = record.lstrip("\n")
        if not record:
            continue
        parts = record.split("\t", 2)
        if len(parts) < 3:
            continue
        short, subject, body = parts
        messages.append((short, subject, body))
    return messages


def _git_log_message_match(repo: Path, base: str, needle: str, pattern: re.Pattern[str]) -> str | None:
    for short, subject, body in _git_log_messages(repo, base, needle):
        if pattern.search(body):
            return f"{short} {subject}"
    return None


def _pr_ref_regex(pr_number: str) -> re.Pattern[str]:
    number = re.escape(pr_number)
    return re.compile(rf"(?:#{number}(?![0-9])|(?<![A-Za-z0-9_])PR\s*#?\s*{number}(?![0-9]))", re.I)


def _pr_negative_message_regex(pr_number: str) -> re.Pattern[str]:
    number = re.escape(pr_number)
    ref = rf"(?:#{number}(?![0-9])|(?<![A-Za-z0-9_])PR\s*#?\s*{number}(?![0-9]))"
    negative = (
        r"(?:revert\w*|undo\w*|roll\s*back|rollback|refs?|references?|follow[-\s]?up|regress\w*|"
        r"introduced\s+by|回滚|还原|撤销|引用|跟进|回归|引入)"
    )
    return re.compile(rf"(?:{negative}[^\n]{{0,80}}{ref}|{ref}[^\n]{{0,80}}{negative})", re.I)


def _pr_strong_merge_regex(pr_number: str) -> re.Pattern[str]:
    number = re.escape(pr_number)
    return re.compile(
        rf"(?:(?<![A-Za-z0-9_])(?:merge|merged|close|closes|closed|complete|completes|completed|land|lands|landed)\s+(?:pull\s+request|pr)\s*#?\s*{number}(?![0-9])"
        rf"|(?:合并|合入|关闭|完成)\s*PR\s*#?\s*{number}(?![0-9])"
        rf"|(?<![A-Za-z0-9_])PR\s*#?\s*{number}\s*(?:已经|已|is|was|has\s+been)?\s*(?:合并|合入|关闭|完成|merged|closed|completed|landed))",
        re.I,
    )


def _pr_commit_evidence(repo: Path, base: str, pr_number: str) -> tuple[str, bool] | None:
    number = re.escape(pr_number)
    ref_re = _pr_ref_regex(pr_number)
    negative_re = _pr_negative_message_regex(pr_number)
    strong_re = _pr_strong_merge_regex(pr_number)
    suffix_re = re.compile(rf"\(\s*#{number}\s*\)", re.I)
    for short, subject, body in _git_log_messages(repo, base, f"#{pr_number}"):
        message = body or subject
        if not ref_re.search(message):
            continue
        if negative_re.search(message):
            continue
        strong = bool(strong_re.search(message))
        if not strong and not suffix_re.search(subject):
            continue
        return f"{short} {subject.strip()}", strong
    return None


def pr_merge_evidence(repo: Path, base: str, pr_number: str) -> str | None:
    match = _pr_commit_evidence(repo, base, pr_number)
    if match is None:
        return None
    line, _strong = match
    return f"PR #{pr_number} 已合入 {base}：{line}"


def card_merge_evidence(repo: Path, base: str, slug: str) -> str | None:
    branch = f"card/{slug}"
    if branch_exists(repo, branch):
        cherry_lines = branch_cherry(repo, base, branch)
        if is_merged(cherry_lines):
            return f"分支 {branch} 已合入 {base}（git cherry 无 +）"
        return None
    pattern = re.compile(rf"(?<![A-Za-z0-9._-]){re.escape(slug)}(?![A-Za-z0-9._-])")
    line = _git_log_message_match(repo, base, slug, pattern)
    if line:
        return f"{base} 含匹配 {slug} 的提交：{line}"
    return None


def best_closed_item_match(title: str, items: list[dict], threshold: float) -> tuple[float, dict] | None:
    tokens = tokenize_title(title)
    norm = normalize_title(title)
    best: tuple[float, dict] | None = None
    for item in items:
        if item.get("status") not in CLOSED_STATUSES:
            continue
        item_title = item.get("title") or ""
        score = 1.0 if norm and normalize_title(item_title) == norm else jaccard(tokens, tokenize_title(item_title))
        if best is None or score > best[0]:
            best = (score, item)
    if best is not None and best[0] >= threshold:
        return best
    return None


def open_item_merge_evidence(item: dict, repo: Path, base: str, merged_worktrees: list[dict]) -> list[str]:
    evidence: list[str] = []
    text = "\n".join(item.get("texts") or [])

    for match in CHERRY_RE.finditer(text):
        source, target = match.group(1), match.group(2)
        if is_ancestor(repo, target, base):
            evidence.append(f"cherry-pick {source} → {target}，{target} 已在 {base} 中")

    if MERGE_TEXT_RE.search(text) and not evidence:
        evidence.append(f"事件/描述记录已合入 {base}")

    slugs: set[str] = set()
    for link in item.get("links") or []:
        ref = str(link.get("ref") or "") if isinstance(link, dict) else ""
        for match in CARD_PATH_RE.finditer(ref):
            slugs.add(match.group(1))
    for match in CARD_PATH_RE.finditer(text):
        slugs.add(match.group(1))
    for slug in sorted(slugs):
        if branch_exists(repo, f"card/{slug}"):
            cherry_lines = branch_cherry(repo, base, f"card/{slug}")
            if is_merged(cherry_lines):
                evidence.append(f"卡分支 card/{slug} 已合入 {base}（git cherry 无 +）")
        for worktree in merged_worktrees:
            if worktree.get("branch") == f"card/{slug}":
                evidence.append(f"worktree {worktree['path']} 的分支 card/{slug} 已合入 {base}")
    return evidence


def is_cleanup_title(title: str) -> bool:
    return bool(CLEANUP_ACTION_RE.search(title) and CLEANUP_OBJECT_RE.search(title))


def _pr_resolution_action(text: str, pr_number: str) -> bool:
    number = re.escape(pr_number)
    pr_ref = rf"(?<![A-Za-z0-9_])PR\s*#?\s*{number}(?![0-9])"
    forward = re.compile(
        rf"(?:合并|合入|关闭|完成|解决|merge|merged|close|closes|closed|complete|completes|completed|landed)"
        rf"[^。；;\n]{{0,12}}{pr_ref}",
        re.I,
    )
    reverse = re.compile(
        rf"{pr_ref}[^。；;\n]{{0,12}}(?:已经|已|is|was|has\s+been)?\s*"
        rf"(?:合并|合入|关闭|完成|解决|merged|closed|completed|landed)",
        re.I,
    )
    negative = re.compile(
        r"(?:回滚|撤销|尚未|不要|暂不|未\s*(?:合并|合入|关闭|完成)|引用|跟进|回归|引入|待修复|待处理)"
        r"|(?<![A-Za-z])(?:revert\w*|undo\w*|rollback|roll\s+back|refs?|follow[-\s]?up|regress\w*)(?![A-Za-z])",
        re.I,
    )
    for clause in re.split(r"[。；;\n]+", text):
        if not re.search(pr_ref, clause, re.I):
            continue
        if negative.search(clause):
            continue
        if forward.search(clause) or reverse.search(clause):
            return True
    return False


def _sha_resolution_action(text: str, sha: str, base: str) -> bool:
    token = re.escape(sha)
    base_name = re.escape(base)
    sha_ref = rf"(?<![0-9a-z-]){token}(?![0-9a-z-])"
    negative = re.compile(
        r"(?:回滚|还原|撤销|引用|跟进|回归|引入|待修复|待处理|未完成|未合入|未合并)"
        r"|(?<![A-Za-z])(?:revert\w*|undo\w*|rollback|roll\s+back|refs?|follow[-\s]?up|regress\w*)(?![A-Za-z])",
        re.I,
    )
    positive = re.compile(
        rf"(?:已由|由|通过|借助)\s*(?:commit\s*)?{sha_ref}\s*(?:完成|实现|修复|处理|合入|合并|落地|解决)"
        rf"|(?:commit\s*)?{sha_ref}\s*(?:已经|已)?\s*(?:合入|合并|完成|落地|包含|实现|修复|解决)"
        rf"|(?:已包含|包含|含|includes?|incorporated|applied|completed|done|fixed|resolved|implemented|merged)\s+(?:commit\s*)?{sha_ref}"
        rf"|(?:commit\s*)?{sha_ref}\s*(?:已经|已)?\s*(?:在\s*(?:{base_name}|base)(?![A-Za-z0-9_-])|is\s+(?:in\s+(?:{base_name}|base)|merged|included|applied|completed|landed)|has\s+been\s+(?:merged|included|applied|completed))",
        re.I,
    )
    for clause in re.split(r"[。；;\n]+", text):
        if not re.search(sha_ref, clause, re.I):
            continue
        if negative.search(clause):
            continue
        if positive.search(clause):
            return True
    return False


def suggestion_evidence(
    suggestion: dict,
    items: list[dict],
    repo: Path,
    base: str,
    merged_worktrees: list[dict],
    stale_branches: list[dict],
    match_threshold: float,
) -> tuple[list[str], list[str]]:
    stale_evidence, active_evidence, _unknown_evidence = suggestion_evidence_detailed(
        suggestion,
        items,
        repo,
        base,
        merged_worktrees,
        stale_branches,
        match_threshold,
    )
    return stale_evidence, active_evidence


def suggestion_evidence_detailed(
    suggestion: dict,
    items: list[dict],
    repo: Path,
    base: str,
    merged_worktrees: list[dict],
    stale_branches: list[dict],
    match_threshold: float,
    git_state_errors: list[str] | None = None,
) -> tuple[list[str], list[str], list[str]]:
    stale_evidence: list[str] = []
    active_evidence: list[str] = []
    unknown_evidence: list[str] = []
    git_errors = [error for error in (git_state_errors or []) if error]
    fields = {key: str(suggestion.get(key) or "") for key in ("title", "why", "ask")}
    title = fields["title"]
    text = "\n".join(value for value in fields.values() if value)
    items_by_number = {item["number"]: item for item in items if item.get("number") is not None}

    if is_cleanup_title(title):
        if merged_worktrees or stale_branches:
            active_evidence.append(
                f"当前仍有 {len(merged_worktrees)} 个已合入 worktree、{len(stale_branches)} 个已合入本地分支待清理"
            )
            if git_errors:
                unknown_evidence.append(
                    "git 状态采集不完整，清理结果可能不完整：" + "；".join(git_errors)
                )
            return stale_evidence, active_evidence, unknown_evidence
        if git_errors:
            unknown_evidence.append(
                "git 状态采集不完整，无法确认已无残留：" + "；".join(git_errors)
            )
            return stale_evidence, active_evidence, unknown_evidence
        return ["当前已无已合入的残留 worktree 或本地分支"], [], []

    match = best_closed_item_match(title, items, match_threshold)
    if match is not None:
        score, item = match
        stale_evidence.append(
            f"对应已关闭 item #{item.get('number')}（{item.get('status')}，{fmt_ms(item.get('updated_at'))}）：{item.get('title') or ''}（标题相似度 {score:.2f}）"
        )

    for match in re.finditer(r"\bitem\s*#?\s*(\d+)\b", text, re.I):
        number = int(match.group(1))
        item = items_by_number.get(number)
        if item is None or item.get("status") not in CLOSED_STATUSES:
            continue
        line = (
            f"显式引用 item #{number} 已关闭（{item.get('status')}，{fmt_ms(item.get('updated_at'))}）："
            f"{item.get('title') or ''}"
        )
        if line not in stale_evidence:
            stale_evidence.append(line)

    for match in re.finditer(r"(?<![A-Za-z0-9_])PR\s*#?\s*(\d+)(?![0-9])", text, re.I):
        pr_number = match.group(1)
        commit_evidence = _pr_commit_evidence(repo, base, pr_number)
        if commit_evidence is None:
            continue
        line, strong_merge = commit_evidence
        if not strong_merge and not _pr_resolution_action(text, pr_number):
            continue
        pr_evidence = f"PR #{pr_number} 已合入 {base}：{line}"
        if pr_evidence not in stale_evidence:
            stale_evidence.append(pr_evidence)

    for match in CARD_PATH_RE.finditer(text):
        card_evidence = card_merge_evidence(repo, base, match.group(1))
        if card_evidence and card_evidence not in stale_evidence:
            stale_evidence.append(card_evidence)
    for slug_match in re.finditer(r"\b([a-z][a-z0-9]+(?:-[a-z0-9]+){2,})\b", text):
        slug = slug_match.group(1)
        if branch_exists(repo, f"card/{slug}"):
            card_evidence = card_merge_evidence(repo, base, slug)
            if card_evidence and card_evidence not in stale_evidence:
                stale_evidence.append(card_evidence)

    seen_shas: set[str] = set()
    for match in SHA_RE.finditer(text):
        sha = match.group().lower()
        if sha in seen_shas:
            continue
        seen_shas.add(sha)
        if not _sha_resolution_action(text, sha, base):
            continue
        if is_ancestor(repo, sha, base):
            line = f"commit {sha} 已在 {base} 中（git merge-base --is-ancestor）"
            if line not in stale_evidence:
                stale_evidence.append(line)

    return stale_evidence, active_evidence, unknown_evidence


def fail(message: str) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(2)


def build_report(args: argparse.Namespace) -> dict:
    repo = args.repo.resolve()
    state_dir = (args.state_dir or repo / ".claude" / "state").resolve()
    items_db = args.items_db.resolve()
    look_around = args.look_around.resolve()
    bots_dir = args.bots_dir.resolve()

    if not (0 <= args.threshold <= 1):
        fail(f"threshold must be between 0 and 1: {args.threshold}")
    if not (0 <= args.item_match_threshold <= 1):
        fail(f"item-match-threshold must be between 0 and 1: {args.item_match_threshold}")
    if git(repo, "rev-parse", "--is-inside-work-tree").returncode != 0:
        fail(f"not a git repository: {repo}")
    if git(repo, "rev-parse", "--verify", "--quiet", f"{args.base}^{{commit}}").returncode != 0:
        fail(f"base ref not found: {args.base}")
    if not items_db.is_file():
        fail(f"items db not found: {items_db}")
    if not look_around.is_file():
        fail(f"look-around file not found: {look_around}")

    warnings: list[str] = []
    if not (state_dir / "backlog.md").is_file():
        warnings.append(f"backlog not found: {state_dir / 'backlog.md'}")
    if not (state_dir / "cards").is_dir():
        warnings.append(f"cards dir not found: {state_dir / 'cards'}")

    bot_names = load_bot_names(bots_dir)
    try:
        suggestions = load_suggestions(look_around, bot_names)
    except (OSError, ValueError) as exc:
        fail(f"invalid look-around file: {exc}")
    try:
        items = load_items(items_db, bot_names)
    except sqlite3.Error as exc:
        fail(f"items db error: {exc}")
    cards = load_cards(state_dir / "cards")
    card_slugs = [card["slug"] for card in cards]
    backlog_rows = parse_backlog(state_dir / "backlog.md")
    worktrees, stale_branches, git_state_errors = collect_git_state_with_errors(repo, args.base)
    if git_state_errors:
        warnings.append(
            "git 状态采集不完整，cleanup 类建议不会判定为已无残留：" + "；".join(git_state_errors)
        )
    merged_worktrees = [w for w in worktrees if w["merged"]]

    suggestion_clusters = cluster_entries(suggestions, args.threshold, card_slugs)
    duplicate_item_clusters = cluster_entries(
        [
            {
                "id": item.get("uid"),
                "number": item.get("number"),
                "bot": item["owner"],
                "title": item.get("title") or "",
                "status": item.get("status") or "",
                "created_at": fmt_ms(item.get("created_at")),
            }
            for item in items
        ],
        args.threshold,
        include_refs=False,
    )

    open_suggestions = []
    started_closed_matches = []
    for suggestion in suggestions:
        if suggestion["status"] == "open":
            entry = dict(suggestion)
            stale_evidence, active_evidence, unknown_evidence = suggestion_evidence_detailed(
                suggestion,
                items,
                repo,
                args.base,
                merged_worktrees,
                stale_branches,
                args.item_match_threshold,
                git_state_errors=git_state_errors,
            )
            entry["stale_evidence"] = stale_evidence
            entry["active_evidence"] = active_evidence
            entry["unknown_evidence"] = unknown_evidence
            open_suggestions.append(entry)
        elif suggestion["status"] == "started":
            match = best_closed_item_match(suggestion["title"], items, args.item_match_threshold)
            if match is not None:
                score, item = match
                started_closed_matches.append(
                    {
                        "id": suggestion["id"],
                        "bot_id": suggestion["bot_id"],
                        "bot": suggestion["bot"],
                        "title": suggestion["title"],
                        "created_at": suggestion["created_at"],
                        "score": round(score, 2),
                        "item_number": item.get("number"),
                        "item_title": item.get("title") or "",
                        "item_status": item.get("status") or "",
                    }
                )

    open_items = []
    for item in items:
        if item.get("status") not in OPEN_ITEM_STATUSES:
            continue
        evidence = open_item_merge_evidence(item, repo, args.base, merged_worktrees)
        open_items.append(
            {
                "number": item.get("number"),
                "bot": item["owner"],
                "status": item.get("status") or "",
                "title": item.get("title") or "",
                "created_at": fmt_ms(item.get("created_at")),
                "updated_at": fmt_ms(item.get("updated_at")),
                "evidence": evidence,
            }
        )
    stale_open_items = [item for item in open_items if item["evidence"]]

    backlog_completed = []
    for row in backlog_rows:
        status = row["_status"]
        if not status or "未完成" in status:
            continue
        if BACKLOG_DONE_RE.search(status):
            backlog_completed.append(
                {
                    "number": row["_number"],
                    "task": row["_task"],
                    "status": status,
                    "date": row["_date"],
                    "note": row["_note"],
                }
            )

    counts = {
        "suggestions": len(suggestions),
        "suggestion_clusters": len(suggestion_clusters),
        "duplicate_suggestions_in_clusters": sum(c["size"] for c in suggestion_clusters),
        "open_suggestions": len(open_suggestions),
        "open_suggestions_with_stale_evidence": sum(1 for s in open_suggestions if s["stale_evidence"]),
        "open_suggestions_with_active_evidence": sum(1 for s in open_suggestions if s["active_evidence"]),
        "open_suggestions_with_unknown_evidence": sum(1 for s in open_suggestions if s["unknown_evidence"]),
        "started_suggestions_matching_closed_items": len(started_closed_matches),
        "items": len(items),
        "open_items": len(open_items),
        "stale_open_items": len(stale_open_items),
        "duplicate_item_clusters": len(duplicate_item_clusters),
        "worktrees": len(worktrees),
        "merged_worktrees": len(merged_worktrees),
        "stale_branches": len(stale_branches),
        "backlog_rows": len(backlog_rows),
        "backlog_completed_rows": len(backlog_completed),
        "cards": len(cards),
        "git_state_errors": len(git_state_errors),
    }

    return {
        "generated_at": dt.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %z"),
        "repo": str(repo),
        "base": args.base,
        "threshold": args.threshold,
        "item_match_threshold": args.item_match_threshold,
        "sources": {
            "items_db": str(items_db),
            "look_around": str(look_around),
            "state_dir": str(state_dir),
            "bots_dir": str(bots_dir),
        },
        "git_state": {
            "complete": not git_state_errors,
            "errors": git_state_errors,
        },
        "warnings": warnings,
        "counts": counts,
        "suggestion_clusters": suggestion_clusters,
        "open_suggestions": open_suggestions,
        "started_closed_matches": started_closed_matches,
        "open_items": open_items,
        "stale_open_items": stale_open_items,
        "duplicate_item_clusters": duplicate_item_clusters,
        "merged_worktrees": merged_worktrees,
        "stale_branches": stale_branches,
        "backlog_completed": backlog_completed,
    }


def md_cell(value: object) -> str:
    return str(value).replace("|", "\\|").replace("\n", " ")


def format_reason(reason: str) -> str:
    if reason == "same-title":
        return "标题相同"
    if reason == "near-title":
        return "标题近似"
    if reason.startswith("ref:pr:"):
        return f"共享引用 PR #{reason.removeprefix('ref:pr:')}"
    if reason.startswith("ref:issue:"):
        return f"共享引用 issue #{reason.removeprefix('ref:issue:')}"
    if reason.startswith("ref:item:"):
        return f"共享引用 item #{reason.removeprefix('ref:item:')}"
    if reason.startswith("ref:sha:"):
        return f"共享引用 commit {reason.removeprefix('ref:sha:')}"
    if reason.startswith("ref:card:"):
        return f"共享引用卡 {reason.removeprefix('ref:card:')}"
    return reason.removeprefix("ref:")


def render_markdown(report: dict) -> str:
    counts = report["counts"]
    lines: list[str] = []
    lines.append("# 任务对账报告")
    lines.append("")
    lines.append(f"- 生成时间：{report['generated_at']}")
    lines.append(f"- 仓库：`{report['repo']}`")
    lines.append(f"- base：`{report['base']}`")
    lines.append(f"- Orca items：`{report['sources']['items_db']}`")
    lines.append(f"- look-around：`{report['sources']['look_around']}`")
    lines.append(f"- 工作区状态：`{report['sources']['state_dir']}`")
    lines.append("- 模式：只读（不修改任何状态）")
    lines.append("")
    if report["warnings"]:
        lines.append("## 警告")
        lines.append("")
        for warning in report["warnings"]:
            lines.append(f"- {warning}")
        lines.append("")

    lines.append("## 汇总")
    lines.append("")
    lines.append("| 项 | 数量 |")
    lines.append("|---|---|")
    for label, key in (
        ("look-around 建议总数", "suggestions"),
        ("重复建议簇（≥2 条）", "suggestion_clusters"),
        ("重复建议簇覆盖的建议条数", "duplicate_suggestions_in_clusters"),
        ("open 建议", "open_suggestions"),
        ("open 建议中带过期证据（stale_evidence）", "open_suggestions_with_stale_evidence"),
        ("open 建议中带仍有效证据（active_evidence）", "open_suggestions_with_active_evidence"),
        ("open 建议中带未知/错误证据（unknown_evidence）", "open_suggestions_with_unknown_evidence"),
        ("与已关闭 item 重叠的 started 建议", "started_suggestions_matching_closed_items"),
        ("Orca items 总数", "items"),
        ("open items", "open_items"),
        ("open 但已合入的 items", "stale_open_items"),
        ("重复 items 簇", "duplicate_item_clusters"),
        ("worktree 总数（不含主仓）", "worktrees"),
        ("已合入但残留的 worktree", "merged_worktrees"),
        ("已合入但未删的本地分支", "stale_branches"),
        ("backlog 队列行数", "backlog_rows"),
        ("backlog 中已完成但仍在队列的行", "backlog_completed_rows"),
        ("cards 文件数", "cards"),
        ("git 状态采集错误", "git_state_errors"),
    ):
        lines.append(f"| {label} | {counts[key]} |")
    lines.append("")

    lines.append(f"## 1. 重复建议簇（{len(report['suggestion_clusters'])} 簇）")
    lines.append("")
    lines.append(
        f"判定：规范化标题相同、token Jaccard ≥ {report['threshold']}、或共享 PR/issue/item/SHA/卡 slug 引用键。"
    )
    lines.append("")
    if not report["suggestion_clusters"]:
        lines.append("无。")
        lines.append("")
    for index, cluster in enumerate(report["suggestion_clusters"], 1):
        status_text = "、".join(f"{k}×{v}" for k, v in cluster["statuses"].items())
        reason_text = "、".join(format_reason(r) for r in cluster["reasons"]) or "标题近似"
        lines.append(f"### 簇 {index}（{cluster['size']} 条 · {len(cluster['bots'])} 个 bot · {status_text}）")
        lines.append("")
        lines.append(f"依据：{reason_text}；bot：{'、'.join(cluster['bots'])}")
        lines.append("")
        lines.append("| id | bot_id | bot | 状态 | 日期 | 建议 |")
        lines.append("|---|---|---|---|---|---|")
        for entry in cluster["entries"]:
            lines.append(
                f"| {md_cell(entry.get('id', ''))} | {md_cell(entry.get('bot_id', ''))} | {md_cell(entry['bot'])} | {md_cell(entry['status'])} | {md_cell(entry.get('created_at', ''))} | {md_cell(entry['title'])} |"
            )
        lines.append("")

    lines.append(f"## 2. open 建议与证据（{len(report['open_suggestions'])} 条）")
    lines.append("")
    if not report["open_suggestions"]:
        lines.append("无。")
    else:
        lines.append(
            "| id | bot_id | bot | 日期 | 建议 | 过期证据（stale_evidence） | 仍有效证据（active_evidence） | 未知/错误证据（unknown_evidence） |"
        )
        lines.append("|---|---|---|---|---|---|---|---|")
        for entry in report["open_suggestions"]:
            stale_evidence = "；".join(entry["stale_evidence"]) if entry["stale_evidence"] else "—"
            active_evidence = "；".join(entry["active_evidence"]) if entry["active_evidence"] else "—"
            unknown_evidence = "；".join(entry["unknown_evidence"]) if entry["unknown_evidence"] else "—"
            lines.append(
                f"| {md_cell(entry['id'])} | {md_cell(entry['bot_id'])} | {md_cell(entry['bot'])} | {md_cell(entry.get('created_at', ''))} | {md_cell(entry['title'])} | {md_cell(stale_evidence)} | {md_cell(active_evidence)} | {md_cell(unknown_evidence)} |"
            )
    lines.append("")

    lines.append(f"## 3. started 建议与已关闭 item 重叠（{len(report['started_closed_matches'])} 条）")
    lines.append("")
    if not report["started_closed_matches"]:
        lines.append("无。")
    else:
        lines.append("| id | bot_id | bot | 建议 | 对应 item | 状态 | 相似度 |")
        lines.append("|---|---|---|---|---|---|---|")
        for entry in report["started_closed_matches"]:
            lines.append(
                f"| {md_cell(entry['id'])} | {md_cell(entry['bot_id'])} | {md_cell(entry['bot'])} | {md_cell(entry['title'])} | #{entry['item_number']} {md_cell(entry['item_title'])} | {md_cell(entry['item_status'])} | {entry['score']:.2f} |"
            )
    lines.append("")

    lines.append(f"## 4. Orca items：open 项与滞后检测（{len(report['open_items'])} 条，滞后 {len(report['stale_open_items'])} 条）")
    lines.append("")
    if not report["open_items"]:
        lines.append("无。")
    else:
        lines.append("| # | bot | 状态 | 日期 | 标题 | 已合入证据 |")
        lines.append("|---|---|---|---|---|---|")
        for entry in report["open_items"]:
            evidence = "；".join(entry["evidence"]) if entry["evidence"] else "—"
            lines.append(
                f"| {entry['number']} | {md_cell(entry['bot'])} | {md_cell(entry['status'])} | {md_cell(entry.get('created_at', ''))} | {md_cell(entry['title'])} | {md_cell(evidence)} |"
            )
    lines.append("")

    lines.append(f"### 4b. 重复 items 簇（{len(report['duplicate_item_clusters'])} 簇）")
    lines.append("")
    if not report["duplicate_item_clusters"]:
        lines.append("无。")
        lines.append("")
    for index, cluster in enumerate(report["duplicate_item_clusters"], 1):
        lines.append(f"#### items 簇 {index}（{cluster['size']} 条）")
        lines.append("")
        lines.append("| # | bot | 状态 | 标题 |")
        lines.append("|---|---|---|---|")
        for entry in cluster["entries"]:
            lines.append(
                f"| {entry.get('number', '')} | {md_cell(entry['bot'])} | {md_cell(entry['status'])} | {md_cell(entry['title'])} |"
            )
        lines.append("")

    lines.append(f"## 5. 已合入但残留的 worktree（{len(report['merged_worktrees'])} 个）")
    lines.append("")
    if not report["merged_worktrees"]:
        lines.append("无。")
    else:
        lines.append("| worktree | 分支 | HEAD | git cherry |")
        lines.append("|---|---|---|---|")
        for entry in report["merged_worktrees"]:
            lines.append(
                f"| `{md_cell(entry['path'])}` | `{md_cell(entry['branch'])}` | `{entry['head'][:10]}` | 无 `+`（{entry['patches']} 个 patch 均已合入） |"
            )
    lines.append("")

    lines.append(f"## 6. 已合入但未删的本地分支（{len(report['stale_branches'])} 个）")
    lines.append("")
    if not report["stale_branches"]:
        lines.append("无。")
    else:
        lines.append("| 分支 | HEAD | git cherry |")
        lines.append("|---|---|---|")
        for entry in report["stale_branches"]:
            lines.append(
                f"| `{md_cell(entry['branch'])}` | `{entry['head']}` | 无 `+`（{entry['patches']} 个 patch 均已合入） |"
            )
    lines.append("")

    lines.append(f"## 7. backlog 中已完成但仍在队列的行（{len(report['backlog_completed'])} 行）")
    lines.append("")
    if not report["backlog_completed"]:
        lines.append("无。")
    else:
        lines.append("| # | 提出日期 | 状态 | 任务 |")
        lines.append("|---|---|---|---|")
        for entry in report["backlog_completed"]:
            lines.append(
                f"| {md_cell(entry['number'])} | {md_cell(entry['date'])} | {md_cell(entry['status'])} | {md_cell(entry['task'])} |"
            )
    lines.append("")
    return "\n".join(lines)


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT)
    parser.add_argument("--state-dir", type=Path, default=None)
    parser.add_argument("--items-db", type=Path, default=DEFAULT_ITEMS_DB)
    parser.add_argument("--look-around", type=Path, default=DEFAULT_LOOK_AROUND)
    parser.add_argument("--bots-dir", type=Path, default=DEFAULT_BOTS_DIR)
    parser.add_argument("--base", default="main")
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--item-match-threshold", type=float, default=0.45)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", type=Path, default=None, help="write report under state dir (default: stdout)")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    report = build_report(args)
    output = json.dumps(report, ensure_ascii=False, indent=2) if args.json else render_markdown(report)
    if args.out:
        out_path = args.out.expanduser().resolve()
        state_root = Path(report["sources"]["state_dir"]).resolve()
        if state_root not in out_path.parents:
            fail(f"--out must be inside state dir: {state_root} (got {args.out})")
        try:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text(output + "\n", encoding="utf-8")
        except OSError as exc:
            fail(f"cannot write output {out_path}: {exc}")
        print(f"wrote {out_path}")
    else:
        print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
