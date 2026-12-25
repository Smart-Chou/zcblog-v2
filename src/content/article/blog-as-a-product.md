---
title: "Shirone Markdown enhancements"
description: "File trees, code trees, and the structural Markdown extensions that turn plain documents into navigable technical writing."
pubDate: 2026-08-19
tags:
  - Markdown
  - Content
  - Authoring
  - Frontmatter
  - Guide
  - Workflow
sticky: 0
waline: true
---

Shirone provides a collection of theme-exclusive Markdown extensions and custom syntax containers. Built on top of our native unified AST processing pipeline, all extensions render into accessible, semantic HTML during site build time with **zero client JavaScript hydration overhead** and **100% M3E design token alignment**.

## File Trees

File Trees turn multi-level project structures, source hierarchies, and terminal directory outputs into compact, interactive tree views with automatic extension icons, diff highlighting, and collapsible branches.

### 1. Nested List Syntax (`:::file-tree`)

Use the `:::file-tree` block directive when writing the file hierarchy directly as a Markdown nested list.

```markdown
:::file-tree{title="Shirone source tree"}
- src
  - components/
    - ++ Navigation.svelte # added component
    - -- Button.astro # removed component
  - content
    - posts/
      - markdown-enhancements.md
  - layouts/
    - PostLayout.astro
  - plugins
    - markdown/
      - rehype-file-tree.mjs
  - styles
    - markdown/
      - trees.css
  - **content.config.ts** # important file
- public/
  - favicon.svg
- package.json
:::
```

The `file-tree` container is not part of this site's dialect. The same hierarchy is written as a plain fenced `text` block, so the tree is static: no extension icons, no collapsible branches, and no color-coded diff backgrounds.

```text
.
├── src/
│   ├── components/
│   │   ├── ++ Navigation.svelte        # added component
│   │   └── -- Button.astro             # removed component
│   ├── content/
│   │   └── posts/
│   │       └── markdown-enhancements.md
│   ├── layouts/
│   │   └── PostLayout.astro
│   ├── plugins/
│   │   └── markdown/
│   │       └── rehype-file-tree.mjs
│   ├── styles/
│   │   └── markdown/
│   │       └── trees.css
│   └── **content.config.ts**           # important file
├── public/
│   └── favicon.svg
└── package.json
```

#### Authoring Rules & Markers

- **Diff States**: Prefix an item with `++` (green background & badge) or `--` (red background & strikethrough) to highlight changes. In the `text` block above the prefixes stay visible as literal characters.
- **Comments**: Any text following a `#` is rendered as a muted, right-aligned inline comment. The `text` block keeps the comment column aligned with spaces instead.
- **Emphasis**: Wrap names in `**bold**` to give key files prominent visual weight. The text block shows the asterisks literally.
- **Collapsible Folders**: Directories inferred from nested list items start expanded by default. Add a trailing slash (e.g. `components/`) to create a collapsed directory that readers can expand on click or via keyboard navigation. A fenced `text` block has no expanded or collapsed state.

---

### 2. Terminal Output Syntax (`file-tree` fence)

When you already have directory tree text generated from command-line tools like `tree`, paste it directly into a `file-tree` fenced code block. Both Unicode branch characters (`├──`, `└──`, `│`) and ASCII branches are automatically parsed.

The same tree as a plain `text` block, which is the form this site accepts:

```text
dist
├── _astro/
│   ├── index.css
│   └── page.js
└── favicon.ico
```

#### Configuration Options

- `title="string"`: Sets a custom header title and accessible label for the tree. The `text` block carries no header, so the title belongs in the preceding sentence.
- `icon="colored" | "simple"`: Choose between multi-color extension icons (`colored`, default) or minimal monochrome icons (`simple`). A `text` block renders no icons.

---

## Code Trees

Interactive Code Trees pair a multi-level file hierarchy navigation pane on the left with instant code panel switching on the right. They provide an IDE-like reading experience for multi-file examples, modules, or whole directory walk-throughs.

### 1. Container Syntax (`:::code-tree`)

Combine multiple fenced code blocks within a `:::code-tree` block directive. Each code block specifies its path via `title="path/to/file"`.

A code tree is not available here, so the demo below is a file list followed by the samples the container held, one fenced block per file. The component's script and markup are split into two blocks: this port carries no script tag, and the first block keeps the props declaration that the script held.

```text
Shirone Component Demo
├── src/Button.svelte
├── src/styles/button.styl
└── package.json
```

```ts title="src/Button.svelte (script block)"
let { label = "Click me" } = $props();
```

```svelte title="src/Button.svelte"
<button class="m3-btn">{label}</button>
```

```stylus title="src/styles/button.styl"
.m3-btn
  background: var(--primary)
  color: var(--on-primary)
  border-radius: var(--shape-corner-m)
```

```json title="package.json"
{
  "name": "button-demo",
  "version": "1.0.0"
}
```

#### Configuration & Markers

- `title="string"`: Sets the header title and accessible label for the code tree.
- `height="string"`: Sets the height for the desktop view (default `420px`, e.g. `380px`, `26rem`). The source demo set `height="380px"`.
- `entry="filepath"`: Specifies which file is active upon first load. The source demo entered at `src/Button.svelte`.
- `icon="colored" | "simple"`: Switch between colorful or minimal monochrome file icons.
- `:active`: Place `:active` on any fenced code block to designate it as the default active tab. Separate code blocks have no shared tab state.

---

### 2. Local Directory Auto-Import (`@[code-tree]`)

Point directly to any local directory path in the workspace to automatically scan and generate an interactive code tree at build time without manually copying file contents.

```markdown
@[code-tree title="Anime Utilities" entry="status.ts"](/src/utils/anime)
@[code-tree title="Site Configuration" entry="siteConfig.ts"](/src/config)
```

The two directives above rendered one code tree over the utilities directory with `status.ts` active and a second over the configuration directory with `siteConfig.ts` active. The build-time directory scan does not exist in this site's dialect, so both lines stay as source text and the referenced directories are left unrendered.

## Images and the Lightbox

An ordinary Markdown image renders as a figure, and every image in the article body is bound into one gallery. Clicking an image opens the lightbox with zoom, rotation, fullscreen, thumbnails, and arrow-key navigation that walks the whole article rather than a single container.

![Site cover rendered at its intrinsic ratio](/cover.png "The cover image doubles as a lightbox sample")

A Markdown title becomes the caption shown inside the lightbox. The image above is the site's own cover file, so the example resolves without depending on an external host.

The lightbox binding walks the article body after the page loads, so an image added by any other extension joins the same gallery. Two images in one post produce a two-item thumbnail strip.

![The same cover file as a second gallery entry](/logo.webp "A second entry extends the gallery")

Formats the browser cannot decode stay as plain images and open in a new tab instead of the lightbox, because the binding only claims images the browser reports as complete.
