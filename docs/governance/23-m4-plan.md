# M4 计划：npm 发布拆解（v1.0）

- 状态：M4-0 已完成（2026-11-06）；命名已定 **Dogeared / 折角**，包名 `@marxchou/dogeared-*`；**尚未批准发布**
- 日期：2026-11-06
- 前置：M3 已完成（D-0117），`v2.1.0` 已打 tag；生产切换另见 `22-production-switch-plan.md`
- 时间盒：2 周（章程 §M4，可后置；不满足出口则保持 GitHub template 分发）

## 1. 目标与非目标

### 目标

1. 把已有的三个 private workspace 包整理成可发布的公开包；
2. 先发 `@marxchou/dogeared-tokens` 与 `@marxchou/dogeared-og-image`，`ui` 按真实消费者决定；
3. 建立 Changesets + release workflow + 第三方干净安装测试；
4. 发布可回滚、可复现（provenance / lockstep 版本）。

### 非目标

- M4 不做 `apps/blog` 站点搬迁；
- 不把 12 个 atlas/原语全部搬进 `ui`；
- 不改 M3 的三部署矩阵与生产切换；
- 不为了发布改 CSS 架构、不引入 Tailwind、不引入 Svelte；
- 不在本阶段发布 `ui`（除非出现第二个真实消费者）。

## 2. 当前包事实（M3 出口）

| 包 | 名称 | 版本 | 现状 |
| --- | --- | --- | --- |
| tokens | `@marxchou/dogeared-tokens` | 2.1.0 | `private:true`；`tokens.json` 真源 → `tokens.css` 生成，零运行时依赖 |
| og-image | `@marxchou/dogeared-og-image` | 2.1.0 | `private:true`；`createOgImageRoute(options)`，依赖 astro/sharp/satori |
| ui | `@marxchou/dogeared-ui` | 2.1.0 | `private:true`；仅 Badge/Button，peer `astro` |

命名已定：主题 **Dogeared（折角）**，包名统一 `@marxchou/dogeared-*`（PO 2026-11-06 确认）。**发布前仍须确认 npm scope 归属与 2FA/publish 权限。**

## 3. 决策点（M4-0 需 PO 定）

| # | 决策 | 推荐 | 影响 |
| --- | --- | --- | --- |
| M4-A | npm scope | **已定：`@marxchou/dogeared-*`**（PO 2026-11-06 确认） | 包名一旦发布不可改；影响 import 路径 |
| M4-B | 首发包 | tokens + og-image；ui 延后 | ui 只有 2 个原语，消费者不足；先验证两个无 UI 依赖包 |
| M4-C | 版本策略 | 三包 lockstep 2.x；Changesets 独立版本作为后续 | M3 已 lockstep，先保持简单 |
| M4-D | provenance | `npm publish --provenance`（GitHub Actions OIDC） | 需要 public repo 或配置；失败则退回普通 publish 并记录 |
| M4-E | license/NOTICE | MIT + NOTICE（Shirone 借鉴声明） | 发布前法务检查，缺一不发 |
| M4-F | ui 发布门槛 | 第二个真实站点引用 Badge/Button 后再发 | 避免为发布而发布 |

## 4. 卡链（WIP=1，先拆 6 张）

> 粒度沿用 D-0112：每卡 ≤2 人日、≤10 个源文件、单子系统、单验收命令；60% commit，85% 交接。

| 卡 | 内容 | 产出 | 预算 | 依赖 |
| --- | --- | --- | --- | --- |
| **M4-1** | 包元数据与法务 | 三包 `package.json`（name/version/license/repository/exports/files/publishConfig）、README、LICENSE/NOTICE、scope 决策记录 | 1.5 人日 | M4-0 |
| **M4-2** | tokens 发布链 | `npm pack` 内容审计、`npm publish --dry-run`、干净消费者 install + import + CSS 字节测试 | 2 人日 | M4-1 |
| **M4-3** | og-image 发布链 | peer/deps 收敛（astro/sharp/satori）、`npm pack` 体积、clean consumer 生成 1200×630 PNG 断言 | 2 人日 | M4-1 |
| **M4-4** | Changesets + release workflow | `.changeset/`、`release.yml`（tag + npm publish + provenance）、版本 lockstep 脚本、回滚说明 | 2 人日 | M4-2/M4-3 |
| **M4-5** | 第三方安装验收 | 在空 Astro 项目安装发布包（registry 或 `npm pack` tarball），构建、类型、无私有路径泄漏 | 1.5 人日 | M4-4 |
| **M4-6** | ui 发布决策 | 统计真实引用；满足门槛才拆发布卡，否则文档记录「暂不发布」 | 0.5 人日 | M4-5 |

