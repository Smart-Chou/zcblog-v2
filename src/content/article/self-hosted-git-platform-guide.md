---
title: "Image gallery grid syntax"
description: "The complete grid container reference: column scaling by image count, captions, mixed aspect ratios, and the responsive breakpoints behind each layout."
pubDate: 2026-07-13
tags:
  - Markdown
  - Content
  - Images
  - Gallery
  - Media
  - Responsive
sticky: 0
waline: true
---

`:::grid` is the blog's image gallery container directive. It arranges ordinary Markdown images in a responsive grid and enables lightbox viewing. Use it for article images, screenshots, portfolios, or small albums.

The examples below are shown as source syntax rather than rendered galleries. Each one is followed by a description of what this theme actually renders: the column count follows the number of images in the container, captions are not drawn under the cards, and a single breakpoint at `768px` collapses the row.

> This post is feature documentation. Read every example as source text, then compare it with the described output.

## Minimal Syntax

Write Markdown images directly between `:::grid` and the closing `:::`:

```markdown
:::grid
![Image description](https://example.com/media/image-1.webp)

![Image description](https://example.com/media/image-2.webp)
:::
```

Each image must occupy its own paragraph, with a blank line between images. Keep only images in a gallery; write paragraphs, lists, and code blocks outside the container.

Two images produce two columns at viewports `768px` or wider, and one column below that. Both images are wrapped into the same gallery, so opening either one lets the lightbox page through both.

## Parameters at a Glance

The reference syntax writes parameters in braces after the opening directive: `:::grid{parameter="value"}`.

| Parameter | Allowed values | Default | Purpose |
| --- | --- | --- | --- |
| `columns` | Integers from `1` to `6` | `3` | Number of columns per row on desktop. Invalid values fall back to `3`. |
| `aspect` | A positive ratio, such as `16/9`, `3/4`, or `1/1` | `16/10` | The displayed card ratio, not the original image ratio. |
| `fit` | `cover`, `contain` | `cover` | Image fitting mode. `cover` crops to fill; `contain` preserves the complete image and may leave empty space. |

This theme accepts those attributes without error but derives the layout from the image count instead: `columns` is computed as the number of images in the container, capped at four, and `aspect` and `fit` are not read. The examples below keep the attributes to document the reference syntax; the prose states the output this theme renders for each image count.

Complete example:

```markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![First image](https://example.com/media/image-1.webp "Optional caption")

![Second image](https://example.com/media/image-2.webp "Optional caption")

![Third image](https://example.com/media/image-3.webp "Optional caption")
:::
```

Three images render three columns at `768px` and wider, and the row is as tall as its tallest card. The `title` values are not drawn as captions by this theme; they remain only as an image `title` attribute.

## Captions and Alt Text

Alt text is the only text a rendered card carries. The theme does not generate a `figcaption`, so no caption appears below the image:

```markdown
![Text used for accessibility](https://example.com/media/image.webp "Caption shown below the image")
```

Alt text is exposed to assistive technology and reused as the lightbox caption. The title value is kept only as the image's `title` attribute, which browsers show as a hover tooltip and which no reader on a touch device sees. Write the information a caption would carry into the surrounding prose instead.

A three-image gallery shows three equal columns regardless of the differing alt and title values, and because there is no caption row, cards with longer text are not affected at all.

## Layout and Cropping

At `768px` and wider the grid uses as many equal columns as it has images, capped at four. Below `768px` every grid becomes a single column, so two-, three-, and four-column layouts all stack on a phone. There is no intermediate two-column step.

- Images fill their card width, and a fixed card ratio is not imposed; the `aspect` attribute has no effect here.
- Cropping comes from `object-fit: cover` on the card image, combined with the theme-wide 60vh height cap on article images.
- Cards in one row share that row's height, which the tallest image sets; every image element then fills that height and `cover` trims whatever exceeds it.

The two blocks below carry `fit="cover"` and `fit="contain"` with the same sources. Both render identically in this theme, since `fit` is not read: two columns above `768px` and one column below it.

```markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![Image description](https://example.com/media/image-1.webp "Optional caption")

![Image description](https://example.com/media/image-2.webp "Optional caption")
:::

:::grid{columns="3" aspect="16/9" fit="contain"}
![Image description](https://example.com/media/image-1.webp "Optional caption")

![Image description](https://example.com/media/image-2.webp "Optional caption")
:::
```

