/**
 * Quote Card Canvas Renderer (M7-3d-1)
 *
 * Goal: Render a "quote + article title + author" as a 1080×1440 (3:4) PNG locally in the browser.
 * No third-party libraries, no new fonts, no network requests—every pixel on the canvas is calculated by
 * drawing instructions here, and all colors are read from CSS tokens (see `readToken`), so the card follows the theme.
 *
 * Relationship with `/poster/<slug>.png` (build-time Satori, 1200×1600): that is an **article-level** poster,
 * content determined by frontmatter and fixed at build time; this file is a **runtime** renderer, taking any text
 * selected by the user on the page as input. Both share the same design language (terracotta vertical bar on the left, decorative circle on the top right, accent color separator,
 * site identity at the top + small label on the top right, hairline at the bottom + signature), but they are **independent**: this file does not import
 * `packages/og-image` and is not loaded by article pages (only `/design/components/quote-card/` imports it).
 *
 * Typography principles (the implementation of acceptance criterion 1: "no clipping, no overflow"):
 *  1. Line breaks follow "minimum typographic units": Chinese breaks character by character, Latin by word;
 *  2. Punctuation must not start a line (line-start prohibition), and opening quotes/parentheses must not end a line (line-end prohibition). These rules only implement
 *  a "one-character retreat" policy; if still non-compliant after retreating, the current state is accepted rather than pushing text off the canvas;
 *  3. If the quote block height is insufficient, **reduce font size first** (60→36, step 2). Only if the lower limit is reached is it truncated and placed
 *  at `truncated: true`; regardless of the path, `overflow` is only true when actual overflow occurs,
 *  while `maxLineWidth` in metrics must be ≤ text area width—test by directly comparing these two values.
 */

/* ───────────────────────── Constants ───────────────────────── */

/** Card fixed dimensions (CSS pixels = output pixels, 1:1, no DPR scaling). */
export const QUOTE_CARD_WIDTH = 1080;
export const QUOTE_CARD_HEIGHT = 1440;

/** Text area: starts after the 12px vertical bar on the left; right margin is slightly smaller than the left (visual center is slightly to the right). */
const PAD = { top: 96, left: 108, right: 88, bottom: 84, bar: 12 } as const;
const CONTENT_LEFT = PAD.left;
const CONTENT_RIGHT = QUOTE_CARD_WIDTH - PAD.right;
const CONTENT_WIDTH = CONTENT_RIGHT - CONTENT_LEFT;

const RULE_TOP = 164; // Top hairline
const QUOTE_TOP = 338; // Quote block first-line top (lower bound: even an empty quote does not hit the hairline)
/** Max downward shift for vertical centering: the shorter the quote, the lower this block sits, but it does not hit the bottom hairline. */
const QUOTE_SHIFT_MAX = 104;
const QUOTE_SIZE_MAX = 60;
const QUOTE_SIZE_MIN = 36;
const QUOTE_LINE_HEIGHT = 1.62;

const TITLE_SIZE = 32;
const TITLE_LINE_HEIGHT = 1.6;
const TITLE_MAX_LINES = 2;
const TITLE_MARGIN_TOP = 40;

const FOOTER_RULE_TOP = QUOTE_CARD_HEIGHT - PAD.bottom - 92;
const FOOTER_TEXT_TOP = FOOTER_RULE_TOP + 34;

/** Height to reserve below the quote block: divider + title block. */
const BELOW_QUOTE =
    60 + 10 + TITLE_MARGIN_TOP + TITLE_SIZE * TITLE_LINE_HEIGHT * TITLE_MAX_LINES + 8;

const FONT_SANS =
    '"DM Sans", -apple-system, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const FONT_SERIF =
    '"DM Serif Display", "Songti SC", "Songti TC", "Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif';

/** Line-start prohibitions: these characters must not appear at the start of a line. */
const NO_LINE_START =
    "\u3001\u3002\uFF0C\uFF0E,.\uFF1A:\uFF1B;\uFF01!\uFF1F?\uFF09)\uFF3D]\uFF5D}\u300D\u300F\u3009\u300B\u201D\u2019\u2026\u2014\uFF5E%\u00B7";
