/**
 * 实体页的静态筛选（/projects/ /skills/ /devices/ 共用）
 * ------------------------------------------------------------------
 * 只改 `hidden`，不重排 DOM、不发请求、不改 URL —— 关闭 JS 时全部条目仍然可见，
 * 按钮退化成无动作的装饰，页面本身不残。
 *
 * DOM 契约（三页一致）：
 *   [data-filter-scope]            筛选作用域（缺省 = document）
 *   [data-entity-filter]           按钮组
 *     [data-filter-value]          选项值（`all` = 不筛）
 *   [data-filter-item]             可筛条目，`data-filter-tags` 为逗号分隔的标签
 *   [data-filter-section]          条目所在区块；筛空时整块隐藏
 *   [data-filter-count]            作用域内可见条目数的数字位
 *   [data-section-count]           当前区块内可见条目数的数字位
 *
 * 为什么是事件委托 + 全局只绑一次：站点用 swup 换页，`<script>` 会随新文档再执行，
 * 直接给按钮绑监听会让同一批按钮叠上第二份 handler（GalleryFilter 踩过同样的坑）。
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

/** 绑定一次 document 级委托；重复调用是 no-op。 */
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
