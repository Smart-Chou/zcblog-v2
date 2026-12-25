---
title: "Markdown marker highlights"
description: "The marker highlight syntax, its colour variants, and the fallback when a class suffix is not supported."
pubDate: 2026-08-28
tags:
  - Markdown
  - Highlights
  - Syntax
  - Accessibility
  - Typography
  - Media
sticky: 0
waline: true
---

Marker highlights bring attention to a specific phrase without turning the surrounding paragraph into a separate component. They render as native `<mark>` elements during the build and inherit the active M3E color system.

## Default emphasis

Use `==text==` when the article's primary color should carry the emphasis. This is useful for ==one decision that readers should retain== while they continue through an ordinary paragraph.

The marker may contain ==nested **Markdown emphasis**== when the phrase needs a stronger hierarchy.

## Semantic colors

The reference project accepts a class suffix that selects a tonal role. `{.primary}` ties the phrase to the active theme, `{.secondary}` keeps a supporting distinction quiet, `{.tertiary}` adds a separate editorial signal, `{.error}` identifies a condition that needs correction, and `{.tip}` highlights practical guidance.

This site does not implement the suffix. Drop it and the phrase renders as a plain marker in the default color, which is what the examples below show:

- ==Primary connects the phrase to the active theme==
- ==Secondary keeps a supporting distinction quiet==
- ==Tertiary adds a separate editorial signal==
- ==Error identifies a condition that needs correction==
- ==Tip highlights practical guidance==

## Author syntax

```markdown
==Primary marker==

==Secondary marker=={.secondary}
==Tertiary marker=={.tertiary}
==Error marker=={.error}
==Tip marker=={.tip}
```

Inline code such as `==literal marker syntax==` and fenced examples stay literal, so documentation can explain the syntax without triggering it.