/** Line-end prohibition: these characters cannot appear at the end of a line. */
const NO_LINE_END = "\uFF08(\uFF3B[\uFF5B{\u300C\u300E\u3008\u300A\u201C\u2018";

/* ───────────────────────── Types ───────────────────────── */

export interface QuoteCardInput {
    /** Quote body (the passage to be placed in the center of the card). */
    quote: string;
    /** Quote source: article title. */
    title: string;
    /** Author byline. */
    author: string;
    /** Small upper-right label, default "Memorable quote · QUOTE". */
    kicker?: string;
    /** Top site mark / bottom-right brand, default "marxchou.com". */
    site?: string;
}

export interface QuoteCardMetrics {
    width: number;
    height: number;
    theme: "light" | "dark";
    quote: {
        fontSize: number;
        lineHeight: number;
        lines: string[];
        /** Actual width of each line within the content area (px); tests use this to assert "no overflow". */
        lineWidths: number[];
        maxLineWidth: number;
        top: number;
        bottom: number;
    };
    title: { fontSize: number; lines: string[]; maxLineWidth: number };
    /** Whether the quote is truncated (true only when it still does not fit after font size is reduced to the minimum). */
    truncated: boolean;
    /** true when any block extends beyond the card safe area — normal cards are always false. */
    overflow: boolean;
}

/* ───────────────────────── Colors ───────────────────────── */

/**
 * Read a CSS token and normalize it to a color recognized by canvas.
 *
 * `getComputedStyle().getPropertyValue("--x")` returns the string **after var() substitution**
 * (May be `#fdf9f2` or `color-mix(...)`; the latter can only be parsed by the browser itself),
 * so attach a probe element to compute it as `rgb()/rgba()`; fallback to default if the token does not exist.
 */
