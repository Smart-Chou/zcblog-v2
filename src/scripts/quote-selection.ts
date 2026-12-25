/**
 * M7-3d-2 · Article text selection → quote card overlay (behavior)
 *
 * Module bootstrapped by `QuoteSelection.astro` inline bootstrap only after **first non-empty selection in article body**
 * Only after `import()`; the renderer `~/scripts/quote-card` runs one step later — only when clicked
Only loads when "Make quote card" is clicked. Therefore: *
 *  · Closed: 0 `[data-overlay]`, 0 quote-card requests
 *  · Selected: only this module + overlay base (~2KB gz)
 *  · Opened: renderer fetched
 *
 * Works only in article body: selection must be fully inside `#post-content .article-content`
 * Nav / TOC / comments / share bar / overlay selections all ignored
 *
 * Overlay open/close handled by `overlay.ts` ([data-overlay="quote"] marker, tab trap, scroll lock,
 * Esc, focus return); this module only handles "selection → copy → canvas → download" flow
 * and returns focus to selection's paragraph on close (closer to user's original position than toolbar button)
 */

import { open as openOverlay } from "./overlay";

/** Body container: aligned with MarkdownLayout's `#post-content > .article-content`. */
const BODY_SELECTOR = "#post-content .article-content";

/** Selection's block element: focus returned to it on close (tabindex=-1, not in tab order) */
const BLOCK_SELECTOR = "p, li, h2, h3, h4, h5, blockquote, pre, td, figcaption";

interface SelectionInfo {
    text: string;
    range: Range;
    block: HTMLElement;
}

interface Roots {
    root: HTMLElement;
    toolbar: HTMLElement;
    trigger: HTMLButtonElement;
    dialog: HTMLElement;
    canvas: HTMLCanvasElement;
    status: HTMLElement;
    download: HTMLAnchorElement;
}

let objectUrl: string | null = null;

function roots(): Roots | null {
    const root = document.querySelector<HTMLElement>("[data-quote-selection]");
    if (!root) return null;
    const toolbar = root.querySelector<HTMLElement>("[data-quote-toolbar]");
    const trigger = root.querySelector<HTMLButtonElement>('[data-quote-action="create"]');
    const dialog = root.querySelector<HTMLElement>("[data-quote-dialog]");
    const canvas = root.querySelector<HTMLCanvasElement>("[data-quote-canvas]");
    const status = root.querySelector<HTMLElement>("[data-quote-status]");
    const download = root.querySelector<HTMLAnchorElement>("[data-quote-download]");
    if (!toolbar || !trigger || !dialog || !canvas || !status || !download) return null;
    return { root, toolbar, trigger, dialog, canvas, status, download };
}

/** Current selection; invalid (empty / not in article) returns null */
function currentSelection(): SelectionInfo | null {
    const selection = document.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;

    const range = selection.getRangeAt(0);
    const body = document.querySelector(BODY_SELECTOR);
    if (!body) return null;
    if (!body.contains(range.commonAncestorContainer)) return null;

    const text = selection
        .toString()
        .replace(/[\s\u00a0]+/gu, " ")
        .trim();
    if (!text) return null;

    const start =
        range.startContainer instanceof HTMLElement
            ? range.startContainer
            : range.startContainer.parentElement;
    const block =
        start?.closest<HTMLElement>(BLOCK_SELECTOR) ?? (body instanceof HTMLElement ? body : null);
    if (!block) return null;

    return { text, range, block };
}

function hideToolbar(ui: Roots): void {
    ui.toolbar.hidden = true;
}

/**
 * Position toolbar near selection
 *
 * Default below last line (right-aligned), flips above first line only if no viewport space below
 * 8px horizontal margins, won't be clipped on narrow screens
 */
function showToolbar(ui: Roots, range: Range): void {
    const rects = Array.from(range.getClientRects()).filter(
        (rect) => rect.width > 1 && rect.height > 1,
    );
    if (rects.length === 0) {
        hideToolbar(ui);
        return;
    }

    ui.toolbar.hidden = false;
    const first = rects[0] as DOMRect;
    const last = rects[rects.length - 1] as DOMRect;
    const width = ui.toolbar.offsetWidth;
    const height = ui.toolbar.offsetHeight;
    const edge = 8;

    let top = last.bottom + 10;
    if (top + height > window.innerHeight - edge) top = first.top - height - 10;
    if (top < edge) top = Math.max(edge, last.bottom + 10 - height);

    let left = last.right - width;
    left = Math.min(Math.max(edge, left), Math.max(edge, window.innerWidth - width - edge));

    ui.toolbar.style.top = `${Math.round(top)}px`;
    ui.toolbar.style.left = `${Math.round(left)}px`;
}

function announce(ui: Roots, text: string, tone: "ok" | "error" = "ok"): void {
    ui.status.textContent = text;
    ui.status.dataset.tone = tone;
}

function resetDownload(ui: Roots): void {
    if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
    }
    ui.download.removeAttribute("href");
    ui.download.removeAttribute("download");
}

