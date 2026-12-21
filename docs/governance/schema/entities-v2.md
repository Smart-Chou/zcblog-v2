# 实体契约 v2（C 层：projects / skills / devices）

> 状态：**已回填真实数据**（M8-1c），契约版本 `ENTITY_CONTRACT_VERSION = 2`。
> 唯一事实源是代码，不是本文：类型 + 校验 + 归一化在 `src/types/entities.ts`，
> 门禁在 `scripts/gates/verify-entities.mjs`。本文只负责「口径」与「这笔账」。

---

## 1. 版本与三态

| 项 | 值 |
|---|---|
| 契约版本 | `2`（M8-1a 引入；M8-1b 补门禁；M8-1c 回填真实数据） |
| 版本递增规则 | schema **破坏性**变更才 +1；v2 相对 v1 纯加法（17 个可选字段 + `EntityLink.kind?`） |
| 状态机 | `ok` 数据可用 / `empty` 文件在但无条目 / `error` 形状不合法或全部被丢弃 |
| 运行时口径 | 坏条目**丢弃**并计入 `dropped`，页面不 500（`normalizeCollection` 永不抛） |
| CI 口径 | `dropped > 0` 即 **FAIL**（E11 硬断言），宽严分界是契约的核心 |
| 数据新鲜度 | `meta.updated` 超 `ENTITY_FRESHNESS_DAYS = 180` 天只 WARN |

**v2 的总原则：全部字段 present-only。** 缺省 = v1 渲染行为，旧数据原样通过；
有值才校验形状与范围。因此「没有真实值」永远可以**不写**，而不是写个 0 / 空数组占位。

---

## 2. 字段表

### 2.1 Project（`src/data/entities/projects.ts`）

| 字段 | 类型 | 边界 | 缺省行为 |
|---|---|---|---|
| `category` | `string` | kebab slug，≤24 字符（**开放集合**，不卡枚举） | 不渲染分类 chip |
| `featured` | `boolean` | — | `false` |
| `coverImage` | `string` | 站内 `/images/…`（带扩展名）或 **https** 绝对地址；挡 `data:` 与相对路径 | v1 无封面版式 |
| `metrics` | `ProjectMetric[]` | ≤6 条；`label` 双语必填，`value` 非空 ≤12 字符，`unit?` 非空 | 页面回落派生值（状态 / 栈数 / 起始年） |

`ProjectMetric.value` 是**已成文的数字串**（`52` / `1.2k` / `40h`），契约不做单位换算 ——
换算是页面的事，存进来就得二选一，之后必然和另一边打架。

### 2.2 Device（`src/data/entities/devices.ts`）

| 字段 | 类型 | 边界 | 缺省行为 |
|---|---|---|---|
| `model` | `string` | 非空 ≤48 字符 | 页面显示 `name` |
| `image` | `string` | 同 `Project.coverImage` | 无图版式 |
| `rating` | `number` | **1–5**、0.5 步进（`4.3` 判红） | 不显示评分（**不是 0 分**） |
| `affiliateLink` | `string` | **只收 https** | 不渲染推广位 |
| `affiliateDisclosure` | `LocalizedText` | 双语必填 | 不渲染披露条 |
| `specPairs` | `DeviceSpecPair[]` | ≤8 条，`label`/`value` 均非空 | 继续渲染 `specs[]` |
| `featured` | `boolean` | — | `false` |

### 2.3 Skill（`src/data/entities/skills.ts`，条目级）

| 字段 | 类型 | 边界 | 缺省行为 |
|---|---|---|---|
| `percent` | `number` | 0–100 | 不渲染百分比条（`level` 四档仍是唯一语义） |
| `years` | `number` | 0–60 | 页面按 `since` **现算**，不落字段 |
| `icon` | `string` | `collection:name` 形状（如 `tabler:gauge`） | 不渲染图标 |
| `highlight` | `boolean` | — | `false` |
| `relatedProjects` | `string[]` | 元素是 slug | 不渲染关联项目 |
| `relatedArticles` | `string[]` | 元素是 slug | 不渲染关联文章 |

### 2.4 EntityLink（四处 `links` 共用）

`label` + `href`（http(s) 绝对地址）+ `kind?`（`github` / `demo` / `docs` / `other`）。
`kind` 只做视觉分组，缺省 = 普通外链。

---

## 3. 条件约束（门禁与校验器同源，不是文档约定）