Both containers are independent grids in the markup, though the lightbox still treats all images on the page as one gallery.

## Default Configuration

An empty attribute set is valid. The theme places every gallery below `768px` in one column and above it in as many columns as there are images, up to four.

```markdown
:::grid
![Image description](https://example.com/media/image-1.webp)

![Image description](https://example.com/media/image-2.webp)

![Image description](https://example.com/media/image-3.webp)
:::
```

Three portrait images form three columns on desktop and stack on mobile, with captions absent and alt text acting as the accessible name and lightbox caption.

## Three-Column Portraits: 3:4

A three-image set is the case that matches the reference default. The `3/4` ratio in the attributes is documentation only; the rendered cards keep the source aspect.

```markdown
:::grid{columns="3" aspect="3/4"}
![Portrait image description](https://example.com/media/portrait-1.webp)

![Portrait image description](https://example.com/media/portrait-2.webp)

![Portrait image description](https://example.com/media/portrait-3.webp)
:::
```

Three equal columns appear at `768px` and wider, and one column below. Portrait sources make tall cards, and any card taller than 60vh is truncated with the theme's fade, with the full image available in the lightbox.

## Three-Column Landscapes: 16:9

Three landscape images render in three columns on desktop. Landscape sources are wide enough that the 60vh cap rarely applies.

```markdown
:::grid{columns="3" aspect="16/9"}
![Landscape image description](https://example.com/media/landscape-1.webp)

![Landscape image description](https://example.com/media/landscape-2.webp)

![Landscape image description](https://example.com/media/landscape-3.webp)
:::
```

Adding a fourth image changes the grid to four columns rather than starting a second row.

## Two-Column Squares: 1:1

The image count, not the attribute, decides the layout. A container with `columns="2"` and three images still renders three columns on desktop.

```markdown
:::grid{columns="2" aspect="1/1"}
![Square image description](https://example.com/media/square-1.webp)

![Square image description](https://example.com/media/square-2.webp)

![Square image description](https://example.com/media/square-3.webp)
:::
```

Three square images therefore land in one desktop row of three, with the third image next to the others rather than wrapped onto a second row. Below `768px` the same set stacks into one column.

## Four Columns with `contain`

`fit="contain"` is documented above but not honoured here: card images always use `cover`, so a container that asks for `contain` still crops.

```markdown
:::grid{columns="4" aspect="16/9" fit="contain"}
![Image description](https://example.com/media/image-1.webp)

![Image description](https://example.com/media/image-2.webp)

![Image description](https://example.com/media/image-3.webp)
:::
```

Three images produce three columns above `768px`, not the four the attribute requests. The track count always equals the image count up to four, so no track is left empty.

## Single-Column Detail Image

One image produces a single full-width card at every viewport width, which suits detail shots and long screenshots.

```markdown
:::grid{columns="1" aspect="16/9"}
![Image description](https://example.com/media/detail.webp)
:::
```

A one-image container stays at one column above and below the breakpoint, so the desktop and mobile layouts are identical apart from the available width.

## Sparse Five-Column Row

The maximum column count is four, so a request for five columns is capped.

```markdown
:::grid{columns="5" aspect="1/1"}
![Thumbnail description](https://example.com/media/thumb-1.webp)

![Thumbnail description](https://example.com/media/thumb-2.webp)

![Thumbnail description](https://example.com/media/thumb-3.webp)
:::
```

With three images the renderer uses three columns and ignores the requested five. Nothing is stretched: each card fills its own track.

## Mixed Images in Six Columns

Six images hit the four-column cap, so the gallery wraps into a second row.

```markdown
:::grid{columns="6" aspect="1/1"}
![Image description](https://example.com/media/image-1.webp)

![Image description](https://example.com/media/image-2.webp)

![Image description](https://example.com/media/image-3.webp)

![Image description](https://example.com/media/image-4.webp)

![Image description](https://example.com/media/image-5.webp)

![Image description](https://example.com/media/image-6.webp)
:::
```

Six images render as four columns with the remaining two cards on a second row, left-aligned at the same track width. Mixed orientations are cropped by `cover` to fill the card boxes.

