---
title: "Markdown field cards"
description: "Compact parameter cards for API and configuration references, and the table form that replaces them without the container."
pubDate: 2026-08-30
tags:
  - Markdown
  - Tables
  - Reference
  - Authoring
  - Documentation
  - Layout
sticky: 0
waline: true
---

When several related options belong to the same API or component, document them together. Each option becomes one row of a table: the parameter name, its type, its default, and the description that the reference directive carries on its own metadata lines.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `tex` | `object` | — | Optional. TeX parser options. |
| `output` | `'svg' \| 'chtml'` | `'svg'` | Optional. Output format, SVG or generic HTML. |

## Basic Fields

Required, optional, and deprecated options can be mixed in one group. The default value keeps its own column, so it stays separate from the type and remains easy to scan.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Required. The visible title of the component. This value is shown in the page heading and should be short enough to scan quickly. |
| `disabled` | `boolean` | `false` | Optional. Whether the control starts in a disabled state. |
| `locale` | `'en' \| 'zh-CN' \| 'ja-JP'` | `'en'` | Optional. Locale used for formatting dates, numbers, and accessible labels. |

## Rich Descriptions

Descriptions are ordinary Markdown. Links, emphasis, lists, and inline code remain available in the description column.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `render` | `(value: unknown) => string` | — | Required. Render a value into the final output. The callback should return a **safe string** and may use the `formatValue` helper. Keep rendering deterministic. Avoid network requests inside the callback. |
| `retries` | `number` | `3` | Optional. Maximum number of attempts before the request is reported as failed. |
| `legacyMode` | `boolean` | — | Deprecated. Kept for backwards compatibility. New integrations should use `compatibility` instead. |

## Standalone Field

A single option can be documented without a group when it sits next to an example or a code block. One row is enough.

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `format` | `'short' \| 'long'` | `'short'` | Optional. Controls how the result is formatted. |

## Authoring Notes

- `@type` and `@default` values are rendered as code tokens. In the table form they become the Type and Default columns.
- `@required`, `@optional`, and `@deprecated` add a status badge. The table states the status at the start of the description.
- Any normal Markdown after the metadata becomes the field description. In the table form a list inside a description stays in its cell, written as one sentence.
- Unknown `@tags` remain visible as description text instead of being discarded.
