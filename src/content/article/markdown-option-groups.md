---
title: "Markdown option groups"
description: "Tabbed option groups that keep equivalent instructions together, including the form that synchronises a selection across groups."
pubDate: 2026-08-28
tags:
  - Markdown
  - Tabs
  - Reading
  - Interaction
  - Accessibility
  - Content
sticky: 0
waline: true
---

Option groups keep equivalent instructions together without repeating the surrounding explanation. Each option accepts full block Markdown, while the selected value can synchronize with another group on the same page.

## Choose a package manager

The first `@tab:` in a group is selected initially, so the group needs no explicit active marker. Everything after `@tab:` up to the end of the line becomes the visible title, and this site has no separate value suffix.

:::tabs

@tab npm

Install the package with npm:

```powershell
npm install astro
```

@tab pnpm

Install the package with pnpm:

```powershell
pnpm.cmd add astro
```

@tab Bun

Install the package with Bun:

```powershell
bun add astro
```

:::

## Run the project

The reference project let a group share a `package-manager` id with another group on the page, so selecting an option above updated the matching command below and stored that choice for the next visit. This site does not link groups across containers: every `:::tabs` block is independent, an option selected in one group leaves the others on their initial tab, and nothing is remembered between visits. The containers themselves still render with the reference project's syntax:

```markdown
::: tabs#package-manager

@tab npm

npm run dev

@tab pnpm

pnpm.cmd dev

@tab Bun#bun

bun run dev

:::
```

Without a shared id, each group is written as its own container with plain titles, so write the run group as a second independent tab set:

:::tabs

@tab npm

```powershell
npm run dev
```

@tab pnpm

```powershell
pnpm.cmd dev
```

@tab Bun

```powershell
bun run dev
```

:::

## Many alternatives

Longer option rows remain on one line and scroll within their own navigation area on narrow screens.

:::tabs

@tab Local workstation

Use the local toolchain while developing a feature.

@tab Hosted preview environment

Publish a temporary preview for review.

@tab Continuous integration

Run deterministic validation for every change.

@tab Production deployment

Promote a verified artifact to production.

@tab Offline recovery workflow

Restore from a local artifact when the network is unavailable.

:::

## Author syntax

````markdown
::: tabs#package-manager

@tab npm

Use npm instructions here.

@tab:active **pnpm**#pnpm

Use pnpm instructions here.

:::
````

The block above is the reference project's form, kept here for comparison. In this site's dialect the same group is written with the container line reduced to `:::tabs`, the `active` marker removed, and the value suffix after `#` dropped from each tab name:

```markdown
:::tabs

@tab npm

Use npm instructions here.

@tab pnpm

Use pnpm instructions here.

:::
```

Each group needs at least two `@tab` sections, and every section needs body content separated from its marker by a blank line. Invalid or incomplete groups remain readable as ordinary Markdown.
