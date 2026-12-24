/**
 * M7-4b · Article selection highlight + annotation toolbar (behavior)
 *
 * This module is lazy-loaded via `AnnotationLayer.astro`'s inline bootstrap on demand `import()`: when historical annotations exist,
 * or on first non-empty selection in the body. Data layer (`~/scripts/annotations.ts`) is only consumed,
 * The API is not changed at all.
 *
 * a few non-negotiable constraints:
 *  · **Body paragraphs only** (`<p>` inside `#post-content .article-content`): navigation, TOC,
 *  share bar, comments, toolbar's own selections are all ignored; cross-paragraph selections also ignored — one annotation
 *  must land in a single paragraph; cross-paragraph means the user intent isn't "highlight".
 *   · **No text mutation**: offsets are measured with `Range` from the paragraph start to the selection endpoints (UTF-16 code units, same
 *  `Selection` / `slice` same scope), render by only `extractContents()` then wrap with
 *  `<mark>`, no `replaceChildren`, no reflow of original text; links/emphasis/code blocks inside paragraph preserved as-is.
 *  · **Zero layout shift**: `<mark>` is inline, appearance (background + inset shadow) from
 *  `mark.annotation-mark`, does not touch padding/margin/font.
 *  · **Reversible**: when selection intersects existing annotation, same button becomes "Remove highlight"; click already highlighted
 *     clicking the highlighted text re-selects it and shows a cancel button (no direct deletion, to avoid accidental removal).
 */

import {
    getAnnotationStore,
    resolveSpan,
    spansOverlap,
    type AnnotationRecord,
} from "./annotations";

/** Body container: aligned with MarkdownLayout's `#post-content > .article-content`. */
const BODY_SELECTOR = "#post-content .article-content";
const LAYER_SELECTOR = "[data-annotation-layer]";
const TOOLBAR_SELECTOR = "[data-annotation-toolbar]";
const ACTION_SELECTOR = '[data-annotation-action="toggle"]';
const LABEL_SELECTOR = "[data-annotation-label]";
const STATUS_SELECTOR = "[data-annotation-status]";
const MARK_SELECTOR = "mark.annotation-mark";
/** Paragraphs only: headings, lists, and blockquotes are excluded from this path (inline marks inside `p` work normally). */
const BLOCK_SELECTOR = "p";

const GAP = 10;
const EDGE = 8;

interface Roots {
    root: HTMLElement;
    toolbar: HTMLElement;
    button: HTMLButtonElement;
    label: HTMLElement;
    status: HTMLElement | null;
}

/** A pending annotation action: computed from the selection, persisted on button click. */
interface Pending {
    block: HTMLElement;
    blockIndex: number;
    start: number;
    end: number;
    mode: "add" | "remove";
    ids: string[];
}

let pending: Pending | null = null;
/** Clicking a toolbar button makes the browser collapse the selection first: allow a short grace period instead of hiding the toolbar. */
let holdUntil = 0;
/** Keep the toolbar on pointerdown inside it, preventing selectionchange from hiding it before click. */
let holding = false;
let frame = 0;
let runs = 0;

/* ───────────────────────── DOM Positioning ───────────────────────── */

function roots(): Roots | null {
    const root = document.querySelector<HTMLElement>(LAYER_SELECTOR);
    if (!root) return null;
    const toolbar = root.querySelector<HTMLElement>(TOOLBAR_SELECTOR);
    const button = root.querySelector<HTMLButtonElement>(ACTION_SELECTOR);
    const label = root.querySelector<HTMLElement>(LABEL_SELECTOR);
    if (!toolbar || !button || !label) return null;
    return {
        root,
        toolbar,
        button,
        label,
        status: root.querySelector<HTMLElement>(STATUS_SELECTOR),
    };
}

function bodyRoot(): HTMLElement | null {
    return document.querySelector<HTMLElement>(BODY_SELECTOR);
}

function docIdOf(ui: Roots): string {
    return ui.root.dataset.annotationDoc ?? "";
}

function copy(ui: Roots, key: string): string {
    return ui.root.dataset[`annotationMsg${key}` as keyof DOMStringMap] ?? "";
}

function elementOf(node: Node | null): HTMLElement | null {
    if (!node) return null;
    return node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
}

