# t_709359e4 · CI 接线证据（本地 + GitHub Actions）

## 改动（3 文件，只碰 workflows + package.json）

| 文件 | 改动 |
| --- | --- |
| `.github/workflows/ci.yml` | 新增 `contract` job（8 steps）：check-tokens / verify-surface-tokens / verify-entities，均无 build 依赖；entities 步骤 `set -o pipefail` + `--json` 落 step summary；失败时上传 `entities-gate-report` |
| `.github/workflows/deploy.yml` | Build **之前**同样三步（手动发版也过门禁） |
| `package.json` | `gates:tokens` / `gates:docs` / `gates:entities` / `gates:all`（gates:all 直接链 node，不嵌套 pnpm） |

## 本地

- `pnpm gates:tokens` → exit 0（10/10 PASS）
- `pnpm gates:surfaces` → exit 0（new_hits=0，基线 47/84）
- `pnpm gates:entities` → exit 0（4/4 PASS · 0 WARN）
- `pnpm gates:all` → exit 0（7 道源码级门禁全通过）
- `verify-entities.mjs --json` 最后一行 = `SUMMARY {...}`；`grep -c '^SUMMARY '` = 1
- 负向：`projects.ts` 第 19 行 `title.en` 置空 → `verify-entities` exit 1 / `pnpm gates:entities` exit 1 / `pnpm gates:all` exit 1；
  跑 ci.yml 里那段 step 脚本（`bash -eo pipefail`）→ exit 1，日志 3/4 PASS · 1 FAIL · dropped=1
- 还原后 sha256 与改前一致（`d05e948404a9…`），`git diff -- src/data/entities/projects.ts` = 空
- prettier `--check` 三个改动文件均通过

## GitHub Actions

- push main `be187a0` → run 41820351192：`contract` job **success**（三个 gate 步骤全 success）
- 负向分支 `ci-negtest`（= be187a0 + 一行 title.en 置空，仅此一文件差异）→ `gh workflow run ci.yml --ref ci-negtest` → run 41820515095：
  - Token contract gates → success
  - Surface token ratchet → success
  - **Entity contract gates (E1–E8) → failure**
  - Upload entity gate report on failure → success（artifact 已传）
- **预存红**：`test` job 在 `Lint` 步骤失败（`prettier --check .` 报 34 个文件），本地同样复现；
  该红在 83d6e86 / 16fafe2 / 14859cb / e0d6231 上已存在，与本次改动无关，且使 test job 里 Lint 之后的步骤全部 skipped。
  → 已开卡给 blog-fe（格式债），本卡边界不允许改 src/** / e2e/**。

## 结论

三道门禁在 CI 里真实跑起来、且能因坏数据变红；`contract` job 独立于 `test`，不被 prettier 漂移遮蔽。
