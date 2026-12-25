---
title: "Markdown file includes"
description: "Build-time includes for whole files and line ranges, with the slice syntax and the cases where the include comment stays literal."
pubDate: 2026-08-28
tags:
  - Markdown
  - Includes
  - Tooling
  - Build
  - Bundling
  - Content
sticky: 0
waline: true
---

Shirone can include a local Markdown file or a safe slice of one. The directive is an HTML comment that opens with `@include:` and names the file to read, optionally followed by a section name or a line range. This site's renderer does not expand the directive, so every form below appears inside a fenced block.

## Section includes

```markdown
<!-- @include: src/content/snippets/include-example.md#public-api -->
```

## Whole files and line ranges

The full file and line-range forms are also supported:

```markdown
<!-- @include: src/content/snippets/include-example.md -->
<!-- @include: src/content/snippets/include-example.md{1-4} -->
<!-- @include: src/content/snippets/include-example.md{5-} -->
<!-- @include: src/content/snippets/include-example.md{-4} -->
```

## Literal comments

Include comments inside fenced code remain literal, so a fence can document the directive without the build reading the file it names.
