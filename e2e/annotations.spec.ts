import { test, expect, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-4a · Annotation data layer + highlight rendering foundation
 *
 * This card does not hook article text selection, so all criteria land in two places:
 *  A. **Data layer** (`src/scripts/annotations.ts`, pure logic, no DOM dependency) — via demo page
 *  exposed `window.__annotations` called directly: offset/reposition, blank & out-of-bounds reject, overlap reject,
 *  duplicate dedup, cap, corrupt JSON & legacy version self-healing cleanup, cross-refresh read/write/delete;
 *  B. **Demo page** (`/design/components/annotations/`) — click button add highlight → `<mark>` appears,
 *  text exact no more no less, paragraph height unchanged (zero layout shift), persists after refresh, visible in dark mode,
 *  clear returns to zero; page 0 third-party requests, 390/1440 no horizontal overflow, axe serious/critical = 0.
 *
 * Screenshots (docs/_reviews/annotations/screens) are skipped by default; only `ANNOTATIONS_SHOTS=1` is persisted.
 */

const PAGE_PATH = "/design/components/annotations/";
const STORAGE_KEY = "zcblog:annotations:v1";
const DEMO_DOC_ID = "design/components/annotations";

const AXE_SOURCE = readFileSync(
    path.join(process.cwd(), "node_modules/axe-core/axe.min.js"),
    "utf8",
);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/* Demo page fixture paragraph 1 (same source as BLOCKS[0] in annotations.astro).
   Used only as "text not modified" expected value, not involved in position calculation — positioning done by page itself. */
const BLOCK0_PREFIX = "Treat an annotation as a conversation";
const PRESET_QUOTES = [
    "Treat an annotation as a conversation",
    "Local-first, therefore",
    "the paragraphs you wrote teach you where to stop",
];

async function open(page: Page): Promise<void> {
    await page.goto(PAGE_PATH, { waitUntil: "load" });
    await page.waitForFunction(() =>
        Boolean((window as { __annotations?: unknown }).__annotations),
    );
}

async function setTheme(page: Page, theme: Theme): Promise<void> {
    await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

async function addPreset(page: Page, index: number): Promise<void> {
    await page.locator("[data-annotation-add]").nth(index).click();
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-state",
        "ready",
    );
}

async function axe(page: Page): Promise<{ serious: number; total: number; detail: unknown[] }> {
    await page.addScriptTag({ content: AXE_SOURCE });
    return page.evaluate(
        async ([tags]) => {
            const result = await (window as unknown as { axe: { run: Function } }).axe.run(
                document,
                {
                    runOnly: { type: "tag", values: tags },
                },
            );
            const serious = result.violations.filter(
                (v: { impact?: string }) => v.impact === "serious" || v.impact === "critical",
            );
            return {
                serious: serious.length,
                total: result.violations.length,
                detail: result.violations.map(
                    (v: { id: string; impact?: string; nodes: Array<{ target: unknown }> }) => ({
                        id: v.id,
                        impact: v.impact,
                        nodes: v.nodes.length,
                        targets: v.nodes.map((n) => n.target),
                    }),
                ),
            };
        },
        [TAGS],
    );
}

/* ═════════════ A. Data Layer ═════════════ */

test("Data layer: offset falls back to source text; out-of-bounds/empty ranges rejected; overlap detection isolated by paragraph", async ({
    page,
}) => {
    await open(page);
    const out = await page.evaluate((key) => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        const text = a.texts[0] as string;
        const start = text.indexOf("annotation as a conversation");
        const end = start + "annotation as a conversation".length;

        return {
            key: a.store.key as string,
            schemaVersion: a.ANNOTATIONS_SCHEMA_VERSION as number,
            storageKey: key,
            slice: a.sliceQuote(text, start, end),
            sliceOutOfRange: a.sliceQuote(text, 0, text.length + 5),
            sliceReversed: a.sliceQuote(text, end, start),
            validSpan: a.isValidSpan(start, end, text.length),
            invalidOverflow: a.isValidSpan(0, text.length + 1, text.length),
            invalidZero: a.isValidSpan(start, start),
            invalidFraction: a.isValidSpan(0.5, 2),
            blank: a.isBlankText("  \n "),
            notBlank: a.isBlankText("note"),
            overlapSameBlock: a.spansOverlap(
                { blockIndex: 0, start: 2, end: 8 },
                { blockIndex: 0, start: 6, end: 9 },
            ),
            touchOnly: a.spansOverlap(
                { blockIndex: 0, start: 2, end: 6 },
                { blockIndex: 0, start: 6, end: 9 },
            ),
            otherBlock: a.spansOverlap(
                { blockIndex: 0, start: 2, end: 8 },
                { blockIndex: 1, start: 2, end: 8 },
            ),
            findFirst: a.findQuoteOffset("a-note-b-note-c", "note"),
            findSecond: a.findQuoteOffset("a-note-b-note-c", "note", 1),
            findMissing: a.findQuoteOffset(text, "a sentence that is not there"),
            findThird: a.findQuoteOffset("a-note-b-note-c", "note", 2),
        };
    }, STORAGE_KEY);

    expect(out.key).toBe(STORAGE_KEY);
    expect(out.schemaVersion).toBe(1);
    expect(out.key).toBe(out.storageKey);
    expect(out.slice).toBe("annotation as a conversation");
    expect(out.sliceOutOfRange).toBe("");
    expect(out.sliceReversed).toBe("");
    expect(out.validSpan).toBe(true);
    expect(out.invalidOverflow).toBe(false);
    expect(out.invalidZero).toBe(false);
    expect(out.invalidFraction).toBe(false);
    expect(out.blank).toBe(true);
    expect(out.notBlank).toBe(false);
    expect(out.overlapSameBlock).toBe(true);
    expect(out.touchOnly).toBe(false);
    expect(out.otherBlock).toBe(false);
    expect(out.findFirst).toBeGreaterThan(0);
    expect(out.findSecond).toBeGreaterThan(out.findFirst);
    expect(out.findMissing).toBe(-1);
});

