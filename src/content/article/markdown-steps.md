---
title: "Markdown steps"
description: "Numbered step containers for procedures, and the ordered-list form that carries the same information without the container."
pubDate: 2026-08-27
tags:
  - Markdown
  - Steps
  - Procedures
  - Tutorial
  - Reading
  - Tooling
sticky: 0
waline: true
---

Ordered lists carry procedures whose sequence matters. A numbered rail gives the reader orientation while headings, paragraphs, links, lists, and code keep their native Markdown roles.

## Ordered list syntax

Write one Markdown ordered list and let each top-level item become one step. Bold phrases name the step; the paragraphs and fenced blocks under the item hold its detail.

1. **Clone and prepare the workspace**

   Clone the repository and enter the project directory.

   ```powershell
   git clone https://github.com/LyraVoid/Shirone.git
   Set-Location Shirone
   ```

2. **Install dependencies**

   Use the repository's pinned package manager.

   ```powershell
   pnpm.cmd install
   ```

3. **Run project checks**

   Confirm Astro diagnostics and TypeScript checks pass.

   ```powershell
   npx.cmd astro check
   pnpm.cmd type-check
   ```

4. **Build the production site**

   Generate the static site and search index.

   ```powershell
   pnpm.cmd build
   ```

## Labelling a procedure

A step sequence with a heading above it needs nothing else: the `##` heading names the procedure and the ordered list provides the numbering. The reference project instead passed the label to a container:

```markdown
:::steps[Production deployment]
1. **Clone and prepare the workspace**

   Clone the repository and enter the project directory.

2. **Install dependencies**

   Use the repository's pinned package manager.
:::
```

## Starting the numbering elsewhere

An ordered list honours the number written on its first item, so a procedure that continues from an earlier sequence starts at that number:

```markdown
4. **Build the production site**

   Generate the static site and search index.

5. **Verify the artifact**

   Confirm the expected page count.
```

Markdown renumbers the following items automatically, so only the first number needs writing.

## Reading behaviour

- Numbering comes from the list itself, so the sequence survives copy and paste into a plain-text editor.
- Each item accepts full block content: paragraphs, nested lists, links, tables, and fenced code.
- A screen reader announces the list and its item count, matching what a sighted reader sees.
- Nothing is rendered by client JavaScript and no network request is made, because the list is part of the document.
