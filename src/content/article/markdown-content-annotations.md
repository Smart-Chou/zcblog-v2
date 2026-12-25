---
title: "Content annotations"
description: "Inline annotation markers that expand into footnotes, with the reading order and anchor behaviour each form produces."
pubDate: 2026-08-27
tags:
  - Markdown
  - Annotations
  - Footnotes
  - Reading
  - Accessibility
  - Content
sticky: 0
waline: true
---

Content annotations keep supporting context close to a sentence without placing it directly in the reading flow. In the reference project a small marker sits after the sentence, and activating it reveals the note.

## Basic syntax

The reference project wrote a marker as a bracketed label in ordinary prose, then defined the matching note elsewhere in the same article. That inline form is not part of this site's dialect, so the same construct uses a GFM footnote: a `[^label]` reference in the sentence and a `[^label]: text` definition in the same file.

```markdown
Astro renders most of a page ahead of time and hydrates **interactive islands** [+islands] only when they need to become interactive.

[+islands]:
  An island is an interactive UI component surrounded by static HTML. This keeps the default page lightweight while preserving focused interactivity.
```

The block above keeps the reference project's marker syntax, which renders as plain text here. The same content in the form this site renders:

Astro renders most of a page ahead of time and hydrates **interactive islands** [^islands] only when they need to become interactive.

[^islands]:
    An island is an interactive UI component surrounded by static HTML. This keeps the default page lightweight while preserving focused interactivity.

A footnote reference becomes a numbered superscript link, and the definition is collected into the footnote list at the end of the article. The reference project opened a popover at the marker; the footnote form sends the reader to the note and back.

## Rich content

Definitions may contain paragraphs, emphasis, links, lists, and inline code [^rich-note] while the surrounding sentence continues normally.

[^rich-note]:
    **Authoring guidance**

    - Keep the first sentence self-contained.
    - Use a link when readers may need the primary source.
    - Prefer concise examples such as `client:visible`.

    See the [Astro islands documentation](https://docs.astro.build/en/concepts/islands/) for the full model.

A definition keeps the same block structure here: a leading paragraph, a list of bullets, and a closing paragraph. Extra blocks indent four spaces to stay inside the definition.

## Multiple definitions

Reuse a label [^review] to present a short sequence of related notes behind one marker.

[^review]:
    - Start with the decision that changes the reader's next action.
    - Keep implementation evidence separate from background context.
    - Remove details that belong in the main article instead of the annotation.

The reference project allowed several definitions under one label and showed them together behind the marker. A GFM footnote resolves one definition per label, so the three notes are kept as a list inside the single definition.

Undefined references such as `[^missing]` remain ordinary text, so an unfinished definition never creates an empty control.
