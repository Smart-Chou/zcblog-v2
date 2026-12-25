---
title: Getting Started with Dogeared
description: "From clone to deploy: install, configure, and write with the Dogeared theme."
summary: A getting-started guide—how to install Dogeared, where to change configuration, and how to write your first article. You can edit or delete this article directly.
pubDate: 2026-01-01
tags:
    - Dogeared
    - Tutorial
sticky: 0
waline: false
---

## Quick Start

```bash
# 1. Install dependencies (requires Node 22+ and pnpm 11+)
pnpm install

# 2. Start the dev server
pnpm dev

# 3. Build the static site (output in dist/)
pnpm build
```

## Customize Your Site

Everything you need to change lives in `src/config/`:

| What you want to change                              | Where to change it                              |
| ---------------------------------------------------- | ----------------------------------------------- |
| Site title, domain, author, ICP filing               | `src/config/site.ts`                            |
| Feature toggles (comments, analytics, notice, donate) | `src/config/feature.ts`                        |
| Navigation, social links, footer, sidebar            | `src/config/ui.ts`                              |
| Services page content and contact details            | `src/config/services.ts`                        |
| UI copy (Chinese / English)                          | `src/data/i18n/zh.json`, `src/data/i18n/en.json` |

:::tip
The site subtitle exists in both `src/config/site.ts` and the `site` block of the i18n files. Change both for it to take full effect.
:::

## Write Your First Article

Create a new `.md` file under `src/content/article/`. Minimal frontmatter example:

```markdown
---
title: My First Article
description: What this article is about.
summary: A one-sentence summary, shown on article cards and in RSS.
pubDate: 2026-01-01
tags:
    - Essay
---

The body starts here.
```

After deleting `blog-feature-demo.md` and this article, you can start writing for real. Articles support Mermaid, KaTeX, code highlighting, Callout containers, and more; see `blog-feature-demo.md` for examples.

## Deploy

- **GitHub Pages**: pushing to the `main` branch builds and deploys automatically (see `.github/workflows/deploy.yml`). On first use, set Source to **GitHub Actions** under repository Settings → Pages, and change `url` in `src/config/site.ts` to your domain.
- **Other platforms**: Vercel / Netlify / Cloudflare Pages all work. Build command `pnpm build`, output directory `dist`.

## Optional Enhancements

Comments (Waline), analytics (Umami), image hosting, and automatic fetching (Blinko notes / Douban / Bangumi) are optional features, disabled by default. See the "Optional Services" section of the repository README for how to enable them.
