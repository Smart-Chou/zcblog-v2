/**
 * Cheat Sheet (Shortcuts / Gestures) — overlay base's **on-demand subtree** (M2-5 · O-01)
 *
 * Requested only when user presses `?` or clicks "Shortcuts / Gestures" in nav (`import()` at overlay.ts)
 * Therefore closed state = 0 requests; module produces no DOM; panel close → `root.remove()` returns to zero
 * Split rationale: base (overlay.ts) must keep <2KB gz behavior budget; copy table must not sit on critical path
 */

import { close, open } from "./overlay";

type Row = readonly [label: string, value: string, isKey: boolean];

const isApple = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

/** Close icon uses SVG instead of text "×": visible text would turn axe label-content-name-mismatch into incomplete */
const CLOSE_ICON =
    '<svg class="ovl__icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5 5 15M5 5l10 10"></path></svg>';

const COPY = {
    zh: {
        shortcuts: "键盘快捷键",
        gestures: "手势速查",
        close: "关闭",
        k1: "搜索",
        k2: "关闭弹层",
        k3: "打开本表",
        g1: "打开灯箱",
        g2: "上一张 / 下一张",
        g3: "缩放图片",
    },
    en: {
        shortcuts: "Keyboard shortcuts",
        gestures: "Gestures",
        close: "Close",
        k1: "Search",
        k2: "Close overlay",
        k3: "Open this sheet",
        g1: "Open lightbox",
        g2: "Previous / next",
        g3: "Zoom image",
    },
};

const SHEETS: Record<"shortcuts" | "gestures", Row[]> = {
    shortcuts: [
        ["k1", "mod+k", true],
        ["k2", "Esc", true],
        ["k3", "?", true],
    ],
    gestures: [
        ["g1", "点按", false],
        ["g2", "左右滑动", false],
        ["g3", "双指捏合", false],
    ],
};

export function render(name: "shortcuts" | "gestures", opener: HTMLElement): void {
    // Same interaction triggered by two entry points (base listener + page inline forward) each calling once → only open one panel
    if (document.querySelector(`[data-overlay="${name}"]`)) return;
    const en = (opener.dataset.ovlLocale ?? document.documentElement.lang).startsWith("en");
    const copy = en ? COPY.en : COPY.zh;
    // Keep chord in one <kbd> with a space between keys ("⌘ K"):
    // Splitting into single-char kbd gets flagged by axe "short text" heuristic as color-contrast incomplete (observed on kbd:nth-child(1))
    const keys = (value: string) =>
        `<kbd class="ovl__kbd">${value
            .split("+")
            .map((key) => (key === "mod" ? (isApple ? "⌘" : "Ctrl") : key))
            .join(" ")}</kbd>`;
    const rows = SHEETS[name]
        .map(
            ([label, value, isKey]) =>
                `<div class="ovl__row"><dt>${copy[label as keyof typeof copy]}</dt><dd>${
                    isKey ? keys(value) : value
                }</dd></div>`,
        )
        .join("");
    const root = document.createElement("div");
    root.className = `ovl ovl--${name}`;
    root.innerHTML =
        `<div class="ovl__scrim" data-ovl-close></div>` +
        `<section class="ovl__panel" tabindex="-1">` +
        `<h2 class="ovl__title" id="ovl-${name}-title">${copy[name]}</h2>` +
        `<button type="button" class="ovl__close" data-ovl-close aria-label="${copy.close}">${CLOSE_ICON}</button>` +
        `<dl class="ovl__rows">${rows}</dl></section>`;
    root.setAttribute("aria-labelledby", `ovl-${name}-title`);
    root.addEventListener("ovl:close", () => root.remove(), { once: true });
    document.body.appendChild(root);
    open(root, name, { returnTo: opener, focus: root.querySelector<HTMLElement>(".ovl__close") });
}

/* ───────────────── Friend link application dialog (M8-5c) ─────────────────
 *
 * Native `<dialog>`: Esc close, Tab focus trap, `::backdrop` all handled by browser
 * This module only adds three things the browser does not provide:
 *  1. Open / close + scroll lock (`[hidden]` explicitly hidden, see friends.css)
 *  2. Focus return: on close go back to triggering link (overlay base passive mode + local returnTo double safety)
 *  3. Copy: clipboard API → fallback "select text + visible copy", never silent
 * All via document-level delegation: swup page swap changes DOM but no rebind needed
 * Boundary: no token storage, no GitHub API calls — CTA just points to .github/ISSUE_TEMPLATE/friend-link.yml
 */

const FA = { dialog: "#friend-apply", opener: ".friends-gh", status: "[data-fa-status]" } as const;

const FA_COPY = {
    zh: {
        copied: "已复制",
        copiedAll: "已复制全部站点信息",
        failed: "复制失败：当前环境禁用剪贴板，文本已选中，请按 ⌘/Ctrl + C 手动复制。",
    },
    en: {
        copied: "Copied",
        copiedAll: "All site info copied",
        failed: "Copy failed — the clipboard is blocked here. The text is selected: press ⌘/Ctrl + C.",
    },
} as const;

