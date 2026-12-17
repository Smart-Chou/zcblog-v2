#!/usr/bin/env python3
"""Build the Orca Run + Task DAG from .claude/roles/team.json + .claude/roles/specs/*.md.

Usage: .claude/roles/bin/setup.sh --goal "<目标描述>" [--team team.json]

Creates a lightweight orchestration Run, then one Task per role in topological
order (respecting `deps`), writing each role's spec (with {{GOAL}} filled in)
into .claude/state/team-run/specs/ and the resulting ids into .claude/state/team-run/.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ORCA = os.environ.get("ORCA_CLI_COMMAND", "orca-ide")
ENV = os.environ.get("ORCA_ENV", "local")
ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT.parent / "state" / "team-run"


def die(msg):
    print(f"!! {msg}", file=sys.stderr)
    sys.exit(1)


def run_orca(*args):
    print("==>", " ".join(args))
    r = subprocess.run([ORCA, *args], capture_output=True, text=True)
    out = (r.stdout or "").strip()
    if not out:
        out = (r.stderr or "").strip()
    print(out)
    return out


def extract_id(out):
    """Best-effort id extraction from an `orca ... --json` response."""
    try:
        data = json.loads(out)
    except Exception:
        return None
    res = data.get("result")
    if not isinstance(res, dict):
        return None
    for key in ("runId", "taskId"):
        if res.get(key):
            return str(res[key])
    for key in ("run", "task"):
        obj = res.get(key)
        if isinstance(obj, dict) and obj.get("id"):
            return str(obj["id"])
    for key in ("runs", "tasks"):
        lst = res.get(key)
        if isinstance(lst, list) and lst and isinstance(lst[0], dict) and lst[0].get("id"):
            return str(lst[0]["id"])
    if res.get("id"):
        return str(res["id"])
    return None


def render(template: Path, goal: str) -> str:
    return template.read_text(encoding="utf-8").replace("{{GOAL}}", goal)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--goal", required=True)
    ap.add_argument("--team", default="team.json")
    args = ap.parse_args()

    team_path = ROOT / args.team
    if not team_path.exists():
        die(f"找不到 {team_path}")
    roles = json.loads(team_path.read_text(encoding="utf-8"))["roles"]

    state = STATE
    (state / "tasks").mkdir(parents=True, exist_ok=True)
    (state / "specs").mkdir(parents=True, exist_ok=True)
    (state / "goal").write_text(args.goal, encoding="utf-8")

    # 1. create the Run
    out = run_orca("orchestration", "run-create", "--objective", args.goal,
                   "--environment", ENV, "--json")
    run_id = extract_id(out)
    if not run_id:
        die("无法从 run-create 输出解析 run id；原始输出见上，请手动取 id 后按 playbook 继续")
    (state / "run_id").write_text(run_id, encoding="utf-8")
    print(f"run_id = {run_id}\n")

    # 2. create Tasks in topological order
    done = {}
    while len(done) < len(roles):
        progressed = False
        for name, role in roles.items():
            if name in done:
                continue
            deps = role.get("deps", [])
            if not all(d in done for d in deps):
                continue
            spec_src = ROOT / role["spec"]
            if not spec_src.exists():
                die(f"角色 {name} 的 spec 不存在: {spec_src}")
            rendered = state / "specs" / f"{name}.md"
            rendered.write_text(render(spec_src, args.goal), encoding="utf-8")
            out = run_orca("orchestration", "task-create",
                           "--spec-file", str(rendered),
                           "--task-title", role.get("title", name),
                           "--deps", json.dumps([done[d] for d in deps]),
                           "--environment", ENV, "--json")
            tid = extract_id(out)
            if not tid:
                die(f"角色 {name} 的 task id 解析失败；原始输出见上")
            done[name] = tid
            (state / "tasks" / name).write_text(tid, encoding="utf-8")
            print(f"task {name} = {tid}")
            progressed = True
        if not progressed:
            die("team.json 的 deps 存在环或指向不存在的角色")

    print("\n完成。各角色 task id 见 .claude/state/team-run/tasks/。")
    print("下一步：按 playbook 对 ready 的 task 依次 .claude/roles/bin/start.sh <角色>。")


if __name__ == "__main__":
    main()