async function paint(ui: Roots, quote: string): Promise<void> {
    const title = ui.root.dataset.quoteTitle ?? "";
    const author = ui.root.dataset.quoteAuthor ?? "";
    const downloadName = ui.root.dataset.quoteDownloadName ?? "quote-card-1080x1440.png";

    ui.dialog.dataset.quoteState = "busy";
    announce(ui, ui.root.dataset.quotePending ?? "");

    try {
        const card = await import("~/scripts/quote-card");
        await document.fonts.ready;

        const metrics = card.renderQuoteCard(ui.canvas, { quote, title, author });
        ui.canvas.dataset.quoteMetrics = JSON.stringify(metrics);
        ui.canvas.dataset.quoteRender = String(Number(ui.canvas.dataset.quoteRender ?? "0") + 1);
        ui.canvas.setAttribute(
            "aria-label",
            `Quote card: ${quote} — from "${title}"${author ? `, ${author}` : ""}. ` +
                `1080 × 1440, ${metrics.quote.lines.length} lines.`,
        );

        const blob = await card.quoteCardBlob(ui.canvas);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(blob);
        ui.download.href = objectUrl;
        ui.download.setAttribute("download", downloadName);

        ui.dialog.dataset.quoteState = "ready";
        announce(
            ui,
            `Generated 1080 × 1440 · ${metrics.quote.lines.length} lines / ` +
                `${metrics.quote.fontSize}px · ${(blob.size / 1024).toFixed(0)} KB PNG`,
        );
    } catch (error) {
        ui.dialog.dataset.quoteState = "error";
        announce(
            ui,
            `Generation failed: ${error instanceof Error ? error.message : "unknown error"}`,
            "error",
        );
    }
}

/** Open overlay: clear selection first (toolbar collapses), then move focus to overlay. */
function openDialog(ui: Roots, info: SelectionInfo): void {
    hideToolbar(ui);
    document.getSelection()?.removeAllRanges();

    resetDownload(ui);
    ui.dialog.hidden = false;
    ui.dialog.removeAttribute("aria-hidden");
    ui.dialog.dataset.quoteState = "busy";

    // Focus return target: paragraph containing selection (tabindex=-1 keeps it out of Tab order but script-focusable).
    info.block.tabIndex = -1;
    openOverlay(ui.dialog, "quote", {
        returnTo: info.block,
        focus: ui.dialog.querySelector<HTMLElement>("[data-ovl-close]"),
        label: ui.root.querySelector<HTMLElement>("#quote-dialog-title")?.textContent?.trim(),
    });

    void paint(ui, info.text);
}

function closeDialog(ui: Roots): void {
    ui.dialog.hidden = true;
    ui.dialog.setAttribute("aria-hidden", "true");
    ui.dialog.dataset.quoteState = "idle";
    resetDownload(ui);
    announce(ui, ui.root.dataset.quotePending ?? "");
    document.getSelection()?.removeAllRanges();
    hideToolbar(ui);
}

/* ───────────────────────── Events ───────────────────────── */

let frame = 0;
/** Keep the toolbar when pointerdown lands inside it, so click actions are not lost to selectionchange. */
let holding = false;

/** Overlay close broadcast (Esc / scrim / close button) → module teardown. Re-bind after View Transition swaps DOM. */
function bindClose(): void {
    const ui = roots();
    if (!ui || ui.dialog.dataset.quoteCloseBound === "1") return;
    ui.dialog.dataset.quoteCloseBound = "1";
    ui.dialog.addEventListener("ovl:close", () => {
        const current = roots();
        if (current) closeDialog(current);
    });
}

function onSelectionChange(): void {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
        const ui = roots();
        if (!ui) return;
        bindClose();
        if (!ui.dialog.hidden) return; // Ignore page selection while overlay is open.
        if (holding) return;
        const info = currentSelection();
        if (info) showToolbar(ui, info.range);
        else hideToolbar(ui);
    });
}

function onPointerDown(event: Event): void {
    const ui = roots();
    if (!ui || ui.toolbar.hidden) return;
    const target = event.target as Node | null;
    if (!target) return;
    holding = ui.toolbar.contains(target);
    if (holding || ui.dialog.contains(target)) return;
    hideToolbar(ui);
}

function onPointerUp(): void {
    holding = false;
}

function onViewportChange(): void {
    const ui = roots();
    if (!ui || !ui.dialog.hidden) return;
    const info = currentSelection();
    if (info) {
        showToolbar(ui, info.range);
        return;
    }
    hideToolbar(ui);
}

function onClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const create = target.closest<HTMLElement>('[data-quote-action="create"]');
    if (!create) return;
    event.preventDefault();

    const ui = roots();
    if (!ui) return;
    const info = currentSelection();
    if (!info) {
        hideToolbar(ui);
        return;
    }
    openDialog(ui, info);
}

export function initQuoteSelection(): void {
    const guarded = window as unknown as { __quoteSelectionBound?: boolean };
    if (!roots()) return;

    if (guarded.__quoteSelectionBound) {
        // Event already on document; only add binding for new DOM and current selection once.
        bindClose();
        onSelectionChange();
        return;
    }
    guarded.__quoteSelectionBound = true;
    bindClose();

    document.addEventListener("selectionchange", onSelectionChange, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        const current = roots();
        if (current) hideToolbar(current);
    });
    window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
    window.addEventListener("resize", onViewportChange, { passive: true });
    document.addEventListener("astro:page-load", onSelectionChange);

    onSelectionChange();
}