| # | 约束 | 触发 | 判据 |
|---|---|---|---|
| C1 | `affiliateLink` ⇒ `affiliateDisclosure` | 有返利链接 | 单缺披露 = **FAIL**（合规：页面必须可见）；成对缺失 = 合法缺省（E2b 验绿） |
| C2 | `specPairs` 与 `specs` 不能同时缺 | `alternatives: ["specs"]` | 两者都缺 = FAIL；并存合法（该 WARN 未实现，见 §6） |
| C3 | `relatedProjects ⊂ projects.id` | 悬空 id | **FAIL**（E10，含自检：悬空必须被判出、合法引用必须不被误判） |
| C4 | `relatedArticles` 命中内容仓 | 文章不存在 | **WARN**（E10）。内容仓 `src/content/article` 是 gitignore 的私有内容，CI 取不到 → 每条降级 WARN，绝不 FAIL |
| C5 | `icon` 命中 sprite 清单 | 清单里没有这个名字 | **尚未闭环**：契约只校 `collection:name` 形状，`verify-icon-sprite` 只校清单自身一致性；回填后靠人工对账（本次 11 个 id 逐个 grep 过 `ICON_VIEWBOXES`） |
| C6 | `rating` 0.5 步进 | `4.3` | FAIL（`*2` 判整，避开浮点噪声） |
| C7 | 数值越界 / 枚举越界 / 正则不匹配 | — | E9 由门禁**生成** 47 个坏样例，全部必须被判出；样例数据零硬编码在门禁里 |

**为什么边界声明在类型文件而不是门禁里**：`spec.optionalFields`（`name` / `path` / `invalid` /
`requires` / `alternatives`）与 `requiredFields` 对称。契约声明「什么样是坏值」，门禁只负责
组装 fixture 并判红 —— 断言不会与校验器漂移，也不会在门禁里堆一份假数据。

---

## 4. 回填范围（M8-1c，只用真实内容）

回填日：2026-11-10。逐条统计（`grep -c` 可复算）：

| 实体 | 规模 | 已回填 |
|---|---|---|
| Project | 5 条 | `category` 5/5 · `featured` 3/5 · `metrics` 2/5（合计 8 条 KPI） |
| Device | 5 条 | `model` 1/5 · `specPairs` 1/5 · `featured` 1/5 |
| Skill | 4 组 / 19 条 | `icon` 11/19 · `highlight` 3/19 · `relatedProjects` 19/19 · `relatedArticles` 13/19 |

### 4.1 `category` 用到的四个值

开放集合，本次用到的是 `website` / `agent` / `infrastructure` / `tool`。
新增值不需要改契约（只卡 kebab slug 形状），但**同一件事不要出现两个写法**。

### 4.2 `featured` 的判据

不是「重要」，是「现在的主线」：`zcblog-2` / `hermes-agent-stack` / `selfhost-stack` ——
正好是 `/projects/` 页 lede 点名的三件（博客、Agent 底座、撑住它们的机器）。
设备侧只有 `nuc9`（24×7 服务节点）。3 条 = 未实现的「> 3 条 WARN」阈值之内。

### 4.3 每个数字的出处（`metrics` 不许估算）

| 项目 | 指标 | 值 | 出处（本次实测） |
|---|---|---|---|
| `zcblog-2` | 语义色 Token | 52 | `grep -oE '^\s+--color-[a-z0-9-]+:' src/styles/tokens/tokens.css \| sort -u \| wc -l` |
| `zcblog-2` | 原子组件 | 10 | `ls src/components/UI/atom \| wc -l` |
| `zcblog-2` | 构建门禁 | 10 | `gates:all` 串联的 10 个 `node scripts/gates/*.mjs` |
| `workbench` | 代码行数 | 577 | `wc -l workbench.py`（标准库单文件，仓外 `~/Documents/hermes-desktop-files/workbench`） |
| `workbench` | 运行时依赖 | 0 | 文件只 import 标准库，无 `requirements.txt` / `pyproject.toml` |

> 项目摘要里旧文案仍写「52 个 token、12 个原子组件、七道门禁」——实际是 10 个原子、10 道门禁。
> 摘要属于文案（不在本卡文件边界内），数字以 `metrics` 为准；文案对齐另开卡。

### 4.4 `specPairs` 与 `specs` 并存是有意的

