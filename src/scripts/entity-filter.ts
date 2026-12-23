/**
 * Static filtering on entity pages (/projects/ /skills/ /devices/ shared)
 * ------------------------------------------------------------------
 * Only mutates `hidden`; no DOM reorder, no network requests, no URL changes — all entries remain visible when JS is disabled,
 * buttons degrade to non-functional decoration; page itself remains intact.
 *
 * DOM contract (three pages consistent):
 *  [data-filter-scope] filter scope (default = document)
 *  [data-entity-filter] button group
 *  [data-filter-value] option value (`all` = no filter)
 *  [data-filter-item] filterable item, `data-filter-tags` is comma-separated tags
 *  [data-filter-section] section containing items; hide entire block when filter empty
 *  [data-filter-count] digit slot for visible item count in scope
 *  [data-section-count] digit slot for visible item count in current section
 *
 * Why event delegation + single global bind: site uses swup for page transitions, `<script>` re-runs on new document,
 * binding directly to buttons would stack a second handler on the same button set (GalleryFilter hit the same pitfall).
 */

declare global {
    interface Window {
        __entityFilterBound?: boolean;
    }
}

function apply(root: HTMLElement, value: string): void {
    const scope = root.closest<HTMLElement>("[data-filter-scope]") ?? document;
    const items = Array.from(scope.querySelectorAll<HTMLElement>("[data-filter-item]"));
    let visible = 0;

    for (const item of items) {
        const tags = (item.dataset.filterTags ?? "").split(",");
        const show = value === "all" || tags.includes(value);
        item.hidden = !show;
        if (show) visible += 1;
    }

    for (const section of scope.querySelectorAll<HTMLElement>("[data-filter-section]")) {
        const sectionItems = Array.from(
            section.querySelectorAll<HTMLElement>("[data-filter-item]"),
        );
        const sectionVisible = sectionItems.filter((item) => !item.hidden).length;
        section.hidden = sectionItems.length > 0 && sectionVisible === 0;
        for (const slot of section.querySelectorAll<HTMLElement>("[data-section-count]")) {
            slot.textContent = String(sectionVisible);
        }
    }

    for (const button of root.querySelectorAll<HTMLButtonElement>("[data-filter-value]")) {
        const active = button.dataset.filterValue === value;
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("is-active", active);
    }

    for (const slot of scope.querySelectorAll<HTMLElement>("[data-filter-count]")) {
        slot.textContent = String(visible);
    }
}

/** Bind once at document level delegation; repeated calls are no-op. */
export function initEntityFilter(): void {
    if (window.__entityFilterBound) return;
    window.__entityFilterBound = true;

    document.addEventListener("click", (event) => {
        const target = event.target as HTMLElement | null;
        const button = target?.closest<HTMLButtonElement>(
            "[data-entity-filter] [data-filter-value]",
        );
        if (!button) return;
        const root = button.closest<HTMLElement>("[data-entity-filter]");
        if (!root) return;
        apply(root, button.dataset.filterValue ?? "all");
    });
}
