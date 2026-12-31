# Markdown 插件顺序与 CJK 解析

`@astrojs/markdown-remark` 的 `createMarkdownProcessor` 会先注册内置的 `remarkGfm`，再按用户 `remarkPlugins` 数组顺序注册插件。

`astro.config.mjs` 的用户数组中，两个 CJK 插件必须紧接 `remarkGfm`，顺序为 `remarkGfm`、`remarkCjkFriendly`、`remarkCjkFriendlyGfmStrikethrough`。`remark-cjk-friendly-gfm-strikethrough` 依赖 GFM 删除线语法，不能早于 `remarkGfm` 注册。

两者均从 `/parseOnly` 入口导入，只扩展 micromark / remark 的解析，不接管 serialization，不改变现有 remark tree 插件与 rehype 阶段。

该 processor 同时用于 `.md` 与继承同一配置的 `.mdx`，因此改动对两种格式生效。
