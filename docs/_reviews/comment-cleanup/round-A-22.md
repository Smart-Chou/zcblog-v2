# Round A-22 · 组件 / src/components/Article/Toc.astro, src/components/Layout/LanguageSwitcher.astro · 148f7f8c

- 扫描范围: `src/components/Article/Toc.astro`, `src/components/Layout/LanguageSwitcher.astro`
- 结论: P1 0 / P2 1 / P3 0
- 工作区: clean（基线 commit 后无未提交改动）

## 条目

### src/components/Article/Toc.astro:136-137
- 分级: P2
- 动作: compress
- 原 commit: `148f7f8c`
- 状态: archived
- 代码事实: 两行表达同一约束（tocbot 重初始化由各自的 onPageReady 处理）；L137 更完整，点明 `toc-highlight.ts`
- 风险: 低：压缩后保留同一约束
- 原文:

```
        // tocbot re-init on page change handled by `loaded` own onPageReady.
        // tocbot re-init after page navigation is handled by `toc-highlight.ts`'s own onPageReady.
```

- 压缩后保留: `// tocbot re-init after page navigation is handled by `toc-highlight.ts`'s own onPageReady.`
