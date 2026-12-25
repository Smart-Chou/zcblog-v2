---
title: "Markdown collapse panels"
description: "Disclosure panels that keep long asides out of the reading flow while remaining readable when the container is unsupported."
pubDate: 2026-08-28
tags:
  - Markdown
  - Disclosure
  - Reading
  - Interaction
  - Accessibility
  - Content
sticky: 0
waline: true
---

Collapse panels keep related optional details in one compact group. Titles and bodies retain inline and block Markdown, so a panel can hold a command, a table, or a nested list without breaking the surrounding article.

## Independent panels

Items open independently, which suits a group of unrelated asides that a reader may want in any order. A `###` heading per panel reproduces that independence without a container: each heading is a separate entry in the table of contents, and every body stays in the document.

### Package requirements

Use Node.js 26.13.0 or newer and enable Corepack before installing packages.

### Install dependencies

Run the workspace package command from the repository root.

```powershell
pnpm.cmd install
```

### Validation commands

Check the content pipeline before building the production output.

- `pnpm.cmd check:manifest`
- `npx.cmd astro check`

## Accordion mode

An accordion leaves one answer open at a time, which suits a question list where reading one answer makes the others irrelevant. Plain headed sections replace it here: each answer keeps its own heading and body, and nothing collapses, so the reader keeps the full document in the table of contents.

### What does an initial-open marker do?

It opens the first item before any interaction. A headed section is already open, so the marker has no equivalent in this form.

### Can a title contain Markdown?

Yes. Titles support inline **emphasis** and `code`, while panel bodies support full block Markdown.

### What happens on a narrow screen?

Content padding becomes compact, long text wraps, and embedded code keeps its own horizontal scrolling area.

## Author syntax

The reference project wraps one unordered list in a collapse container, where each item is a title paragraph, a blank line, and body content. Two prefixes control the initial state of an item:

```markdown
::: collapse accordion
- :+ First title

  First panel content.

- Second title with `code`

  Second panel content.
:::
```

`:+` opens an item initially and `:-` keeps it closed. Adding `accordion` limits the group to one open item, and `expand` opens the first item when no marker is present. The container must hold exactly one top-level unordered list; invalid or mixed input stays an ordinary readable list.