## Four-Column Squares: 1:1

Four images is the largest count that still fits a single desktop row, and it is also the column cap.

```markdown
:::grid{columns="4" aspect="1/1"}
![Square image description](https://example.com/media/square-1.webp)

![Square image description](https://example.com/media/square-2.webp)

![Square image description](https://example.com/media/square-3.webp)

![Square image description](https://example.com/media/square-4.webp)
:::
```

Four square cards fill one row at `768px` and wider and stack into one column below the breakpoint.

## Six-Column Landscapes: 16:9

Six landscape images exceed the cap and wrap onto two rows of four and two.

```markdown
:::grid{columns="6" aspect="16/9"}
![Landscape image description](https://example.com/media/landscape-1.webp)

![Landscape image description](https://example.com/media/landscape-2.webp)

![Landscape image description](https://example.com/media/landscape-3.webp)

![Landscape image description](https://example.com/media/landscape-4.webp)

![Landscape image description](https://example.com/media/landscape-5.webp)

![Landscape image description](https://example.com/media/landscape-6.webp)
:::
```

The second row keeps the same four-track width, so its two cards match the size of the cards above instead of stretching across the row.

## Three-Column Portraits: 3:4

Six portrait images wrap into a second row, because the renderer caps the column count at four.

```markdown
:::grid{columns="3" aspect="3/4"}
![Portrait image description](https://example.com/media/portrait-1.webp)

![Portrait image description](https://example.com/media/portrait-2.webp)

![Portrait image description](https://example.com/media/portrait-3.webp)

![Portrait image description](https://example.com/media/portrait-4.webp)

![Portrait image description](https://example.com/media/portrait-5.webp)

![Portrait image description](https://example.com/media/portrait-6.webp)
:::
```

The result is four cards on the first desktop row and two on the second, with tall portrait cards limited by the 60vh cap and the complete images reachable from the lightbox.

## Edge-Critical Content: `cover` and Lightbox

`cover` cropping can remove text near an image's edges. There is no `contain` escape hatch in this theme, so the lightbox is the way to read the uncropped original.

```markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![Edge-critical content](https://example.com/media/critical-1.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](https://example.com/media/critical-2.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](https://example.com/media/critical-3.webp "Open the lightbox to view the complete edge content")
:::
```

Three cards crop at the edges and share one accessible name pattern. A reader who needs the full frame opens the lightbox, where the original file is loaded rather than the cropped card.

## Extreme Ratios with `contain`

Banners and long screenshots are the hardest case, because this theme always crops card images and never letterboxes them.

```markdown
:::grid{columns="3" aspect="16/9" fit="contain"}
![Complete screenshot description](https://example.com/media/wide-1.webp)

![Complete screenshot description](https://example.com/media/wide-2.webp)

![Complete screenshot description](https://example.com/media/wide-3.webp)
:::
```

A tall source is limited by the theme's 60vh cap on article images, so it never occupies more than three fifths of the viewport height, and the lightbox is what shows the full frame. Place such an image in a one-image container when it should have the full content width.

## Transparent Images

Transparent sources show whatever sits behind the card. The card itself has no background fill, so the page surface is what becomes visible.

```markdown
:::grid{columns="1" aspect="16/9" fit="contain"}
![Transparent image description](https://example.com/media/transparent.webp)
:::
```

One image gives one full-width card at every width, and the transparent regions show the page background in both light and dark themes.

## Lightbox Navigation

Click any image to open the Fancybox lightbox. There you can zoom, rotate, enter fullscreen, view thumbnails, and navigate with the arrow keys. This theme binds all article images into one gallery, so navigation spans every image in the post, not just the images in the clicked container.

Ordinary Markdown images outside a grid receive the same treatment as grid images, because the lightbox binding walks every image in the article body.

## Checklist

1. Column count equals the image count in the container, capped at four.
2. Grids use at least one column, so a single-image gallery renders at full width.
3. Below `768px`, every grid renders one column; at `768px` and wider it renders up to four.
4. No caption is drawn below a card; alt text is the accessible name and the lightbox caption.
5. `columns`, `aspect`, and `fit` are accepted but do not change the rendered layout.
6. The lightbox browses every image in the article, across all grid containers.
