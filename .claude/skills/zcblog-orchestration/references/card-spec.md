# 卡片规格模板

> 由 planner 写好后落到 `.claude/state/cards/<slug>.md`（唯一作者与路径，D-0261），填完再派活。
> 一张卡只服务一个可独立验收的目标；写不完整就不要派。

```markdown
# Card: <slug>

- 类型：UI / 组件 / 内容 / 门禁 / 发布
- 提出日期：YYYY-MM-DD
- 目标（一句话）：
- 为什么现在做：
- 依据：D-xxxx / DESIGN §x / rules/x.md

## 范围

只允许改：

- `path/a`
- `path/b`

绝对不碰：

- `tokens.json` / `tokens.css`
- 视觉基线 `e2e/**-snapshots/**`
- `site.manifest.json`
- 其它卡正在改的文件：<列出>

## 硬约束

- 颜色只用语义 token；`--palette-*` 只能出现在 `tokens.css`。
- 尺寸只用 `--space-*` / `--text-*` / `--radius-*` / `--shadow-*`；允许 `0` / `1px` / `2px` / 百分比 / `auto`。
- atom / molecule 保持 0 JS；不新增 `client:*`。
- 用户可见文案走 `src/data/i18n/*.json`，不在组件里硬编码中文。
- 不新增依赖；不写 `!important`（除非符合 `rules/css-important.md`）。
- 单卡 ≤4 个源文件、净新增 ≤300 行。

## 验收命令（原样执行）

> 工作目录为仓库根。每条都要记录 exit code 与关键输出（≤20 行）。

```bash
pnpm build
pnpm gates:all
pnpm lint
pnpm type-check
pnpm exec playwright test e2e/<spec>.spec.ts
```

（按卡片类型增删；完整门禁矩阵与适用条件见 `.claude/roles/gates.md`。内容卡把 `check-content-contract.py` 放在 `normalize:content` 之前。）

## 完成定义

- [ ] 行为符合目标，未扩范围。
- [ ] 上述命令全部 exit 0；没有 `|| true`、没有跳过。
- [ ] 新增/修改的组件符合 `rules/component-api.md`。
- [ ] 需要的话补了 e2e / unit 用例，且用例能失败（不是空跑）。
- [ ] 没有改视觉基线；若外观变化，报告哪几张基线会变、为什么是 intentional。

## 交付格式

- 分支：`card/<slug>`；一个 commit（或按卡片说明的 commit 数）。
- 返回：`git rev-parse HEAD`、`git diff --stat main...HEAD`。
- 按 `references/handoff.md` 回 handoff。
- 只 commit，不 push；不切 main；不 force。

## worktree bootstrap（Claude builder 用）

```bash
MAIN=$(dirname "$(git rev-parse --git-common-dir)")
[ -e node_modules ] || ln -s "$MAIN/node_modules" node_modules
if [ -d "$MAIN/src/content/article" ] && [ ! -d src/content/article ]; then
  mkdir -p src/content/article
  cp -a "$MAIN/src/content/article/." src/content/article/
fi
```

`src/content/article/` 是构建缓存，只读复制，不改内容仓真源。

## 未决问题

- （没有就写「无」；有就停下来先问，不要猜。）
```
