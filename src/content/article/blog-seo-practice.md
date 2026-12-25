---
title: "Markdown admonitions"
description: "Notes, tips, warnings, and collapsible details rendered as one compact component with consistent semantics."
pubDate: 2026-08-27
tags:
  - Markdown
  - Content
  - Admonitions
  - Callouts
  - Tooling
  - SEO
sticky: 0
waline: true
---

Admonitions keep supporting information visually distinct while preserving the article's reading flow.

## Semantic variants

Six variants are available: `note`, `info`, `tip`, `important`, `warning`, and `danger`. The reference project wrote its first block with a space before the variant name and an unbracketed title; the block below puts the name directly after the colons and the title in brackets, because the spaced form is not parsed here. The strongest variant, written `caution` in the reference project, is `danger` here.

:::note[Deployment context]
The spaced form accepts a plain custom title while remaining compatible with the reference syntax.
:::

:::info
Use information blocks for neutral context that helps readers understand the surrounding section.
:::

:::tip[Existing label syntax]
The bracket label remains available as a plain-text title. Inline Markdown inside the label is not rendered, so keep the title to plain text.
:::

> [!IMPORTANT]
> GitHub Alert syntax is accepted too.

:::warning
Check environment variables before running a production build.
:::

:::danger
Do not publish credentials, local configuration, or private keys with an example.
:::

## Optional details

A `::: details Title` block becomes a `:::note[Title]` block, so the reader gets a note with a custom title instead of a disclosure panel. The body keeps the code sample and the list the panel carried.

:::note[Inspect the complete command]
The disclosure uses native browser semantics and remains keyboard accessible without client JavaScript.

```powershell
npx.cmd astro check
pnpm.cmd build
```

- It starts closed.
- Long code can scroll inside its own code block.
- The container remains within the article width on narrow screens.
:::

## Author syntax

```markdown
:::note[Existing title syntax]
Content
:::

:::warning[Plume-compatible title syntax]
Content
:::

> [!TIP]
> GitHub Alert syntax

:::note[Optional content]
Hidden until the reader opens it.
:::
```

The fourth entry replaces a `::: details` panel from the reference project, and the second was written there with a space before the variant name; both use the bracket-title form above. Alerts and container directives reach different components, so the alert entry renders as a callout and the other three as asides.