test("Data layer: same-paragraph offset stable; relocation only when citation uniquely matches", async ({
    page,
}) => {
    await open(page);
    const out = await page.evaluate(() => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        const text = a.texts[1] as string;
        const quote = "annotations land in your own browser first";
        const start = text.indexOf(quote);

        const exact = a.resolveSpan(text, { start, end: start + quote.length, quote });
        // Paragraph inserted before body → old offset invalid, recalculated via unique citation match
        const shifted = `(an inserted sentence.)${text}`;
        const relocated = a.resolveSpan(shifted, { start, end: start + quote.length, quote });
        // Citation appears twice in paragraph → no guess, directly mark lost
        const twice = `${text} (again: ${quote})`;
        const ambiguous = a.resolveSpan(twice, { start: 0, end: quote.length, quote });
        // Citation deleted → lost
        const removed = a.resolveSpan(text.split(quote).join("say it later"), {
            start,
            end: start + quote.length,
            quote,
        });

        return { start, exact, relocated, ambiguous, removed };
    });

    expect(out.start).toBeGreaterThan(-1);
    expect(out.exact).toEqual({
        start: out.start,
        end: out.start + "annotations land in your own browser first".length,
        mode: "exact",
    });
    expect(out.relocated.mode).toBe("relocated");
    expect(out.relocated.start).toBe(out.start + "(an inserted sentence.)".length);
    expect(out.ambiguous).toBeNull();
    expect(out.removed).toBeNull();
});