`specs[]` 是必填的短标签（`i9-9980HK · 8C16T`），`specPairs[]` 是同一批事实的键值化
（`CPU → i9-9980HK · 8C16T`）。渲染侧若消费 `specPairs`，页面看到的是同一句话、多一个标签，
没有新增事实、也没有丢事实。C2 允许并存；等 §6 的并存 WARN 落地时，这条会成为它的第一条命中。

---

## 5. 未回填字段清单（含理由）

| 字段 | 未回填 | 理由 |
|---|---|---|
| `Project.coverImage` | 0/5 | 仓内没有项目截图：`public/images/` 只有 douban 封面；`public/cover.png` 是 1920×600 的站点 OG 横幅，拿它冒充项目封面就是造数据 |
| `Project.metrics` | 3/5 条未写 | `selfhost-stack` 的服务数随部署变动、`hermes-agent-stack` 的技能数随技能库变动 —— 今天写死，明天就是假数字；`arch-deploy-image` 只有「半天 → 十几分钟」这类口头值，没有可复核的采样 |
| `Device.image` | 0/5 | 没有设备实拍图 |
| `Device.rating` | 0/5 | 个人评分是主观判断，没有已记录的打分事实；补 4 星等于替用户表态 |
| `Device.affiliateLink` / `affiliateDisclosure` | 0/5 | 没有任何返利/推广关系。写了就是伪造合规声明，比缺省危险得多 |
| `Device.model` | 1/5 | 只有 `nuc9` 的英文型号（NUC9 Extreme Kit · Ghost Canyon）可确证。`iMac` 的 SMBIOS 报 `iMac19,1`，但「跑 Hermes 的这台」与数据里的「iMac（键鼠宿主）」是否同一台无法确认，不写 |
| `Skill.percent` | 0/19 | 数据文件自述「技能不是考试分数」；设计规格 `26-m8-2-entities-design-spec.md` §A5 明确技能页本轮不读 `percent`。填了就是给四档语义开第二个口径 |
| `Skill.years` | 0/19 | 可由 `since` 现算（契约原文：缺省时页面按 `since` 现算，不落字段）。落字段 = 同一事实的第二个来源，跨年必漂移 |

---

## 6. 已知缺口（不阻塞，但别当已完成）

1. **页面尚未消费 v2 字段。** 三张 C 层卡片（`ProjectCard` / `SkillGroup` / `DeviceCard`）
   目前一个 v2 字段都没读（逐字 grep：`featured` / `category` / `coverImage` / `metrics` /
   `specPairs` / `icon` / `highlight` / `relatedProjects` 在 `src/components/C/**` 零命中）。
   数据已进入渲染数据流（`normalizeCollection` 保真、`type-check` 通过、门禁 `dropped=0`），
   但「在页面上看见」要等 M8-3 / M8-5 / M8-6 的消费卡。
2. **`Skill.icon ⊂ sprite` 未进门禁**（§3 C5）。本次靠人工对账；要闭环，最省的位置是
   `verify-entities` 的 E10 旁边加一条「icon 引用 ⊂ `ICON_VIEWBOXES`」。
3. **两条 WARN 未实现**：`featured=true` 超过 3 条、`specPairs` 与 `specs` 并存。机制
   （`alternatives`）已就位，补的是纯 warning 分支。
4. **文案与数据不同步**：`zcblog-2` 摘要写「12 个原子组件、七道门禁」，实测 10 / 10。

---

## 7. 验收记录（M8-1c）

```
node scripts/gates/verify-entities.mjs   →  14/14 PASS · 0 FAIL · 0 WARN
                                            契约 v2 · E10 5 个 project.id / 89 篇文章
                                            E11 七实体 dropped = 0
node scripts/gates/verify-atoms.mjs      →  exit 0
verify-icon-sprite / component-inventory →  exit 0（8/8 PASS）
pnpm run type-check                      →  exit 0
prettier --check（4 个文件）             →  pass
astro build                              →  479 页 / 2m35s
                                            /projects/ 5 卡 · /devices/ 5 卡
                                            /skills/ 4 组 19 条 · 页面零 dropped 标记
```

页面证据的边界：上面三页渲染的是**条目数**与 `data-*`，不是 v2 字段本身 ——
构建产物里 `Semantic colour tokens` / `NUC9 Extreme Kit` / `tabler:gauge` 命中数均为 **0**，
即 §6 第 1 条的缺口是可测量的，不是推测。

改动面：`src/data/entities/{projects,devices,skills}.ts` + 本文，共 4 个文件（80 行数据 + 本文）。
