---
title: "Markdown extended features"
description: "Repository cards, diagram fences, all six admonition variants, and the containers that extend CommonMark."
pubDate: 2024-05-01
upDate: 2024-11-29
tags:
  - Markdown
  - Content
  - Admonitions
  - Callouts
  - Docker
  - Cloudflare
sticky: 0
waline: true
features: [mermaid]
---

## GitHub Repository Cards

You can add dynamic cards that link to GitHub repositories. A card shows the repository's owner, the repository name, the star count, and the primary language, and the values arrive from the GitHub API after the page loads.

```markdown
:::github{repo="Fabrizz/MMM-OnSpotify"}

:::github{repo="saicaca/fuwari"}
```

Create a GitHub repository card with the directive and a `repo` attribute in `owner/repo` form. Both cards above stay as source text: a live card issues a request to `api.github.com` from each reader's browser, so the syntax is documented instead of executed.

## Mermaid Diagrams

Fenced `mermaid` blocks are rendered as diagrams and follow the active color scheme.

```mermaid
flowchart LR
    accTitle: Markdown rendering pipeline
    accDescr: Markdown source is transformed into semantic HTML and then enhanced as a themed SVG diagram.
    A[Markdown source] --> B[Astro content pipeline]
    B --> C[Semantic HTML]
    C --> D[Themed diagram]
```

## Admonitions

Following types of admonitions are supported: `note` `tip` `important` `warning` `danger`. The reference project's `caution` carries the same meaning and is `danger` here.

:::note
Highlights information that users should take into account, even when skimming.
:::

:::tip
Optional information to help a user be more successful.
:::

:::important
Crucial information necessary for users to succeed.
:::

:::warning
Critical content demanding immediate user attention due to potential risks.
:::

:::danger
Negative potential consequences of an action.
:::

### Basic Syntax

```markdown
:::note
Highlights information that users should take into account, even when skimming.
:::

:::tip
Optional information to help a user be more successful.
:::
```

### Custom Titles

The title of the admonition can be customized.

:::note[MY CUSTOM TITLE]
This is a note with a custom title.
:::

```markdown
:::note[MY CUSTOM TITLE]
This is a note with a custom title.
:::
```

### GitHub Syntax

> [!TIP]
> The GitHub alert syntax is also supported.

```markdown
> [!NOTE]
> The GitHub syntax is also supported.

> [!TIP]
> The GitHub syntax is also supported.
```

The alert forms come from the [GitHub alert syntax](https://github.com/orgs/community/discussions/16925) discussion, and every alert renders as the admonition variant of the same name.

### Spoiler

You can add spoilers to your text. The hidden run sits between a pair of `||` markers, which the renderer turns into a span whose text stays concealed until the reader points at it or focuses it.

```markdown
The content ||is hidden ayyy||!
```

The marker pair has to stay inside one text run. Emphasis written between the markers keeps its asterisks as literal characters, so this example drops the bold the reference project showed there.

## Image Widths and Captions

The reference project lets a standalone image carry an optional `w-N%` width token in its alt text and a Markdown title that it renders as a centered caption below the image:

```markdown
![Image description w-50%](./image.webp "Visible caption")
```

Valid widths range from `w-1%` to `w-100%`, and invalid tokens stay in the alt text. This site implements neither half: the alt text reaches the `alt` attribute unchanged, the title reaches the `title` attribute, and no width or caption element is emitted.

The source article placed three album stills next to those rules. A half-width still carried the caption "Half-width image with a caption", a three-quarter-width still carried no caption, and a full-width still carried the caption "Caption without a width token". The image files are not part of this port, so all three stills are dropped and the syntax block above carries the examples.