test("Data layer: blank/zero-length/out-of-bounds/citation mismatch/overlap not persisted; duplicate writes deduplicated", async ({
    page,
}) => {
    await open(page);
    const out = await page.evaluate((docId) => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        const store = a.store;
        store.clear(docId);

        const text = a.texts[0] as string;
        const padded = "   leading blanks";
        const quote = "Treat an annotation as a conversation";
        const start = text.indexOf(quote);

        const results = {
            blank: store.add({
                docId,
                blockIndex: 0,
                start: 0,
                end: 3,
                text: padded,
                quote: "   ",
            }),
            zero: store.add({ docId, blockIndex: 0, start: 5, end: 5, quote: "" }),
            reversed: store.add({ docId, blockIndex: 0, start: 9, end: 4, text }),
            overflow: store.add({
                docId,
                blockIndex: 0,
                start: text.length - 2,
                end: text.length + 6,
                text,
            }),
            mismatch: store.add({
                docId,
                blockIndex: 0,
                start,
                end: start + quote.length,
                quote: "a quote that does not match",
                text,
            }),
            noTarget: store.add({ docId: "", blockIndex: 0, start: 0, end: 3, quote: "abc" }),
        };

        const first = store.add({
            docId,
            blockIndex: 0,
            start,
            end: start + quote.length,
            quote,
            text,
        });
        const duplicate = store.add({
            docId,
            blockIndex: 0,
            start,
            end: start + quote.length,
            quote,
            text,
        });
        const overlapLeft = store.add({
            docId,
            blockIndex: 0,
            start,
            end: start + 3,
            quote: text.slice(start, start + 3),
            text,
        });
        const overlapRight = store.add({
            docId,
            blockIndex: 0,
            start: start + 2,
            end: start + 10,
            quote: text.slice(start + 2, start + 10),
            text,
        });
        const adjacent = store.add({
            docId,
            blockIndex: 0,
            start: start + quote.length,
            end: start + quote.length + 3,
            quote: text.slice(start + quote.length, start + quote.length + 3),
            text,
        });
        // Same offset in another paragraph not considered overlap
        const otherBlock = store.add({
            docId,
            blockIndex: 1,
            start,
            end: start + 3,
            quote: (a.texts[1] as string).slice(start, start + 3),
            text: a.texts[1] as string,
        });

        const records = store.list(docId);
        return {
            results,
            first: { ok: first.ok, id: first.record?.id, quote: first.record?.quote },
            duplicate: {
                ok: duplicate.ok,
                duplicate: duplicate.duplicate === true,
                id: duplicate.record?.id,
            },
            overlapLeft: overlapLeft.reason,
            overlapRight: overlapRight.reason,
            adjacent: { ok: adjacent.ok, reason: adjacent.reason },
            otherBlock: { ok: otherBlock.ok, reason: otherBlock.reason },
            count: records.length,
            ids: records.map((r: { id: string }) => r.id),
            sorted: records.every(
                (r: { blockIndex: number }, i: number) =>
                    i === 0 || records[i - 1].blockIndex <= r.blockIndex,
            ),
        };
    }, DEMO_DOC_ID);

    expect(out.results.blank.reason).toBe("blank");
    expect(out.results.zero.reason).toBe("invalid-span");
    expect(out.results.reversed.reason).toBe("invalid-span");
    expect(out.results.overflow.reason).toBe("overflow");
    expect(out.results.mismatch.reason).toBe("quote-mismatch");
    expect(out.results.noTarget.reason).toBe("invalid-target");

    expect(out.first.ok).toBe(true);
    expect(out.first.quote).toBe("Treat an annotation as a conversation");
    expect(out.duplicate.duplicate).toBe(true);
    expect(out.duplicate.id).toBe(out.first.id);
    expect(out.overlapLeft).toBe("overlap");
    expect(out.overlapRight).toBe("overlap");
    expect(out.adjacent.ok).toBe(true);
    expect(out.otherBlock.ok).toBe(true);
    // Only 3 actually written: first paragraph 1 + adjacent 1 + second paragraph 1
    expect(out.count).toBe(3);
    expect(out.sorted).toBe(true);
});

test("Data layer: per-article limit applies; exceeding returns limit and does not write the N+1th entry", async ({
    page,
}) => {
    await open(page);
    const out = await page.evaluate(() => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        const cells = new Map<string, string>();
        const storage = {
            getItem: (key: string) => cells.get(key) ?? null,
            setItem: (key: string, value: string) => void cells.set(key, value),
            removeItem: (key: string) => void cells.delete(key),
        };
        const store = a.createAnnotationStore({ storage, max: 2, key: "zcblog:annotations:test" });
        const text = "abcdefghij";

        const first = store.add({ docId: "d", blockIndex: 0, start: 0, end: 2, text });
        const second = store.add({ docId: "d", blockIndex: 1, start: 0, end: 2, text });
        const third = store.add({ docId: "d", blockIndex: 2, start: 0, end: 2, text });
        const otherDoc = store.add({ docId: "e", blockIndex: 0, start: 0, end: 2, text });

        return {
            max: a.ANNOTATIONS_MAX_PER_DOC,
            first: first.ok,
            second: second.ok,
            third: { ok: third.ok, reason: third.reason },
            otherDoc: otherDoc.ok,
            countD: store.list("d").length,
            countE: store.list("e").length,
            raw: cells.get("zcblog:annotations:test") ?? "",
        };
    });

    expect(out.max).toBe(200);
    expect(out.first).toBe(true);
    expect(out.second).toBe(true);
    expect(out.third).toEqual({ ok: false, reason: "limit" });
    expect(out.otherDoc).toBe(true);
    expect(out.countD).toBe(2);
    expect(out.countE).toBe(1);
    const envelope = JSON.parse(out.raw);
    expect(envelope.version).toBe(1);
    expect(envelope.schema).toBe("zcblog.annotations");
});

