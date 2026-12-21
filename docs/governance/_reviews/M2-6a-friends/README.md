# M2-6a · P-05 友链页 验收记录

卡 `t_cbb905a4` · 2026-11-04 · 父卡 M2-5 `t_3548e4a5`

## 1. 做了什么

| 层 | 文件 | 说明 |
| --- | --- | --- |
| 数据契约 | `src/data/adapters/friends.ts`（新，236 行） | 三态（ok / empty / error）+ 归一化 + 去重 + 永不抛异常 |
| 数据注入 | `src/config/ui.ts` | `friendsPage.dataFile` 只放**槽位指针**，不放任何友链内容 |
| 页面路由 | `src/pages/{,en/}friends/index.astro` | 只做「取数 → 交给组件」，两边同一份数据 |
| 页面主体 | `src/components/Pages/FriendsContent.astro` | 761 → 353 行；hero / 三态 / 申请双栏 / 注意事项 |
| 卡片 | `src/components/UI/FriendPill.astro` | 重做成设计系统卡片（0 颜色字面量、头像 `alt=""`、焦点环） |
| 样式 | `src/styles/pages/friends.css`（新，590 行） | 0 hex/rgb/hsl；px 只有 1px/2px 与断点 |
| 单测 | `src/data/adapters/friends.test.ts`（新，213 行） | 23 例：正常 / 空 / 错误 三组 fixture |
| e2e | `e2e/pages-friends.spec.ts`（新，556 行） | 17 例 |

`FriendCard.astro` **未改**：它服务于首页右栏「朋友连接」（`Index/Friends.astro`，样式在 `pages/home.css`），
动它会越界改首页。友链页改用 `FriendPill`（重做后的卡片）。

## 2. 三态语义（这张卡的核心）

```
undefined / null / [] / {} / {items: []}   → empty（空态）
字符串 / 数字 / {items: "oops"} / 整批条目非法 → error（错误态）
其余                                         → ok（卡片网格）
```

- 页面永远 200：空态与错误态都是**页面状态**，申请入口、模板、评论区照常渲染。
- 槽位缺失（`dataFile` 空串 / 文件不存在）在构建期就被 glob 判成 `undefined` → 空态，构建不失败。
- 错误态与空态视觉可分：错误态是 `Alert(tone=warning)` + 原因代码，空态是虚线框 + 申请 CTA。
- 历史形状兼容：`{id, link, avatar, style}` → `{name, url, avatar}`；`style`（旧内联配色）**丢弃不读**，
  否则每张卡自带 hex，绕开主题与对比度校验。

## 3. 空态 / 错误态是「真实构建」验的，不是 mock

adapter 支持构建期开关 `PUBLIC_FRIENDS_STATE=empty|error`（只影响页面状态，不改数据文件）。
e2e 里两次真实 `astro build --outDir test-results/friends-<state>`，再直接读产物 HTML 断言：

| 断言 | empty | error |
| --- | --- | --- |
| zh / en 双路由都构建出来 | ✅ | ✅ |
| `data-friends-status` | `empty` | `error` |
| `class="friend-card"` 出现次数 | 0 | 0 |
| h1 / 申请入口 / 复制按钮 | 在 | 在 |
| 状态块 | `[data-friends-empty]` + CTA | `[data-friends-error]` + `.alert--warning` + 原因代码 |

复跑：

```bash
PUBLIC_FRIENDS_STATE=empty npx astro build --outDir test-results/friends-empty
PUBLIC_FRIENDS_STATE=error npx astro build --outDir test-results/friends-error
```

> 构建耗时方差很大（实测 47s ~ 3.7min，图片走 sharp 缓存、preview server 同时在跑）；
> e2e 把单次构建超时设为 420s、用例超时 600s —— 机器忙时宁可慢，也不要假红。

## 4. axe（scope = `.friends` 子树，双主题）

```
friends @light  serious=0 critical=0 incomplete=0
friends @dark   serious=0 critical=0 incomplete=0
```

tags：wcag2a/aa + wcag21a/aa + wcag22aa。document 级仍有存量：light serious=0 / incomplete=2，
dark serious=1 / incomplete=2（全部落在共享 Header/Footer 上，与 M2-5 记的是同一笔债，归 M2-12）。

本卡踩到并从源头修掉的三个 axe 判据：

