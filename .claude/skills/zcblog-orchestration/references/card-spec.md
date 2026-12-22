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

## 红检（新增/修改用例时必做）

适用范围：本卡新增或修改了 e2e / unit 用例时必做；纯文档卡或未新增或修改 e2e / unit 用例的卡写「不适用：未新增或修改 e2e / unit 用例」。

1. 先确认新用例在当前实现上通过。
2. 把本卡的实现改动临时还原到旧代码（只还原实现文件，保留测试改动；可用下面的命令，或备份到 `/tmp/<slug>-impl.bak` 后还原），确认旧实现已生效（新增的实现文件已不存在，或旧实现行可见），只跑目标新用例。必须在 commit 实现改动之前做：`git stash push` 只收已跟踪文件的未提交改动，实现已 commit 时命令 exit 0 但输出「没有要保存的本地修改」、什么都没有记住；此时先 `git reset --mixed <基准 commit>`（单 commit 卡即 `HEAD~1`；多 commit 用 `git reset --mixed origin/dev` 或本卡基准）把本卡提交拆回工作区，测试改动同样保留，再执行下面的 stash。新增的实现文件是未跟踪文件，必须带 `-u` 才会被 stash。
3. 必须看到**真实断言 FAIL**：exit ≠ 0，且输出含断言失败原文。
4. 最后恢复实现，确认 `git status --short` 只剩白名单改动；不要提交还原态。只还原实现，不还原测试。

```bash
# 1) 还原实现（把 <实现文件> 换成卡内实现文件；含新增的未跟踪实现文件，必须带 -u），保留测试
#    实现已 commit 时先拆回工作区再 stash：git reset --mixed <基准 commit>（单 commit 卡为 HEAD~1）
git stash push -u -- <实现文件...>
git status --short                                            # 确认：新增实现文件已消失；修改的实现文件不在改动列表
pnpm exec playwright test e2e/<spec>.spec.ts -g '<用例名>'   # 期望 exit 1 + 真实断言 FAIL 原文
git stash pop                                                 # 恢复实现
pnpm exec playwright test e2e/<spec>.spec.ts -g '<用例名>'    # 期望 exit 0
git status --short                                            # 只剩白名单改动
```

unit 用例把 playwright 命令换成对应 runner（如 `pnpm exec vitest run <file> -t '<用例名>'`）。不算红检通过：编译 / 类型错误、导入失败、用例被 skip、找不到用例（0 tests）、超时、环境 / 端口错误——这些要修到能跑出真实断言 FAIL。

证据字段（写进 handoff 的 `## 红检证据`）：命令（原样）、还原的实现文件、还原后旧实现已生效的确认（命令与输出）、exit code、首次 FAIL 原文（≤10 行，不截断关键断言行）、恢复后复跑通过的 exit code。

## 完成定义

- [ ] 行为符合目标，未扩范围。
- [ ] 上述命令全部 exit 0；没有 `|| true`、没有跳过。
- [ ] 新增/修改的组件符合 `rules/component-api.md`。
- [ ] 新增或修改了 e2e / unit 用例时给出红检证据：还原实现后目标用例真实断言 FAIL（编译错误 / 跳过 / 0 tests 不算），见 handoff 的「红检证据」；未新增或修改 e2e / unit 用例写「不适用：未新增或修改 e2e / unit 用例」。
- [ ] 没有改视觉基线；若外观变化，报告哪几张基线会变、为什么是 intentional。

## 交付格式

- 分支：`card/<slug>`；一个 commit（或按卡片说明的 commit 数）。
- 返回：`git rev-parse HEAD`、`git diff --stat main...HEAD`。
- 按 `references/handoff.md` 回 handoff；必含「红检证据」小节（命令、还原的实现文件、还原后旧实现已生效的确认、exit code、真实 FAIL 原文、恢复后复跑 exit code），未新增或修改 e2e / unit 用例写「不适用：未新增或修改 e2e / unit 用例」。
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