test("Data layer: add → persists after refresh; after remove/clear not present after refresh", async ({
    page,
}) => {
    await open(page);
    const seeded = await page.evaluate((docId) => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        const text = a.texts[0] as string;
        const quote = "The underline is not the goal";
        const start = text.indexOf(quote);
        const added = a.store.add({
            docId,
            blockIndex: 0,
            start,
            end: start + quote.length,
            quote,
            text,
        });
        return { id: added.record?.id, count: a.store.list(docId).length };
    }, DEMO_DOC_ID);
    expect(seeded.count).toBe(1);

    await page.reload({ waitUntil: "load" });
    const afterReload = await page.evaluate((docId) => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        return { count: a.store.list(docId).length, quote: a.store.list(docId)[0]?.quote };
    }, DEMO_DOC_ID);
    expect(afterReload).toEqual({ count: 1, quote: "The underline is not the goal" });
    await expect(page.locator("mark.annotation-mark")).toHaveCount(1);

    const removed = await page.evaluate(
        ([docId, id]) => {
            const a = (window as unknown as { __annotations: any }).__annotations;
            return {
                removed: a.store.remove(id as string),
                count: a.store.list(docId as string).length,
            };
        },
        [DEMO_DOC_ID, seeded.id as string],
    );
    expect(removed).toEqual({ removed: true, count: 0 });

    await page.reload({ waitUntil: "load" });
    await expect(page.locator("mark.annotation-mark")).toHaveCount(0);
    const afterRemoveReload = await page.evaluate((docId) => {
        const a = (window as unknown as { __annotations: any }).__annotations;
        return a.store.list(docId).length;
    }, DEMO_DOC_ID);
    expect(afterRemoveReload).toBe(0);
});

test("Data layer: corrupted JSON / old version / bad envelope → safely ignore and clear key", async ({
    page,
}) => {
    await open(page);

    const corrupt = await page.evaluate((key) => {
        localStorage.setItem(key, "{ this is not JSON");
        const a = (window as unknown as { __annotations: any }).__annotations;
        return { count: a.store.list().length, raw: localStorage.getItem(key) };
    }, STORAGE_KEY);
    expect(corrupt.count).toBe(0);
    expect(corrupt.raw).toBeNull();

    const oldVersion = await page.evaluate((key) => {
        localStorage.setItem(
            key,
            JSON.stringify({ schema: "zcblog.annotations", version: 0, records: [{ id: "x" }] }),
        );
        const a = (window as unknown as { __annotations: any }).__annotations;
        return { count: a.store.list().length, raw: localStorage.getItem(key) };
    }, STORAGE_KEY);
    expect(oldVersion.count).toBe(0);
    expect(oldVersion.raw).toBeNull();

    const foreignShape = await page.evaluate((key) => {
        // Another site/another feature placed a raw array under the same key: unrecognizable → clear
        localStorage.setItem(key, JSON.stringify([{ id: "y", docId: "z" }]));
        const a = (window as unknown as { __annotations: any }).__annotations;
        return { count: a.store.list().length, raw: localStorage.getItem(key) };
    }, STORAGE_KEY);
    expect(foreignShape.count).toBe(0);
    expect(foreignShape.raw).toBeNull();

    const legacyCleaned = await page.evaluate((key) => {
        localStorage.setItem("zcblog:annotations", JSON.stringify({ old: true }));
        localStorage.setItem("zcblog:annotations:v0", JSON.stringify({ old: true }));
        const a = (window as unknown as { __annotations: any }).__annotations;
        a.store.list();
        return {
            unversioned: localStorage.getItem("zcblog:annotations"),
            v0: localStorage.getItem("zcblog:annotations:v0"),
            current: localStorage.getItem(key),
        };
    }, STORAGE_KEY);
    expect(legacyCleaned.unversioned).toBeNull();
    expect(legacyCleaned.v0).toBeNull();
    expect(legacyCleaned.current).toBeNull();

    // Bad record mixed in valid envelope: filtered, and self-healed write back leaving only the valid one
    const healed = await page.evaluate(
        ([key, docId, quote]) => {
            const a = (window as unknown as { __annotations: any }).__annotations;
            const text = a.texts[0] as string;
            const start = text.indexOf(quote as string);
            const good = {
                id: `${docId}#0:${start}-${start + 2}`,
                docId,
                blockIndex: 0,
                start,
                end: start + 2,
                quote: (quote as string).slice(0, 2),
                createdAt: 1,
            };
            localStorage.setItem(
                key as string,
                JSON.stringify({
                    schema: "zcblog.annotations",
                    version: 1,
                    updatedAt: 1,
                    records: [
                        good,
                        { id: "broken" },
                        null,
                        { ...good, id: "wrong-length", end: good.end + 5 },
                    ],
                }),
            );
            const records = a.store.list(docId as string);
            return {
                count: records.length,
                ids: records.map((r: { id: string }) => r.id),
                expectedId: good.id,
                raw: localStorage.getItem(key as string),
            };
        },
        [STORAGE_KEY, DEMO_DOC_ID, BLOCK0_PREFIX],
    );
    expect(healed.count).toBe(1);
    expect(healed.ids).toEqual([healed.expectedId]);
    expect(JSON.parse(healed.raw ?? "{}").records).toHaveLength(1);
});