1. **`--color-fg-muted` 在小字号 + 浅底上不达标**：`bg-muted` 4.17(light)/4.34(dark)、`bg-sunken`
   4.41/4.24、暗色 `bg-raised` 4.01 —— 差 0.16~0.49，全部卡在 4.5。页面里 4 处 12~14px 小字改用
   `--color-fg-default`（8.49/8.73），层级交给字号与字重。
   → token 本身要不要调，属 M2-12 的 token 审查，本卡不改 `tokens.json`。
2. **`aria-label` 挂在裸 `<span>`** → `aria-prohibited-attr`（incomplete）：计数徽章去掉 aria-label，
   可见文本「7 位友人」已自解释。
3. **1~2 个字符的文本节点** → color-contrast `incomplete`（"content is too short"）：步骤序号从
   `<span aria-hidden>1</span>` 改成原生 `<ol>` 的 `::marker`，DOM 里不再有单字符文本，
   语义反而更完整（屏幕阅读器读「列表 3 项」）。

## 5. 页面判据（§3.0 八条 + 本卡专项）

| 判据 | 实测 |
| --- | --- |
| 路由 200（zh/en） | ✅ `/friends/`、`/en/friends/` |
| 恰好 1 个 h1、层级不跳级 | ✅ 1 h1 / 3 h2 / 4 h3，0 跳级（双语言） |
| light/dark × 390/768/1440 无横向溢出 | ✅ 6 组合，越界元素 0 |
| axe（双主题） | ✅ 见 §4 |
| 键盘 Tab + 焦点环 ≥2px = `--color-ring-focus` | ✅ 壳内 14 个可聚焦元素逐个 Tab，全部带环 |
| reduced-motion：0 运行中动画、位移 <0.5px | ✅ |
| CLS（load 后 2s） | ✅ 0.0000 @1440 / 0.0000 @390 |
| 关闭态 0 额外请求 | ✅ 页面无 overlay；复制按钮是内联事件委托，不额外拉 chunk |
| 卡片契约 | ✅ 7 张：全部 http(s)、`target=_blank`、`rel` 含 `noopener`、头像 `alt=""` + 48×48 |
| 复制按钮 | ✅ 5 个（4 字段 + 模板），有 aria-label，点击后切「已复制」并在 1.5s 回滚 |

## 6. 体积

| 产物 | 数值 |
| --- | --- |
| `dist/friends/index.html` | 65.8 KB raw / 16.4 KB gz（含内联 page CSS） |
| `src/styles/pages/friends.css` | 3867 B gz，0 颜色字面量 |
| 页面级 JS | 0 新增 chunk（复制逻辑内联在现有页面脚本里） |
| perf-budget | 420 页 0 超预算；page p95 HTML 80.2KB（门禁 105）、JS 29.1KB（门禁 30） |

## 7. 门禁

```
check-tokens        10/10 PASS
verify-atoms        18/18 PASS
verify-surface      PASS  pages_hits=7(legacy frozen, new=0) baseline=61/84（收紧前 74）
astro check         0 errors / 0 warnings / 6 hints
astro build         420 page(s)
perf-budget         0 页超预算
vitest              23 passed（friends adapter 三态）
e2e pages-friends   17 passed
design-atoms.visual 72 passed
```

`docs/surface-token-baseline.json` 被 `--update` 收紧过（74 → 61）：`FriendsContent.astro`（4 条）
与 `FriendPill.astro`（2 条）里的 hex/rgba 全部清零，文件从基线里整条消失。棘轮只减不增，这是收紧不是放宽。

## 8. 证据

| 文件 | 说明 |
| --- | --- |
| `friends-light-1440.png` | 1440 亮色整页 |
| `friends-dark-1440.png` | 1440 暗色整页 |
| `friends-light-390.png` | 390 亮色整页 |

另有 `e2e` 运行时产出：`test-results/axe-friends/friends-{light,dark}.json`（axe 原始结果）。

## 9. 遗留（不在本卡范围）

- `scripts/fetch-friends.mjs` 仍按旧形状写 `src/data/friends.json`（卡里明确「不迁移抓取脚本」）；
  adapter 已兼容旧形状，所以抓取脚本不用改也能用。
- 4 列网格在「条目数 % 4 ≠ 0」时最后一行留空位（7 条 → 4+3）。改 `auto-fit` 还是居中末行属视觉决策，
  留给 V-01 逐页验收一起看。
- Waline「展开评论」按钮（`article.css`，共享）没有 ≥2px 焦点环；因为把它放在 `.friends` 之外，
  本卡的焦点环判据不受影响，但它是全站共享债。
