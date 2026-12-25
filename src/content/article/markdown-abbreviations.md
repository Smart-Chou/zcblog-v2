---
title: "Markdown abbreviations"
description: "Abbreviation definitions and the tooltip behaviour they produce, plus what to write when the renderer has no abbreviation support."
pubDate: 2026-08-28
tags:
  - Markdown
  - Abbreviations
  - Syntax
  - Reading
  - Typography
  - Tooltips
sticky: 0
waline: true
---

Abbreviations keep technical writing compact while preserving the full term for readers who need it. In the reference project a defined term renders as a native `abbr` element, with its meaning available on hover and to assistive technology. This site renders no abbreviation tooltips: a definition line is left as ordinary text, and nothing is attached to the matching term in the body. Readers get the expansion only from the example block, so write the full term in the sentence wherever the meaning matters.

## In context

SSR-first output keeps the initial document visible before JavaScript runs. When measuring its reading experience, LCP and CLS reveal whether the first visible content is fast and stable.

An abbreviation can also appear next to ordinary Markdown such as **SSR** guidance, but literal code such as `SSR` and links like [LCP documentation](https://web.dev/articles/lcp) remain untouched.

## Define terms

Place definitions anywhere in the same Markdown document. In the reference project they do not render as visible paragraphs, and only matching terms in that article receive the semantic abbreviation treatment. Since this site has no such treatment, every definition stays inside a fenced `markdown` block: outside a fence a definition line would render as a literal paragraph beginning with `*[SSR]:`, and the text would carry no tooltip either way.

```markdown
*[SSR]: Server-Side Rendering
*[LCP]: Largest Contentful Paint
*[CLS]: Cumulative Layout Shift

SSR makes an HTML response available before client code runs.
```

## Authoring boundaries

Terms must begin with a letter or number and may contain letters, numbers, periods, underscores, plus signs, and hyphens. Each definition applies to the current article only; an invalid or duplicate definition remains ordinary Markdown instead of silently replacing another term. None of that matching happens on this site, because the renderer never reads a definition line.