function blocksOf(body: HTMLElement): HTMLElement[] {
    return Array.from(body.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
}

/** Offset inside paragraph text: measured from paragraph start to `(node, offset)`, in UTF-16 code units. */
function offsetIn(block: HTMLElement, node: Node, offset: number): number {
    const range = document.createRange();
    range.selectNodeContents(block);
    try {
        range.setEnd(node, offset);
    } catch {
        return -1;
    }
    return range.toString().length;
}

/* ───────────────────────── Selection → Annotation ───────────────────────── */

/**
 * The first range inside the current `Selection`.
 *
 * `Selection` existing does not imply a range: overlay/drawer open, after `removeAllRanges()`
 * `rangeCount` will be 0, then `getRangeAt(0)` throws `IndexSizeError`. `?.` only blocks `null`,
 * It doesn't guard against empty ranges — all read sites go through here uniformly (pageerror for H-13 / M7-4c).
 */
export function firstRange(selection: Selection | null): Range | null {
    if (!selection || selection.rangeCount === 0) return null;
    return selection.getRangeAt(0);
}

function currentSelection(ui: Roots): Pending | null {
    const selection = document.getSelection();
    const range = firstRange(selection);
    if (!selection || !range || selection.isCollapsed) return null;

    const body = bodyRoot();
    if (!body) return null;
    if (!body.contains(range.commonAncestorContainer)) return null;

    const block = elementOf(range.startContainer)?.closest<HTMLElement>(BLOCK_SELECTOR) ?? null;
    if (!block || !body.contains(block)) return null;
    // Cross-paragraph: one data record lives in a single paragraph; prefer no toolbar.
    if (elementOf(range.endContainer)?.closest<HTMLElement>(BLOCK_SELECTOR) !== block) return null;

    const text = block.textContent ?? "";
    let start = offsetIn(block, range.startContainer, range.startOffset);
    let end = offsetIn(block, range.endContainer, range.endOffset);
    if (start < 0 || end < 0 || end <= start) return null;

    // Trim whitespace at selection ends (common when whole paragraph selected); coordinates still map to original text.
    while (start < end && /\s/u.test(text[start] ?? "")) start += 1;
    while (end > start && /\s/u.test(text[end - 1] ?? "")) end -= 1;
    if (end <= start) return null;
    if (text.slice(start, end).trim().length === 0) return null;

    const blocks = blocksOf(body);
    const blockIndex = blocks.indexOf(block);
    if (blockIndex < 0) return null;

    const hits = getAnnotationStore()
        .list(docIdOf(ui))
        .filter(
            (record) =>
                record.blockIndex === blockIndex &&
                spansOverlap(record, { blockIndex, start, end }),
        );

    return {
        block,
        blockIndex,
        start,
        end,
        mode: hits.length > 0 ? "remove" : "add",
        ids: hits.map((record) => record.id),
    };
}

/* ───────────────────────── Rendering ───────────────────────── */

/** Flatten existing `<mark>` back to text (no adjacent element merge; `normalize()` handles text node coalescing). */
function unwrap(block: HTMLElement): void {
    const marks = Array.from(block.querySelectorAll(MARK_SELECTOR));
    if (marks.length === 0) return;
    for (const mark of marks) mark.replaceWith(...Array.from(mark.childNodes));
    block.normalize();
}

/**
 * Wrap `[start, end)` inside a paragraph into `<mark>`.
 *
 * Use `Range.extractContents()` instead of "split paragraph into plain text + reflow": inside the paragraph,
 * `<a>` / `<strong>` / `<code>` must remain intact inside `<mark>`; body structure must not change due to highlighting
 * Flattened. When the range spans elements, `extractContents()` automatically splits boundary nodes.
 */
function wrap(
    block: HTMLElement,
    record: AnnotationRecord,
    start: number,
    end: number,
    mode: string,
): boolean {
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let position = 0;
    let startNode: Text | null = null;
    let startOffset = 0;
    let endNode: Text | null = null;
    let endOffset = 0;

    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        const length = node.data.length;
        if (!startNode && start < position + length) {
            startNode = node;
            startOffset = start - position;
        }
        if (end <= position + length) {
            endNode = node;
            endOffset = end - position;
            break;
        }
        position += length;
    }

    if (!startNode || !endNode) return false;

    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);

    const mark = document.createElement("mark");
    mark.className = "annotation-mark";
    mark.dataset.annotationId = record.id;
    mark.dataset.annotationMode = mode;
    mark.append(range.extractContents());
    range.insertNode(mark);
    return true;
}

