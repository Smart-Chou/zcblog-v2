# G3 门评审记录 · 第 2 轮

- 日期：2026-10-30
- **结论：`REQUEST_CHANGES`**（1 blocking / 0 important / 11 minor）

## 唯一的 blocking：B-01 没闭合，而且错法跟第一轮一样

第一轮我说「v2 仓要有 assets」，补了 165 个文件——**数字对 v2 和内容仓都为真**，双向独有 0。

但我把断言写在了 `src/assets`。CI 里那里是**并集**：

```
代码仓追踪 52 个  ∪  内容仓 165 个  =  171 个
```

而 `cp` 是**合并**语义（同名覆盖、不同名保留），不是同步。实测 `git archive HEAD` 模拟：拷贝后 171，代码仓独有正是 `404.svg`、`logo.svg`、`logo.webp`、`qr/*.jpg|png` 六个。

更难看的是：我自己的 `02-ia-and-urls.md:117` **早写着**「代码仓另有 6 个内容仓没有的资产」，而 04 §3 又写「cp 会把代码仓图片冲掉」——两条错误合起来，正好把这个差集盖住了。

### 改法（不是在 165 和 171 之间二选一）

第 5 步断言 171 也不对：171 里含 92 个 `assets/note/`（正文 0 本地引用），缺图照样凑够数。

正确做法是**把断言拆到正确的时点**：

```bash
# 拷贝前：对 checkout 的 _articles 断言（内容仓完整性）
test "$(find _articles/assets -type f ! -name .DS_Store | wc -l)" -eq 165
test "$(ls _articles/*.md | wc -l)" -eq 89

cp -r _articles/assets/* src/assets/

# 拷贝后：代码仓 6 个自有资产必须还在
for f in 404.svg logo.svg logo.webp qr/alipay.jpg qr/paypal.png qr/wechat-pay.png; do
  test -f "src/assets/$f" || exit 1
done

# 并集 171（52 + 165 − 46 重叠）
test "$(find src/assets -type f ! -name .DS_Store | wc -l)" -eq 171
```

**已在模拟 CI 里跑过**：五项断言全 PASS。

## 11 条 minor（都已修）

| 项 | 问题 | 修法 |
|---|---|---|
| B-04 | 06 全文 0 处提到 PWA/SW | 预算表加两行：首访预缓存 ≤6MB（现 25.2MB）、条目 ≤80（现 478）|
| M-03a | 06 §2 写「最大 195.7KB」，实际最大是 `expressive-code` 的 **212.2KB** | 改成 212.2，并注明「最差页要减 112KB」|
| B-02r | 04 仍以 63s 描述构建，无口径 | §3 补注「feature/paid-reading + 8 核 + 跳过抓取；CI 实测 135–136s」|
| M-03b | 04 写 dist 89MB | 90M |
| M-02 | 04 §8 写 95%、ADR-0003 写 <5KB | 统一 94% / 5.9KB |
| M-01 | ADR-0001 写「集成 10 个」 | 11 个；插件改「remark 12 个文件」|
| D-0038 | 「9/10 无时间戳」 | 实为 8/10（`site-stats.json` 有 `updatedAt`，但那是构建期生成）|
| T-08 | 「85」缺计数口径 | 写明 `ls -d dist/article/*/ \| wc -l`，并说明付费分支上是 86 |
| I-03r | perf-budget.py 里 SAMPLES 是死代码 | 删掉 |
| I-07r | 06 §3「正文 155 段」 | 实为 62（`t.count('<p')` 把 `<pre>/<path>/<picture>` 也算进去了）|
| B-04n | SW 预缓存 415 个 / 31MB | 414 个 / 25.2MB（HTML 占 23.8MB）|

## 这一轮学到的

**「源仓为真」不等于「目标为真」。**
165 这个数字我核了两遍——v2 有 165、生产内容仓也有 165、双向独有 0。但我核的是**源**，断言跑的是**目标**（`src/assets`），而目标是一个并集。

这就是 G2 那条教训的第二次复发：**验证器必须和被验证对象同源**。上次是 URL 清单与被探活站点不同源，这次是断言数字与断言位置不同源。

下一轮如果还不过，我建议把这类检查写成「断言必须附一条能证明它当前为假的负控」——比如故意删一个资产，确认断言真的会红。
