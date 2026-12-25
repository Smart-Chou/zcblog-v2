---
title: "Audio reader voices"
description: "The inline audio reader that plays short voice clips beside a paragraph, and how the player degrades without JavaScript."
pubDate: 2026-08-29
tags:
  - Markdown
  - Audio
  - Media
  - Accessibility
  - Playback
  - Reading
sticky: 0
waline: true
---

These short voice fragments feel as though they were picked up from the edge of an anime scene: a teasing call, a bright greeting, a tiny laugh, and a few lines with no clear origin. They are mood samples rather than dialogue transcripts, so let the sound carry the meaning.

Audio Reader keeps them quiet until you choose to listen. Each speaker button loads and plays its clip only after it is pressed. The construct is a directive with a visible label and a `src` attribute: the label becomes the button text, and the clip is fetched on demand. This site has no renderer for it, so the syntax stays inside a fenced block here; written into a paragraph it would remain literal text, with no button and no sound.

```markdown
:audio-reader[Clip title]{src="/assets/audio/filename.wav"}
```

## The fragments

- **Baka**: idiot
- **Ciallo**: Ciallo!!
- **Ehe**: A joking sense
- **Imoi**: cringe
- **Zako**: small fry, small fry

In the source article each of these was a live directive, with the spoken phrase as the button label and the clip at a site-root path such as `/assets/audio/Baka.wav`. A label is required, since it is both the button text and the accessible name. Without JavaScript the label is all that renders, which is why the label states the phrase instead of naming the file.

`src` must use a site-root path or an HTTPS URL, and the directive label cannot be empty. Invalid or incomplete directives remain ordinary Markdown and do not load Audio Reader resources.