function render(ui: Roots): void {
    const body = bodyRoot();
    if (!body) return;

    const records = getAnnotationStore().list(docIdOf(ui));
    const blocks = blocksOf(body);
    for (const block of blocks) unwrap(block);

    const byBlock = new Map<number, AnnotationRecord[]>();
    for (const record of records) {
        const list = byBlock.get(record.blockIndex) ?? [];
        list.push(record);
        byBlock.set(record.blockIndex, list);
    }

    let painted = 0;
    for (const [index, list] of byBlock) {
        const block = blocks[index];
        if (!block) continue;
        const text = block.textContent ?? "";
        list.sort((a, b) => a.start - b.start);
        let cursor = 0;
        for (const record of list) {
            // On offset failure, relocate by unique citation hit; if multiple/zero hits, skip that entry,
            // Prefer drawing one fewer highlight over drawing highlights onto other sentences.
            const span = resolveSpan(text, record);
            if (!span || span.start < cursor) continue;
            if (wrap(block, record, span.start, span.end, span.mode)) {
                cursor = span.end;
                painted += 1;
            }
        }
    }

    ui.root.dataset.annotationCount = String(records.length);
    ui.root.dataset.annotationPainted = String(painted);
}

/* ───────────────────────── Toolbar ───────────────────────── */

function announce(ui: Roots, text: string): void {
    if (ui.status) ui.status.textContent = text;
}

function hide(ui: Roots): void {
    ui.toolbar.hidden = true;
    pending = null;
}

/**
 * Place the toolbar near the selection: by default flush **above** the first line, left-edge aligned; when there is no room above, flip around the selection
 * Below. When the quote card toolbar (default below, right-edge aligned) is also visible, offset by one more slot so the two toolbars
 * do not overlap.
 */
function place(ui: Roots, range: Range): void {
    const rects = Array.from(range.getClientRects()).filter(
        (rect) => rect.width > 1 && rect.height > 1,
    );
    if (rects.length === 0) {
        ui.root.dataset.annotationDebug = "norects";
        hide(ui);
        return;
    }

    ui.toolbar.hidden = false;
    const first = rects[0] as DOMRect;
    const last = rects[rects.length - 1] as DOMRect;
    const width = ui.toolbar.offsetWidth;
    const height = ui.toolbar.offsetHeight;

    let top = first.top - height - GAP;
    if (top < EDGE) top = last.bottom + GAP;

    const left = Math.min(
        Math.max(EDGE, first.left),
        Math.max(EDGE, window.innerWidth - width - EDGE),
    );

    const quote = document.querySelector<HTMLElement>("[data-quote-toolbar]");
    if (quote && !quote.hidden) {
        const box = quote.getBoundingClientRect();
        const overlaps =
            left < box.right + 4 &&
            left + width > box.left - 4 &&
            top < box.bottom + 4 &&
            top + height > box.top - 4;
        if (overlaps) top = box.top - height - GAP;
    }

    top = Math.min(Math.max(EDGE, top), Math.max(EDGE, window.innerHeight - height - EDGE));

    ui.toolbar.style.top = `${Math.round(top)}px`;
    ui.toolbar.style.left = `${Math.round(left)}px`;
}

function update(ui: Roots): void {
    const info = currentSelection(ui);
    if (!info) {
        ui.root.dataset.annotationDebug = "none";
        hide(ui);
        return;
    }
    const range = firstRange(document.getSelection());
    if (!range) {
        ui.root.dataset.annotationDebug = "norange";
        hide(ui);
        return;
    }

    pending = info;
    ui.root.dataset.annotationDebug = `${info.blockIndex}:${info.start}-${info.end}:${info.mode}`;
    ui.button.dataset.annotationMode = info.mode;
    ui.label.textContent =
        info.mode === "remove"
            ? (ui.root.dataset.annotationLabelRemove ?? "")
            : (ui.root.dataset.annotationLabelAdd ?? "");
    place(ui, range);
}

/* ───────────────────────── Actions ───────────────────────── */

function apply(ui: Roots): void {
    if (!pending) return;
    const store = getAnnotationStore();
    const docId = docIdOf(ui);

    if (pending.mode === "add") {
        const text = pending.block.textContent ?? "";
        const quote = text.slice(pending.start, pending.end);
        const result = store.add({
            docId,
            blockIndex: pending.blockIndex,
            start: pending.start,
            end: pending.end,
            quote,
            text,
        });
        announce(
            ui,
            result.ok
                ? result.duplicate
                    ? copy(ui, "Duplicate")
                    : copy(ui, "Added")
                : copy(ui, "Rejected"),
        );
    } else {
        const removed = pending.ids.filter((id) => store.remove(id)).length;
        announce(ui, removed > 0 ? copy(ui, "Removed") : copy(ui, "Idle"));
    }

    document.getSelection()?.removeAllRanges();
    holding = false;
    hide(ui);
    render(ui);
}