function readToken(el: Element, name: string, fallback: string): string {
    const raw = getComputedStyle(el).getPropertyValue(name).trim();
    if (!raw) return fallback;
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText =
        "position:absolute;inline-size:0;block-size:0;opacity:0;pointer-events:none";
    probe.style.color = raw;
    document.body.appendChild(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return /^rgba?\(/.test(resolved) ? resolved : fallback;
}

interface Palette {
    paper: string;
    ink: string;
    muted: string;
    subtle: string;
    accent: string;
    theme: "light" | "dark";
}

function readPalette(el: Element): Palette {
    const theme =
        el.closest("[data-theme]")?.getAttribute("data-theme") === "dark" ? "dark" : "light";
    return {
        paper: readToken(
            el,
            "--color-bg-canvas",
            theme === "dark" ? "rgb(16, 17, 21)" : "rgb(253, 249, 242)",
        ),
        ink: readToken(
            el,
            "--color-fg-heading",
            theme === "dark" ? "rgb(255, 255, 255)" : "rgb(28, 25, 20)",
        ),
        muted: readToken(
            el,
            "--color-fg-muted",
            theme === "dark" ? "rgb(180, 180, 180)" : "rgb(110, 100, 88)",
        ),
        subtle: readToken(
            el,
            "--color-border-subtle",
            theme === "dark" ? "rgb(56, 60, 70)" : "rgb(235, 228, 216)",
        ),
        accent: readToken(el, "--color-accent-solid", "rgb(212, 160, 64)"),
        theme,
    };
}

/* ───────────────────────── Break ───────────────────────── */

const isWordChar = (ch: string): boolean => /[A-Za-z0-9'’\-_.@#$&*+/=]/.test(ch);

/** Split into "indivisible typographic units": Latin words as blocks, whitespace as blocks, and others (CJK/punctuation) as single characters. */
function tokenize(text: string): string[] {
    // Chinese line-breaks by word: Intl.Segmenter recognizes two-character words like "copy" and "blog".
    // preventing words from being split across lines (see character fallback below).
    const SegmenterCtor = (
        Intl as unknown as {
            Segmenter?: new (
                locale: string,
                options: { granularity: "word" },
            ) => { segment: (value: string) => Iterable<{ segment: string }> };
        }
    ).Segmenter;
    if (SegmenterCtor) {
        const atoms: string[] = [];
        for (const part of new SegmenterCtor("zh", { granularity: "word" }).segment(text)) {
            const segment = part.segment;
            if (!segment) continue;
            if (/^\s+$/u.test(segment)) {
                atoms.push(" ");
            } else {
                atoms.push(segment);
            }
        }
        return atoms;
    }

    const atoms: string[] = [];
    let word = "";
    const flush = () => {
        if (word) {
            atoms.push(word);
            word = "";
        }
    };
    for (const ch of Array.from(text)) {
        if (isWordChar(ch)) {
            word += ch;
            continue;
        }
        flush();
        atoms.push(/\s/.test(ch) ? " " : ch);
    }
    flush();
    return atoms;
}

/**
 * Line breaks by width, including Chinese line-start/line-end prohibitions.
 * Each returned line is guaranteed to be `measureText(line) <= maxWidth` (unless a single character/word is excessively wide;
 * in which case it is hard-cut by character to prevent overflow).
 */
function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
): { lines: string[]; widths: number[] } {
    const atoms = tokenize(text);
    const measure = (s: string) => ctx.measureText(s).width;
    const lines: string[] = [];

    let cur: string[] = [];
    const commit = () => {
        const joined = cur.join("").replace(/\s+$/u, "");
        if (joined) lines.push(joined);
        cur = [];
    };

    for (const atom of atoms) {
        if (atom === " " && cur.length === 0) continue; // No leading spaces

        const candidate = cur.join("") + atom;
        if (measure(candidate) <= maxWidth) {
            cur.push(atom);
            continue;
        }

        // Insufficient space: if current line is not empty → line break decision
        if (cur.length > 0) {
            const lastAtom = cur[cur.length - 1] ?? "";

            if (NO_LINE_START.includes(atom) && cur.length >= 2) {
                // Punctuation at line start: move the last character of the current line down to keep punctuation with it
                const pulled = cur.pop() as string;
                commit();
                cur = [pulled, atom];
                continue;
            }
            if (NO_LINE_END.includes(lastAtom) && cur.length >= 2) {
                // Opening quote at line end: move it down
                cur.pop();
                commit();
                cur = [lastAtom, atom];
                continue;
            }
            commit();
        }

        // Empty line + single cell still too wide → hard cut by character
        if (measure(atom) > maxWidth) {
            let chunk = "";
            for (const ch of Array.from(atom)) {
                if (measure(chunk + ch) <= maxWidth) {
                    chunk += ch;
                } else {
                    if (chunk) lines.push(chunk);
                    chunk = ch;
                }
            }
            cur = chunk ? [chunk] : [];
            continue;
        }
        cur = [atom];
    }
    commit();

    const result = lines.length > 0 ? lines : [""];
    return { lines: result, widths: result.map(measure) };
}

/* ───────────────────────── Draw ───────────────────────── */

function fontString(size: number, family: string, weight = 400): string {
    return `${weight} ${size}px ${family}`;
}

/** For decoration: `globalAlpha` wrap a layer, avoid parsing color strings for semi-transparency. */
function withAlpha(
    ctx: CanvasRenderingContext2D,
    alpha: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
): void {
    const previous = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    paint(ctx);
    ctx.globalAlpha = previous;
}

/**
 * Draw a golden quote card, return actual metrics of this version (font size, line count, line width, whether truncated).
 *
 * Synchronous function: font must be ready before call (`await document.fonts.ready`), otherwise measured width.
 * Mismatch with actual rendered glyphs — this is the only common pitfall in canvas typography.
 */
export function renderQuoteCard(
    canvas: HTMLCanvasElement,
    input: QuoteCardInput,
    options: { scale?: number } = {},
): QuoteCardMetrics {
    const scale = options.scale ?? 1;
    canvas.width = QUOTE_CARD_WIDTH;
    canvas.height = QUOTE_CARD_HEIGHT;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("quote-card: cannot get a 2d context");

    const palette = readPalette(canvas);
    const quote = input.quote.trim();
    const title = input.title.trim();
    const author = input.author.trim();
    const kicker = (input.kicker ?? "QUOTE").trim();
    const site = (input.site ?? "marxchou.com").trim();

    ctx.save();
    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, QUOTE_CARD_WIDTH, QUOTE_CARD_HEIGHT);

    /* Base: paper color + top-right decorative circle + left accent bar */
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, QUOTE_CARD_WIDTH, QUOTE_CARD_HEIGHT);

    withAlpha(ctx, 0.07, (c) => {
        c.fillStyle = palette.accent;
        c.beginPath();
        c.arc(QUOTE_CARD_WIDTH - 24, 96, 196, 0, Math.PI * 2);
        c.fill();
    });

    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 0, PAD.bar, QUOTE_CARD_HEIGHT);

    /* Top bar: left site identity / right subtitle */
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = fontString(26, FONT_SANS, 700);
    ctx.letterSpacing = "1.6px";
    ctx.fillStyle = palette.accent;
    ctx.fillText(site, CONTENT_LEFT, PAD.top);

    ctx.textAlign = "right";
    ctx.font = fontString(20, FONT_SANS, 500);
    ctx.letterSpacing = "2.6px";
    ctx.fillStyle = palette.muted;
    ctx.fillText(kicker.toUpperCase(), CONTENT_RIGHT, PAD.top + 6);

    /* Top bar hairline */
    ctx.letterSpacing = "0px";
    ctx.fillStyle = palette.subtle;
    ctx.fillRect(CONTENT_LEFT, RULE_TOP, CONTENT_WIDTH, 1);

    /* Opening quote mark (decorative; semantics via canvas aria-label) */
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    /* Quote: font-size-adaptive body block */
    const available = FOOTER_RULE_TOP - QUOTE_TOP - BELOW_QUOTE;
    let size = QUOTE_SIZE_MAX;
    let wrapped = { lines: [""], widths: [0] };
    for (; size >= QUOTE_SIZE_MIN; size -= 2) {
        ctx.font = fontString(size, FONT_SERIF, 400);
        wrapped = wrapText(ctx, quote, CONTENT_WIDTH);
        if (wrapped.lines.length * size * QUOTE_LINE_HEIGHT <= available) break;
    }
    if (size < QUOTE_SIZE_MIN) size = QUOTE_SIZE_MIN;

    ctx.font = fontString(size, FONT_SERIF, 400);
    wrapped = wrapText(ctx, quote, CONTENT_WIDTH);

    const lineHeight = size * QUOTE_LINE_HEIGHT;
    const maxLines = Math.max(1, Math.floor(available / lineHeight));
    let truncated = false;
    if (wrapped.lines.length > maxLines) {
        truncated = true;
        wrapped.lines = wrapped.lines.slice(0, maxLines);
        const last = wrapped.lines[wrapped.lines.length - 1] ?? "";
        wrapped.lines[wrapped.lines.length - 1] =
            `${last.replace(/[\s\u3001\u3002\uFF0C\uFF0E,.\uFF1A:\uFF1B;\uFF01!\uFF1F?]*$/u, "")}…`;
        wrapped.widths = wrapped.lines.map((line) => ctx.measureText(line).width);
    }

    /**
     * Vertical centering: content area (top hairline to bottom hairline) contains quote mark + quote + divider + source
     * Entire block centered, shifted down at most `QUOTE_SHIFT_MAX` — short quotes won't leave large empty space in lower half of card
     * Only push down, never pull up: the gap between top hairline and quote mark is part of the layout
     */
    const blockHeight = wrapped.lines.length * lineHeight + BELOW_QUOTE - 60;
    const quoteTop =
        QUOTE_TOP +
        Math.min(
            QUOTE_SHIFT_MAX,
            Math.max(0, Math.round((FOOTER_RULE_TOP - 56 - (QUOTE_TOP + blockHeight)) / 2)),
        );

    withAlpha(ctx, 0.35, (c) => {
        c.fillStyle = palette.accent;
        c.font = fontString(132, FONT_SERIF, 400);
        c.fillText("“", CONTENT_LEFT - 6, quoteTop - 108);
    });

    // Quote mark is 132px, body is size — withAlpha changed font, must explicitly restore here
    // Otherwise body renders at quote mark size (measured 150px, overflows content area)
    ctx.font = fontString(size, FONT_SERIF, 400);
    ctx.fillStyle = palette.ink;
    ctx.letterSpacing = "0px";
    wrapped.lines.forEach((line, index) => {
        ctx.fillText(line, CONTENT_LEFT, quoteTop + index * lineHeight);
    });

    const quoteBottom = quoteTop + wrapped.lines.length * lineHeight;

    /* Accent divider */
    const dividerTop = quoteBottom + 60;
    ctx.fillStyle = palette.accent;
    ctx.fillRect(CONTENT_LEFT, dividerTop, 108, 10);

    /* Source (article title): max two lines, ellipsis overflow */
    ctx.font = fontString(TITLE_SIZE, FONT_SANS, 500);
    const titleWrapped = wrapText(ctx, `\u2014 \u300a${title}\u300b`, CONTENT_WIDTH);
    let titleLines = titleWrapped.lines.slice(0, TITLE_MAX_LINES);
    if (titleWrapped.lines.length > TITLE_MAX_LINES) {
        const last = titleLines[titleLines.length - 1] ?? "";
        titleLines[titleLines.length - 1] =
            `${last.replace(/[\s\u3001\u3002\uFF0C\uFF0E,.\uFF1A:\uFF1B;\uFF01!\uFF1F?]*$/u, "")}…`;
    }
    ctx.fillStyle = palette.muted;
    const titleTop = dividerTop + 10 + TITLE_MARGIN_TOP;
    titleLines.forEach((line, index) => {
        ctx.fillText(line, CONTENT_LEFT, titleTop + index * TITLE_SIZE * TITLE_LINE_HEIGHT);
    });

    /* Bottom bar: hairline + left byline / right brand */
    ctx.fillStyle = palette.subtle;
    ctx.fillRect(CONTENT_LEFT, FOOTER_RULE_TOP, CONTENT_WIDTH, 1);

    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = fontString(26, FONT_SANS, 600);
    ctx.fillStyle = palette.ink;
    ctx.fillText(author || site, CONTENT_LEFT, FOOTER_TEXT_TOP);

    ctx.textAlign = "right";
    ctx.font = fontString(20, FONT_SANS, 500);
    ctx.letterSpacing = "2.2px";
    ctx.fillStyle = palette.muted;
    ctx.fillText("1080 × 1440 · 3:4", CONTENT_RIGHT, FOOTER_TEXT_TOP + 6);
    ctx.letterSpacing = "0px";

    /* Bottom-right decorative dot — position matches poster (above bottom hairline) */
    withAlpha(ctx, 0.55, (c) => {
        c.fillStyle = palette.accent;
        c.beginPath();
        c.arc(CONTENT_RIGHT - 4, FOOTER_RULE_TOP - 34, 7, 0, Math.PI * 2);
        c.fill();
    });

    ctx.restore();

    const titleWidths = titleLines.map((line) => {
        ctx.save();
        ctx.font = fontString(TITLE_SIZE, FONT_SANS, 500);
        const width = ctx.measureText(line).width;
        ctx.restore();
        return width;
    });

    const maxLineWidth = Math.max(...wrapped.widths, 0);
    const bottom = Math.max(
        quoteBottom,
        titleTop + titleLines.length * TITLE_SIZE * TITLE_LINE_HEIGHT,
    );

    return {
        width: QUOTE_CARD_WIDTH,
        height: QUOTE_CARD_HEIGHT,
        theme: palette.theme,
        quote: {
            fontSize: size,
            lineHeight: lineHeight,
            lines: wrapped.lines,
            lineWidths: wrapped.widths,
            maxLineWidth: Math.round(maxLineWidth * 100) / 100,
            top: quoteTop,
            bottom: Math.round(quoteBottom),
        },
        title: {
            fontSize: TITLE_SIZE,
            lines: titleLines,
            maxLineWidth: Math.round(Math.max(...titleWidths, 0) * 100) / 100,
        },
        truncated,
        overflow: maxLineWidth > CONTENT_WIDTH + 1 || bottom > FOOTER_RULE_TOP - 8,
    };
}

