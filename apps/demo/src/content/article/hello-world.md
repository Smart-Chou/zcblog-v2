---
title: Hello World
description: The first article on the demo site — shows that overlay articles override the theme's empty content set.
summary: A minimal sample article (all required frontmatter contract v4 fields populated), assembled into the demo site with the apps/demo overlay.
pubDate: 2026-01-01
tags:
    - demo
    - Dogeared
---

This is the only sample article shipped by `apps/demo`. It does not belong to the theme — the theme itself has zero articles,
and articles come from the site overlay (`src/content/article/**`), the minimal proof for §4.2 "content is injected by the site".

## What it proves

| Criterion | Evidence |
| --- | --- |
| The theme renders overlay articles | `dist/article/hello-world/index.html` exists |
| Frontmatter contract v4 takes effect | The three required fields `title` / `description` / `pubDate` are populated |
| The theme ships no built-in articles | Before assembly, `src/content/article/` in the theme tree contains only this article (from the overlay) |

## Change it as you like

Replace this file with your own article, or delete it — after deletion the list page shows its empty state,
and the build must still succeed (`docs/governance/21-m3-plan.md` §6.3 P7 criterion).

:::tip
Configuration changes go in `src/config/*.ts`, articles go in `src/content/article/`, and both belong to the overlay: theme upgrades (`scripts/theme-sync.mjs`) never touch them.
:::