/* ════════════ B. Demo Page ════════════ */

test("Demo page: add highlight → mark appears, text unchanged, paragraph height unchanged; duplicates deduplicated, overlaps rejected", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);

    const block = page.locator('[data-annotation-block="0"]');
    const textBefore = await block.evaluate((el) => el.textContent);
    const heightBefore = await block.evaluate((el) => el.getBoundingClientRect().height);

    await addPreset(page, 0);
    await expect(page.locator("mark.annotation-mark")).toHaveCount(1);
    await expect(block.locator("mark.annotation-mark")).toHaveText(PRESET_QUOTES[0]);
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-count",
        "1",
    );
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-last",
        "added",
    );

    // Highlight wraps only mark: text not a character more, not a character less
    expect(await block.evaluate((el) => el.textContent)).toBe(textBefore);
    // Zero layout shift: same characters, same line height, paragraph height must be identical
    expect(await block.evaluate((el) => el.getBoundingClientRect().height)).toBe(heightBefore);
    // Not expanded by padding/margin, only background color and inset shadow
    const markBox = await page
        .locator("mark.annotation-mark")
        .first()
        .evaluate((el) => {
            const style = getComputedStyle(el);
            return {
                padding: [
                    style.paddingTop,
                    style.paddingRight,
                    style.paddingBottom,
                    style.paddingLeft,
                ].join(" "),
                margin: [
                    style.marginTop,
                    style.marginRight,
                    style.marginBottom,
                    style.marginLeft,
                ].join(" "),
                display: style.display,
            };
        });
    expect(markBox.padding).toBe("0px 0px 0px 0px");
    expect(markBox.margin).toBe("0px 0px 0px 0px");

    // Duplicate same entry → deduplicated, not added
    await addPreset(page, 3);
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-last",
        "duplicate",
    );
    await expect(page.locator("mark.annotation-mark")).toHaveCount(1);

    // Intentional overlap → rejected, mark count unchanged
    await addPreset(page, 4);
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-last",
        "overlap",
    );
    await expect(page.locator("mark.annotation-mark")).toHaveCount(1);
    await expect(page.locator("[data-annotation-status]")).toHaveAttribute("data-tone", "warn");

    // Add another to second paragraph → both present, each in correct paragraph
    await addPreset(page, 1);
    await expect(page.locator("mark.annotation-mark")).toHaveCount(2);
    await expect(page.locator('[data-annotation-block="1"] mark.annotation-mark')).toHaveText(
        PRESET_QUOTES[1],
    );

    // Persists after refresh (both data and render layers verified)
    await page.reload({ waitUntil: "load" });
    await expect(page.locator("mark.annotation-mark")).toHaveCount(2);
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-count",
        "2",
    );
    await expect(page.locator('[data-annotation-block="1"] mark.annotation-mark')).toHaveText(
        PRESET_QUOTES[1],
    );

    // Clear → reset to zero, with no residual records in storage
    await page.locator("[data-annotation-clear]").click();
    await expect(page.locator("mark.annotation-mark")).toHaveCount(0);
    await expect(page.locator("[data-annotation-demo]")).toHaveAttribute(
        "data-annotation-last",
        "cleared",
    );
    const storedAfterClear = await page.evaluate((key) => {
        const raw = localStorage.getItem(key);
        return raw === null ? [] : (JSON.parse(raw).records as unknown[]);
    }, STORAGE_KEY);
    expect(storedAfterClear).toEqual([]);
});