合计约 **9.5 人日**，留 2–3 天缓冲；超时优先砍 M4-6 与 provenance，不砍 M4-5 安装验收。

## 5. 每卡验收口径

### M4-1

```bash
node -e "for (const p of ['tokens','ui','og-image']) { const j=require('./packages/'+p+'/package.json'); console.log(j.name,j.version,j.private,j.license,j.files) }"
npm pack --dry-run --workspace @marxchou/dogeared-tokens
```

- `private` 只能在实际发布卡改为 `false`；
- `files` 必须白名单，不能把 `node_modules`、测试、源 map 意外带入；
- `exports` 与实际入口一致；`repository.directory` 指向 `packages/<name>`。

### M4-2 / M4-3

```bash
npm publish --dry-run --workspace <pkg>
# 在空目录：
npm init -y && npm i <tarball or registry version>
node -e "require('<pkg>')"      # 或对应 ESM import
```

- tokens：消费端 `@import` 后 `tokens.css` 字节与发布包一致；
- og-image：用固定输入生成 PNG，断言 1200×630 且非空；
- 失败即阻断，不以「本地 workspace 可用」代替。

### M4-4

```bash
npx changeset status
npx changeset version --snapshot canary   # dry run，不提交
gh workflow view release.yml
```

- release workflow 只在 tag 上 publish；普通 push 不 publish；
- 版本 lockstep 由脚本断言三包版本一致；
- 发布失败可重跑，不能产生半发布状态（先 tokens 后 og-image 的顺序要可恢复）。

### M4-5

- 新建空 Astro 项目，只从 registry/tarball 安装；
- `npm ls` 无 `file:` / `workspace:` / 私有路径；
- 构建产物无 `/Users/chowcong`、`zcblog-v2` 等本机字符串；
- 记录安装耗时、包体积、peer 警告。

### M4-6

```bash
grep -R "zcblog-ui" -n src apps packages --exclude-dir=node_modules | wc -l
```

- 只有 demo/文档引用 → 记录「暂不发布」，不强行发；
- 出现第二个真实站点引用 → 另开 M4-7，不塞进本卡。

## 6. 发布门禁（出口）

- [ ] npm scope 与包名已确认，无命名冲突；
- [ ] `npm publish --dry-run` 三包（或首发两包）通过；
- [ ] 干净消费者安装 + 构建通过；
- [ ] Changesets release workflow 在测试 tag 上跑通（可先 `--dry-run`）；
- [ ] LICENSE/NOTICE/README 完整，无个人隐私与本机路径；
- [ ] 发布回滚方案：unpublish 窗口、deprecate、版本前进三种路径已文档化；
- [ ] 发布后 24h 内 registry 可安装、无 404/权限错误。

## 7. 风险

| 风险 | 缓解 |
| --- | --- |
| `@marxchou` scope 不可用 | M4-1 先查，未定不 publish；备选 `@zcblog` |
| 包内泄漏站点私有配置 | `files` 白名单 + `npm pack` 内容审计 + 隐私扫描 |
| og-image 的 sharp/satori 在消费者环境编译失败 | peerDependencies + 安装矩阵（macOS/Linux，Node 22/24） |
| provenance 在私有仓不可用 | 先普通 publish，记录缺口，不阻塞首发 |
| 版本 lockstep 与独立 semver 冲突 | M4 先 lockstep；有第二个消费者后再切独立 |
| 发布后才发现 API 不合适 | 首发 0.x/2.x 预发布 tag 先试，稳定后再 `latest` |

## 8. 与生产切换的关系

- 生产预览（`22-production-switch-plan.md`）不依赖 npm 发布，可先做；
- npm 发布不依赖生产切换；两条线可并行，但 WIP=1，先完成预览验收再开 M4-1；
- 生产站继续用 workspace 引用，不等 npm。

## 9. 出口记录（2026-11-06）

- **PASS（发布日验收）**：tokens / og-image `2.1.0` 已发布，ui 保持 private；证据见 `zcblog-v2/docs/_reviews/M4-exit/report.md`。
- release run `42175493474`；`gates:all` / `verify-guards 15/15` / `verify-workflow 25/25` / `verify-changeset-loop 8/8` / og tests 10/10 全绿。
- 发布后修正 `verify-guards` G4a/G4b：不再假设真仓仍 private，改用临时 workspace 模拟 registry 版本状态。
- 生产站不切换（D-0125）；`2.1.1` README-only patch 已发布（run `42189584179`），registry README 债关闭；24h registry 复查与 `0.0.0-stage` 清理仍列为发布后运维项。