/** Click an already highlighted text span: reselect it, and the toolbar automatically switches to "Remove highlight" (does not delete directly). */
function selectMark(mark: HTMLElement): void {
    const range = document.createRange();
    range.selectNodeContents(mark);
    const selection = document.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
    // Programmatic selection doesn't immediately dispatch selectionchange in some browsers/headless environments; dispatch one here,
    // No user-visible difference (the toolbar should appear after this selection anyway).
    document.dispatchEvent(new Event("selectionchange"));
}

/* ───────────────────────── Events ───────────────────────── */

function onSelectionChange(): void {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
        const ui = roots();
        if (!ui) return;
        if (holding) return;
        update(ui);
    });
}

function onPointerDown(event: Event): void {
    const ui = roots();
    if (!ui || ui.toolbar.hidden) return;
    const target = event.target as Node | null;
    if (!target) return;
    // When clicking an existing highlight, don't hide the toolbar in the pointerdown phase, and don't let the browser
    // use default pointer behavior to collapse the mark Range about to be created.
    const element =
        target.nodeType === Node.ELEMENT_NODE ? (target as HTMLElement) : target.parentElement;
    if (element?.closest(MARK_SELECTOR)) {
        event.preventDefault();
        return;
    }
    holding = ui.toolbar.contains(target);
    if (!holding) hide(ui);
}

function onPointerUp(): void {
    holding = false;
}

function onClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (target.closest(ACTION_SELECTOR)) {
        event.preventDefault();
        const ui = roots();
        if (ui) apply(ui);
        return;
    }

    const mark = target.closest<HTMLElement>(MARK_SELECTOR);
    if (!mark) return;
    const selection = document.getSelection();
    if (selection && !selection.isCollapsed) return; // Drag-select in progress; don't hijack it.
    // When clicking highlighted text, the browser's default click behavior collapses the newly created Range to a caret;
    // Only after preventing the default behavior and selecting the mark can the toolbar reliably remain on 'Remove highlight'.
    event.preventDefault();
    selectMark(mark);
}

function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    const ui = roots();
    if (ui) hide(ui);
}

function onViewportChange(): void {
    const ui = roots();
    if (!ui) return;
    // On scroll, the selection remains valid: re-anchor the toolbar to the selection instead of dismissing it outright.
    // This prevents programmatic scrolling from mistakenly collapsing the toolbar and matches 'where the selection is, the toolbar is there'.
    const info = currentSelection(ui);
    const range = firstRange(document.getSelection());
    if (info && range) {
        pending = info;
        place(ui, range);
        return;
    }
    hide(ui);
}

export function initAnnotationLayer(): void {
    const ui = roots();
    if (!ui) return;

    const guarded = window as unknown as { __annotationLayerBound?: boolean };
    if (!guarded.__annotationLayerBound) {
        guarded.__annotationLayerBound = true;
        document.addEventListener("selectionchange", onSelectionChange, { passive: true });
        document.addEventListener("pointerdown", onPointerDown, true);
        document.addEventListener("pointerup", onPointerUp, true);
        document.addEventListener("click", onClick);
        document.addEventListener("keydown", onKeyDown);
        window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
        window.addEventListener("resize", onViewportChange, { passive: true });
        document.addEventListener("astro:page-load", onPageLoad);
    }

    render(ui);
    // The module usually loads via import after a selection already exists; that selectionchange event
    // already fired — recompute once on initialization; otherwise the toolbar won't appear on the first selection.
    onSelectionChange();
    // The HUD is a second presentation layer for the same annotation data: loaded on demand with the highlight layer, avoiding loading it on every article page
    // It adds ~0.6 KB gzip of bootstrap to the initial view.
    void import("~/scripts/annotation-hud").then((mod) => mod.initAnnotationHud());
}

function onPageLoad(): void {
    const ui = roots();
    if (!ui) return;
    render(ui);
    onSelectionChange();
    void import("~/scripts/annotation-hud").then((mod) => mod.initAnnotationHud());
}
