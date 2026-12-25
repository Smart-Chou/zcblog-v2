---
title: "Markdown spoilers"
description: "Inline spoiler spans that hide text until the reader reveals it, and the keyboard behaviour they keep."
pubDate: 2026-08-28
tags:
  - Markdown
  - Spoilers
  - Syntax
  - Accessibility
  - Interaction
  - Reading
sticky: 0
waline: true
---

Spoilers conceal a short answer or plot detail without removing it from the document. Hover, focus, or activate the control to reveal the content.

## Inline details

The answer is ||**42**||, and this sentence remains ordinary Markdown around it.

Spoilers can include `inline code` and ||a longer detail with **emphasis**||.

## Author syntax

```markdown
The answer is ||42||.
```

## The source directive

The reference project writes the same construct as `:spoiler[text]`, which this site does not implement:

```markdown
The answer is :spoiler[42].
```

The generated HTML uses a native button with an `aria-expanded` state. Without JavaScript, hover and focus still reveal the text; the optional runtime adds click and keyboard toggling.