/** canvas → PNG Blob. `toBlob` is async callback, wrapped in Promise; empty blob = failure */
export function quoteCardBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob && blob.type === "image/png" && blob.size > 0) resolve(blob);
            else reject(new Error("quote-card: toBlob produced no PNG"));
        }, "image/png");
    });
}

/* ───────────────────────── Demo page mount ───────────────────────── */

export const QUOTE_CARD_DOWNLOAD_NAME = "quote-card-1080x1440.png";

interface MountOptions {
    /** Fixed fixture: demo page stores copy in data-* attrs, script reads only */
    input?: QuoteCardInput;
}

/**
 * Wire demo page: read fixture → draw canvas → attach PNG to download link → update status line
 *
 * Runs only on pages with `[data-quote-card-root]` (currently only `/design/components/quote-card/`)
 * Other pages importing this code do nothing
 */
export function mountQuoteCard(options: MountOptions = {}): void {
    const root = document.querySelector<HTMLElement>("[data-quote-card-root]");
    if (!root || root.dataset.quoteMounted === "true") return;

    const canvas = root.querySelector<HTMLCanvasElement>("[data-quote-card]");
    if (!canvas) return;

    const generateButton = root.querySelector<HTMLButtonElement>("[data-quote-generate]");
    const downloadLink = root.querySelector<HTMLAnchorElement>("[data-quote-download]");
    const status = root.querySelector<HTMLElement>("[data-quote-status]");

    const input: QuoteCardInput = options.input ?? {
        quote: root.dataset.quote ?? "",
        title: root.dataset.title ?? "",
        author: root.dataset.author ?? "",
        kicker: root.dataset.kicker,
        site: root.dataset.site,
    };

    root.dataset.quoteMounted = "true";

    let objectUrl: string | null = null;

    const announce = (text: string, tone: "ok" | "error" = "ok") => {
        if (!status) return;
        status.textContent = text;
        status.dataset.tone = tone;
    };

    const generate = async (): Promise<void> => {
        root.dataset.quoteState = "busy";
        if (generateButton) generateButton.disabled = true;
        try {
            // Font not ready → wrong measured widths — wait for font, then measure, then draw
            await document.fonts.ready;

            const metrics = renderQuoteCard(canvas, input);
            canvas.dataset.quoteMetrics = JSON.stringify(metrics);
            canvas.dataset.quoteOverflow = String(metrics.overflow);
            canvas.dataset.quoteTruncated = String(metrics.truncated);
            // Monotonic render sequence number: e2e uses it to confirm "this render" completed (critical after theme switch)
            canvas.dataset.quoteRender = String(Number(canvas.dataset.quoteRender ?? "0") + 1);
            canvas.setAttribute(
                "aria-label",
                `Quote card: ${input.quote} — from "${input.title}", ${input.author}. ` +
                    `1080×1440, ${metrics.quote.lines.length} quote lines.`,
            );

            const blob = await quoteCardBlob(canvas);
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            objectUrl = URL.createObjectURL(blob);

            if (downloadLink) {
                downloadLink.href = objectUrl;
                downloadLink.setAttribute("download", QUOTE_CARD_DOWNLOAD_NAME);
                downloadLink.removeAttribute("aria-disabled");
                downloadLink.dataset.quoteReady = "true";
            }

            root.dataset.quoteState = "ready";
            announce(
                `Generated ${metrics.width} × ${metrics.height} (3:4) · ${metrics.quote.lines.length} quote lines / ` +
                    `${metrics.quote.fontSize}px · ${(blob.size / 1024).toFixed(0)} KB PNG`,
            );
        } catch (error) {
            root.dataset.quoteState = "error";
            announce(
                error instanceof Error
                    ? `Generation failed: ${error.message}`
                    : "Generation failed",
                "error",
            );
            throw error;
        } finally {
            if (generateButton) generateButton.disabled = false;
        }
    };

    root.addEventListener("click", (event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest("[data-quote-generate]")) {
            event.preventDefault();
            void generate();
        }
    });

    // Draw once on page load — demo first screen is final result, button only triggers redraw
    void generate();
}