for (const theme of THEMES) {
    test(`Demo page @${theme}: clearly visible, opaque, and distinguishable in light/dark modes`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await open(page);
        await addPreset(page, 0);
        await setTheme(page, theme);

        const sample = await page
            .locator("mark.annotation-mark")
            .first()
            .evaluate((el) => {
                const style = getComputedStyle(el);
                return {
                    background: style.backgroundColor,
                    shadow: style.boxShadow,
                    color: style.color,
                };
            });
        expect(sample.background).not.toBe("rgba(0, 0, 0, 0)");
        expect(sample.background.length).toBeGreaterThan(0);
        expect(sample.shadow).not.toBe("none");

        // Background color must differ on another theme (to prevent passing via invisibility in dark mode)
        await setTheme(page, theme === "dark" ? "light" : "dark");
        const other = await page
            .locator("mark.annotation-mark")
            .first()
            .evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(other).not.toBe(sample.background);

        // Switch back to current theme when taking screenshots to ensure evidence matches assertion wording
        await setTheme(page, theme);
        const shot = await page.locator("[data-annotation-demo]").screenshot();
        expect(shot.byteLength).toBeGreaterThan(1000);
    });
}

test("Demo page: 0 network requests (all same-origin, fetching only its own CSS/JS)", async ({
    page,
}) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await open(page);
    await addPreset(page, 0);
    await page.reload({ waitUntil: "load" });

    const base = new URL(page.url());
    const foreign = requests.filter((url) => {
        const parsed = new URL(url);
        if (parsed.origin !== base.origin) return true;
        // Same-origin but prohibited: fonts, images, tracking, external APIs
        return (
            /\.(woff2?|ttf|png|jpe?g|gif|svg|webp)$/i.test(parsed.pathname) ||
            parsed.pathname.startsWith("/api/")
        );
    });
    expect(foreign, `Unexpected request:${foreign.join(", ")}`).toEqual([]);
    expect(requests.length).toBeGreaterThan(0);
});

for (const width of [1440, 390] as const) {
    test(`Demo page @${width}: no horizontal overflow, mark does not break container`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
        await open(page);
        await addPreset(page, 0);

        const metrics = await page.evaluate(() => {
            const root = document.documentElement;
            const demo = document.querySelector<HTMLElement>("[data-annotation-demo]");
            const mark = document.querySelector<HTMLElement>("mark.annotation-mark");
            return {
                scrollWidth: root.scrollWidth,
                clientWidth: root.clientWidth,
                demoRight: demo ? demo.getBoundingClientRect().right : 0,
                viewport: window.innerWidth,
                markWidth: mark ? mark.getBoundingClientRect().width : 0,
            };
        });
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
        expect(metrics.demoRight).toBeLessThanOrEqual(metrics.viewport + 1);
        expect(metrics.markWidth).toBeGreaterThan(0);
    });
}

for (const theme of THEMES) {
    test(`axe @${theme}: serious/critical = 0 (empty state + highlighted state)`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 1000 });
        await open(page);
        await setTheme(page, theme);

        const empty = await axe(page);
        console.log(`[axe] annotations empty state @${theme} ${JSON.stringify(empty)}`);
        expect(
            empty.serious,
            `Empty state axe serious/critical: ${JSON.stringify(empty.detail)}`,
        ).toBe(0);

        await addPreset(page, 0);
        const highlighted = await axe(page);
        console.log(`[axe] annotations highlighted state @${theme} ${JSON.stringify(highlighted)}`);
        expect(
            highlighted.serious,
            `Highlight state axe serious/critical: ${JSON.stringify(highlighted.detail)}`,
        ).toBe(0);
    });
}

/* ═════════════ C. Evidence Screenshots (runs only if ANNOTATIONS_SHOTS=1) ═════════════ */

const SHOT_DIR = path.resolve(process.cwd(), "docs/_reviews/annotations/screens");

test.describe("Annotated evidence screenshots", () => {
    test.skip(process.env.ANNOTATIONS_SHOTS !== "1", "set ANNOTATIONS_SHOTS=1 to capture");

    for (const theme of THEMES) {
        for (const width of [1440, 390] as const) {
            test(`screenshot ${theme} @${width}`, async ({ page }) => {
                mkdirSync(SHOT_DIR, { recursive: true });
                await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
                await open(page);
                await setTheme(page, theme);
                await addPreset(page, 0);
                await addPreset(page, 1);
                await page.evaluate(() => document.fonts.ready);
                await page.locator("[data-annotation-demo]").screenshot({
                    path: path.join(SHOT_DIR, `annotations-demo-${theme}-${width}.png`),
                });
                await page.screenshot({
                    path: path.join(SHOT_DIR, `annotations-page-${theme}-${width}.png`),
                    fullPage: true,
                });
            });
        }
    }
});
