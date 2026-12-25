---
title: "Video embeds in posts"
description: "Embedding YouTube and Bilibili players with fenced blocks, including the privacy and layout considerations of each provider."
pubDate: 2023-08-01
tags:
  - Markdown
  - Video
  - Embeds
  - Media
  - YouTube
  - Privacy
sticky: 0
waline: true
---

The reference project pastes a provider's embed code straight into the Markdown file. This site takes the video ID instead: a fenced block whose language is the provider name and whose body is that ID, nothing else. The build turns the fence into a responsive player wrapper, so the `iframe` markup never appears in the source.

```yaml
---
title: Include Video in the Post
published: 2023-10-19
// ...
---

<iframe width="100%" height="468" src="https://www.youtube.com/embed/5gIf0_xpFPI?si=N1WTorLKL0uwLsU_" title="YouTube video player" frameborder="0" allowfullscreen></iframe>
```

## YouTube

Write the video ID as the only line inside a `youtube` fence. The whole fenced body is trimmed and interpolated as the ID, so a second line is not a title: it becomes part of the embed URL and breaks the player. The iframe title is a fixed string set by the renderer.

```youtube
5gIf0_xpFPI
```

The embed URL points at `https://www.youtube.com/embed/<id>`, and the player is created with `loading="lazy"`, so a page with several videos does not fetch all of them during the initial load. The frame is served from `youtube.com`, so loading it makes a request to that origin.

## Bilibili

Bilibili works the same way, with the BV id in place of the YouTube id. The fence body is again the ID only, one line.

```bilibili
BV1fK4y1s7Qf
```

The renderer builds `https://player.bilibili.com/player.html?bvid=<BV id>`, so the frame is served from `player.bilibili.com`. Aspect ratio comes from the wrapper: a `padding-bottom` of 56.25% reserves a 16:9 box, and the frame is absolutely positioned inside it, which keeps the layout stable before the provider responds.

## AcFun

The reference project has a directive for AcFun, keyed by an `acid`. This site has no AcFun renderer, so the directive would render as literal text. Put a link on its own line instead, or show the reference syntax in a fenced block as below; the fence keeps it visible without promising a player.

```markdown
::acfun{acid="ac48649632" title="AcFun video" preload="auto"}
```

## ArtPlayer

ArtPlayer handles a direct video file rather than a platform ID. This site has no ArtPlayer component, so the same rule applies: use a plain link to the file, and keep the reference directive inside a fence when the syntax itself is the point.

```markdown
::artplayer{src="https://www.pexels.com/download/video/38538991/" title="Sintel trailer" preload="auto"}
```

## Choosing the form

A platform ID goes inside a `youtube` or `bilibili` fence and gets a real player. Anything that needs a custom component, a playlist parameter, or a start offset has no target syntax here; link to it instead of embedding it. Each live fence costs one iframe, and iframes are the heaviest element on an article page.