/** Focus landing point after close; assigned only on open, cleared on close */
let faReturn: HTMLElement | null = null;

function faSay(dialog: HTMLElement, message: string, tone: "ok" | "error"): void {
    const status = dialog.querySelector<HTMLElement>(FA.status);
    if (!status) return;
    status.textContent = message;
    status.dataset.tone = tone;
}

async function faCopy(
    dialog: HTMLDialogElement,
    source: HTMLElement | null,
    text: string,
    okText: string,
): Promise<void> {
    const copy = FA_COPY[document.documentElement.lang.startsWith("en") ? "en" : "zh"];
    try {
        if (!navigator.clipboard?.writeText) throw new Error("clipboard-unavailable");
        await navigator.clipboard.writeText(text);
        faSay(dialog, okText || copy.copied, "ok");
        return;
    } catch {
        // Fallback: select source text, let user copy manually (selection failure also shows copy)
        if (source) {
            const selection = window.getSelection();
            const range = document.createRange();
            range.selectNodeContents(source);
            selection?.removeAllRanges();
            selection?.addRange(range);
        }
        faSay(dialog, copy.failed, "error");
    }
}

function faClose(dialog: HTMLDialogElement): void {
    if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
    }
    // Unified teardown: both Esc (native close) and button close land here
    dialog.setAttribute("hidden", "");
    if (dialog.hasAttribute("data-overlay")) close(dialog);
    document.documentElement.style.overflow = "";
    faReturn?.focus({ preventScroll: true });
    faReturn = null;
}

function faOpen(dialog: HTMLDialogElement, opener: HTMLElement): void {
    if (dialog.open) return;
    if (!dialog.dataset.faBound) {
        dialog.dataset.faBound = "1";
        // cancel (Esc) fires synchronously, close is a queued task: state must settle in the cancel frame,
        // otherwise "native dialog already invisible but data-overlay marker still attached" (race observed in e2e)
        dialog.addEventListener("cancel", () => faClose(dialog));
        dialog.addEventListener("close", () => faClose(dialog));
    }
    faReturn = opener;
    dialog.removeAttribute("hidden");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    // Lock scroll only on ≤640 (bottom sheet): scrollbar is an overlay there, locking does not change layout width;
    // On desktop locking html overflow makes scrollbar disappear → viewport widens +15px, centered card jumps (measured 441→448).
    if (window.matchMedia("(max-width: 640px)").matches) {
        document.documentElement.style.overflow = "hidden";
    }
    // Base passive: only handles markup / aria / focus return; Esc and focus trapping remain the native dialog's responsibility
    open(dialog, "friend-apply", { passive: true, returnTo: opener });
    dialog.querySelector<HTMLElement>("[data-fa-close]")?.focus({ preventScroll: true });
}

/** On first click, inline delegation opens immediately after `mountFriendApply()`, making up for the listener this event had already missed */
export function openFriendApply(opener: HTMLElement): void {
    const dialog = document.querySelector<HTMLDialogElement>(FA.dialog);
    if (!dialog) return;
    faOpen(dialog, opener);
}

/** Idempotent: bind events on first call; subsequent calls only backfill aria on new DOM (call again after swup page swaps) */
export function mountFriendApply(): void {
    document
        .querySelectorAll<HTMLElement>(FA.opener)
        .forEach((link) => link.setAttribute("aria-haspopup", "dialog"));

    const guarded = window as unknown as { __faBound?: boolean };
    if (guarded.__faBound) return;
    guarded.__faBound = true;

    document.addEventListener(
        "click",
        (event) => {
            const node = event.target as HTMLElement | null;
            const dialog = document.querySelector<HTMLDialogElement>(FA.dialog);
            if (!node || !dialog) return;

            // Close: button, or click on the dialog itself (= backdrop area; content layer is.fa__inner)
            if (node.closest("[data-fa-close]") || node === dialog) {
                event.preventDefault();
                faClose(dialog);
                return;
            }

            const opener = node.closest<HTMLElement>(FA.opener);
            if (opener) {
                event.preventDefault();
                faOpen(dialog, opener);
                return;
            }

            const field = node.closest<HTMLElement>("[data-fa-copy]");
            if (field) {
                const value =
                    field
                        .closest("[data-fa-field]")
                        ?.querySelector<HTMLElement>("[data-fa-value]") ?? null;
                const text = value?.textContent?.trim() ?? "";
                if (text) void faCopy(dialog, value, text, "");
                return;
            }

            if (node.closest("[data-fa-copy-all]")) {
                const lines = Array.from(dialog.querySelectorAll("[data-fa-field]"))
                    .map((row) => {
                        const label = row.querySelector("dt")?.textContent?.trim() ?? "";
                        const value =
                            row.querySelector("[data-fa-value]")?.textContent?.trim() ?? "";
                        return `${label}: ${value}`;
                    })
                    .filter(Boolean);
                if (!lines.length) return;
                const copy = FA_COPY[document.documentElement.lang.startsWith("en") ? "en" : "zh"];
                void faCopy(dialog, null, lines.join("\n"), copy.copiedAll);
            }
        },
        true,
    );
}
