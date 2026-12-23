import { onPageReady } from "~/utils/page-lifecycle";

// Threshold via data attribute: `define:vars` forces script inline, but inline scripts cannot access imports,
// previously `onPageReady(...)` threw ReferenceError here, causing the entire back-to-top to fail.
// Unified event binding on document + AbortController: button may persist in layout or be replaced with <main>,
// abort then rebind on each page change — avoids duplicate triggers and binding to destroyed elements.
let controller: AbortController | null = null;

onPageReady(() => {
    controller?.abort();
    controller = new AbortController();

    const update = () => {
        const el = document.getElementById("back-to-top");
        if (!el) return;
        const threshold = Number(el.dataset.threshold ?? 300);
        el.classList.toggle("active", window.scrollY > threshold);
    };

    document.addEventListener("scroll", update, { passive: true, signal: controller.signal });
    document.addEventListener(
        "click",
        (event) => {
            const target = event.target as HTMLElement | null;
            if (!target?.closest("#back-to-top")) return;
            const prefersReduced =
                window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
            window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
        },
        { signal: controller.signal },
    );

    update();
});
