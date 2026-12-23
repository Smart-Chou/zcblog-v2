#!/usr/bin/env node
/**
 * verify-i18n.mjs — Executable criteria for i18n registry / fallback chain / routing capability (M2-11a build · M2-11b 10-gate closing)
 *
 * Why run real code: the registry's semantics (who falls back to whom, which languages are enabled in this build)
 * are **behaviors**, not text. Therefore, `src/utils/i18n.ts` is copied into a temporary module here
 * (only replacing `~/data/...` aliases with relative paths and adding Node-required extensions to JSON imports
 * for `with { type: "json" }`), then imported to call real functions — regex-only source scanning
 * would result in false positives when 'logic changes but text remains the same'.
 *
 * Criteria:
 *  I1 registry ↔ dictionary file bidirectional consistency (all registered have JSON, all JSON are registered)
 *  I2 astro.config.mjs i18n section matches registry (locales / fallback / default)
 *  I3 Dictionary shape: keys ⊆ zh baseline set, leaves are strings, empty strings only allowed if zh key is also empty
 *  I4 Route critical keys must be 100% literal (nav/site/common/footer/article/blog/archives/tags/home/douban/bangumi)
 *  I5 Fallback chain: any key must return a value in any language (never return the key itself); missing words must fallback to zh original
 *  I6 Coverage reporting (ratchet floor 45%)
 *  I7 Five [locale] template routes exist and use templateLocales(); must not conflict with static language directories
 *  I8 I18N_LOCALES switch semantics (unset = zh,en; all = 10; list = subset)
 *  I9 (Optional, VERIFY_I18N_DIST=1) dist artifact assertion: 5 routes for 8 languages are written, no site-wide duplication
 *  I10 (Optional, VERIFY_I18N_DIST=1) dist artifacts must **not contain raw keys** (like `site.title`
 * missing translation markers) — scan every HTML against the full baseline key set; any hit is an error
 *
 * Exit code: 0 for all green / 1 for errors.
 */
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const I18N_TS = join(ROOT, "src/utils/i18n.ts");
const DATA_DIR = join(ROOT, "src/data/i18n");
const TEMPLATE_PAGES = [
    "src/pages/[locale]/index.astro",
    "src/pages/[locale]/archives.astro",
    "src/pages/[locale]/tags.astro",
    "src/pages/[locale]/culture.astro",
    "src/pages/[locale]/blog/[page].astro",
];
/** These 8 languages are managed by [locale] templates; zh has no prefix, en has handwritten routes */
const TEMPLATE_LOCALES = ["zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"];
/** Top-level grouping of route critical keys: these 5 route pages + all keys used by the global shell (nav/footer) */
const CRITICAL_GROUPS = [
    "site",
    "nav",
    "common",
    "footer",
    "article",
    "blog",
    "archives",
    "tags",
    "home",
    "douban",
    "bangumi",
];
const MIN_COVERAGE = 0.45;

const results = [];
const record = (id, title, pass, detail = "") => {
    results.push({ id, title, pass, detail });
    const tag = pass ? "PASS" : "FAIL";
    console.log(`${id.padEnd(3)} ${title.padEnd(34)} ${tag}  ${detail}`);
};

/* ─────────────── Turn i18n.ts into importable temporary module ─────────────── */

function loadRegistry() {
    const raw = readFileSync(I18N_TS, "utf8");
    const patched = raw.replace(
        /from "~\/data\/i18n\/([^"]+\.json)"/g,
        'from "../data/i18n/$1" with { type: "json" }',
    );
    if (!patched.includes('with { type: "json" }')) {
        throw new Error("i18n.ts missing import for `~/data/i18n/*.json`, alias rewrite failed");
    }
    const tmp = join(ROOT, "src/utils/.gate-i18n.generated.mts");
    writeFileSync(tmp, patched);
    return {
        path: tmp,
        import: () => import(`${pathToFileURL(tmp).href}?t=${Date.now()}`),
        cleanup: () => rmSync(tmp, { force: true }),
    };
}

/* ─────────────── Main Body ─────────────── */

const shadow = loadRegistry();
let mod;
try {
    mod = await shadow.import();

    /* I1 — registry ↔ dictionary file */
    const locales = [...mod.locales];
    const files = readdirSync(DATA_DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => f.replace(/\.json$/, ""));
    const missingFile = locales.filter((l) => !files.includes(l));
    const unregistered = files.filter((f) => !locales.includes(f));
    record(
        "I1",
        "registry ↔ dictionary file",
        missingFile.length === 0 && unregistered.length === 0 && mod.defaultLocale === "zh",
        `${locales.length} locale (${locales.join(", ")})` +
            (missingFile.length ? ` · Missing file ${missingFile.join(",")}` : "") +
            (unregistered.length ? ` · Unregistered ${unregistered.join(",")}` : ""),
    );

    /* I2 — astro.config.mjs i18n segment */
    const cfg = readFileSync(join(ROOT, "astro.config.mjs"), "utf8");
    const i18nStart = cfg.indexOf("i18n: {");
    const i18nBlock =
        i18nStart >= 0 ? cfg.slice(i18nStart, cfg.indexOf("markdown:", i18nStart)) : "";
    const cfgLocalesRaw = /locales:\s*\[([^\]]*)\]/.exec(i18nBlock)?.[1] ?? "";
    const cfgLocales = cfgLocalesRaw
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    const fallbackBlock = /fallback:\s*\{([\s\S]*?)\}/.exec(i18nBlock)?.[1] ?? "";
    const sameList =
        cfgLocales.length === locales.length && cfgLocales.every((l, i) => l === locales[i]);
    /**
     * `fallback:` must be **absent**: Astro fallback generates a copy for every missing page,
     * observed Chinese site copied 4× (474 pages → 2470 HTML). Fallback implemented explicitly via registry's
     * fallbackChain + contentLocaleOf; route set defined solely by getStaticPaths.
     */
    const fallbackAbsent = fallbackBlock.length === 0;
    record(
        "I2",
        "astro.config i18n section = registry",
        sameList && fallbackAbsent && /defaultLocale:\s*"zh"/.test(i18nBlock),
        `config [${cfgLocales.join(", ")}] · ` +
            (fallbackAbsent
                ? "No fallback declared (route set defined only by getStaticPaths)"
                : "❌ Fallback present (would duplicate entire site)"),
    );

    /* I3 — dictionary shape */
    const baseEmpty = new Set(
        mod.allKeys.filter((key) => mod.t("zh", key) === "" || mod.t("zh", key) === key),
    );
    const shapeProblems = [];
    for (const locale of locales) {
        const unknown = mod.unknownKeys(locale);
        if (unknown.length)
            shapeProblems.push(`${locale}: Extra keys ${unknown.slice(0, 3).join(",")}`);
        for (const key of mod.translatedKeys(locale)) {
            const value = mod.t(locale, key);
            if (typeof value !== "string") shapeProblems.push(`${locale}: ${key} Non-string`);
            if (value === "" && !baseEmpty.has(key))
                shapeProblems.push(`${locale}: ${key} Empty string`);
        }
    }
    record(
        "I3",
        "Dictionary shape (keys/types/empty strings)",
        shapeProblems.length === 0,
        shapeProblems.length
            ? shapeProblems.slice(0, 3).join(" · ")
            : `${mod.allKeys.length} Baseline keys`,
    );

    /* I4 — route critical keys 100% literal translation */
    const criticalKeys = mod.allKeys.filter((key) => CRITICAL_GROUPS.includes(key.split(".")[0]));
    const criticalGaps = [];
    for (const locale of TEMPLATE_LOCALES) {
        const own = new Set(mod.translatedKeys(locale));
        const missing = criticalKeys.filter((key) => !own.has(key));
        if (missing.length)
            criticalGaps.push(
                `${locale} Missing ${missing.length} (${missing.slice(0, 3).join(",")})`,
            );
    }
    record(
        "I4",
        "Route-critical keys 100% direct translation",
        criticalGaps.length === 0,
        criticalGaps.length
            ? criticalGaps.join(" · ")
            : `${criticalKeys.length} Key × ${TEMPLATE_LOCALES.length} Language`,
    );

    /* I5 — fallback chain actually catches */
    const fallbackProblems = [];
    for (const locale of locales) {
        for (const key of mod.allKeys) {
            const value = mod.t(locale, key);
            if (value === key) fallbackProblems.push(`${locale}:${key} Cannot retrieve`);
            const own = new Set(mod.translatedKeys(locale));
            if (!own.has(key) && value !== mod.t("zh", key)) {
                fallbackProblems.push(`${locale}:${key} No fallback to zh`);
            }
        }
        if (mod.t(locale, "no.such.key") !== "no.such.key") {
            fallbackProblems.push(`${locale}: Unknown key does not return key per convention`);
        }
    }
    record(
        "I5",
        "Fallback chain (missing → zh → key)",
        fallbackProblems.length === 0,
        fallbackProblems.length
            ? `${fallbackProblems.length} At:${fallbackProblems.slice(0, 3).join(" · ")}`
            : `${locales.length} Language × ${mod.allKeys.length} Key`,
    );

    /* I6 — coverage count (ratchet floor) */
    const covRows = locales.map((locale) => ({ locale, ...mod.coverage(locale) }));
    const belowFloor = covRows.filter(
        (row) => row.ratio < MIN_COVERAGE && !["zh", "en"].includes(row.locale),
    );
    console.log(
        "     Coverage  " +
            covRows
                .map((r) => `${r.locale} ${r.translated}/${r.total} ${(r.ratio * 100).toFixed(1)}%`)
                .join(" | "),
    );
    record(
        "I6",
        `Coverage ≥ ${(MIN_COVERAGE * 100).toFixed(0)}% (ratchet)`,
        belowFloor.length === 0,
        belowFloor.length ? belowFloor.map((r) => r.locale).join(",") : "All pass",
    );

    /* I7 — 5 template routes + name collision check */
    const missingPages = TEMPLATE_PAGES.filter((p) => !existsSync(join(ROOT, p)));
    const noStaticPaths = TEMPLATE_PAGES.filter(
        (p) =>
            existsSync(join(ROOT, p)) &&
            !/getStaticPaths/.test(readFileSync(join(ROOT, p), "utf8")),
    );
    const collides = TEMPLATE_LOCALES.filter((l) => existsSync(join(ROOT, "src/pages", l)));
    record(
        "I7",
        "5 [locale] template routes / no name collisions",
        missingPages.length === 0 && noStaticPaths.length === 0 && collides.length === 0,
        [
            missingPages.length ? `Missing ${missingPages.length} pages` : "5 pages present",
            noStaticPaths.length
                ? `No getStaticPaths:${noStaticPaths.join(",")}`
                : "getStaticPaths complete",
            collides.length
                ? `Collision with static dir:${collides.join(",")}`
                : "No static locale dirs",
        ].join(" · "),
    );

    /* I8 — I18N_LOCALES switch semantics */
    const probe = (value) => {
        if (value === undefined) delete process.env.I18N_LOCALES;
        else process.env.I18N_LOCALES = value;
        return {
            enabled: mod.enabledLocales(),
            templates: mod.templateLocales(),
        };
    };
    const dflt = probe(undefined);
    const all = probe("all");
    const subset = probe("ja,fr");
    const junk = probe("xx,yy");
    const fallbackChainOk = locales.every((locale) => {
        const chain = mod.fallbackChain(locale);
        return locale === mod.defaultLocale
            ? chain.join(",") === mod.defaultLocale
            : chain.join(",") === `${locale},${mod.defaultLocale}`;
    });
    const switchOk =
        dflt.enabled.join(",") === "zh,en" &&
        dflt.templates.length === 0 &&
        all.enabled.length === locales.length &&
        all.templates.join(",") === TEMPLATE_LOCALES.join(",") &&
        subset.enabled.join(",") === "ja,fr" &&
        subset.templates.join(",") === "ja,fr" &&
        junk.enabled.join(",") === "zh,en" &&
        fallbackChainOk;
    probe(undefined);
    record(
        "I8",
        "I18N_LOCALES toggle semantics / fallback",
        switchOk,
        `default ${dflt.enabled.join("+")} · all→${all.templates.length} Template language · subset ${subset.enabled.join("+")} · ` +
            `Unknown manifest→${junk.enabled.join("+")} · fallback chain all point ${mod.defaultLocale} (zh-CN)`,
    );

    /* I9 — dist artifacts (optional): route set + page count */
    if (process.env.VERIFY_I18N_DIST === "1") {
        const { readdirSync } = await import("node:fs");
        const distDir = join(ROOT, "dist");
        const walk = (dir) =>
            readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
                const full = join(dir, entry.name);
                return entry.isDirectory() ? walk(full) : entry.name === "index.html" ? [full] : [];
            });
        // Chinese list pagination count = number of blog pages to generate per new language (only count numeric directories,
        // dist/blog/index.html is the jump page of `/blog` → `/blog/1/`, not counted as pagination)
        const zhBlogPages = existsSync(join(distDir, "blog"))
            ? readdirSync(join(distDir, "blog")).filter(
                  (d) => /^\d+$/.test(d) && existsSync(join(distDir, "blog", d, "index.html")),
              ).length
            : 0;
        const expected = 4 + zhBlogPages; // index + archives + tags + culture + blog/N
        const problems = [];
        for (const locale of TEMPLATE_LOCALES) {
            const dir = join(distDir, locale);
            if (!existsSync(dir)) {
                problems.push(`${locale}: not built`);
                continue;
            }
            const pages = walk(dir);
            if (pages.length !== expected)
                problems.push(`${locale}: ${pages.length} pages ≠ ${expected}`);
            // Site-wide copy regression guardrail: no language pages may appear outside template routing
            const strays = pages.filter((p) => {
                const rel = p.slice(dir.length + 1).replace(/index\.html$/, "");
                return !(
                    rel === "" ||
                    rel === "archives/" ||
                    rel === "tags/" ||
                    rel === "culture/" ||
                    /^blog\/\d+\/$/.test(rel)
                );
            });
            if (strays.length)
                problems.push(
                    `${locale}: extra ${strays.length} pages (${strays[0]?.slice(dir.length + 1)})`,
                );
        }
        record(
            "I9",
            `${TEMPLATE_LOCALES.length} locales × 5 routes / no full-site copy`,
            problems.length === 0,
            problems.length
                ? problems.slice(0, 3).join(" · ")
                : `${TEMPLATE_LOCALES.length} Language × ${expected} pages (incl. ${zhBlogPages} paginated)`,
        );

        /* I10 — original key must not be left in dist (missing translation directly visible marker) */
        const allHtml = [];
        const collectHtml = (dir) => {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                const full = join(dir, entry.name);
                if (entry.isDirectory()) collectHtml(full);
                else if (entry.name.endsWith(".html")) allHtml.push(full);
            }
        };
        collectHtml(distDir);
        const leaks = [];
        let scanned = 0;
        // Compile once into alternation: 588 HTML × 212 keys each indexOf is too slow
        const keyRe = new RegExp(
            `(?:${mod.allKeys
                .map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
                .join("|")})(?![A-Za-z0-9_])`,
            "g",
        );
        for (const file of allHtml) {
            const rel = file.slice(distDir.length + 1);
            // /design/** is component docs; body **intentionally** shows key names as code examples (`site.description`
            // etc.) — that is doc content, not missing-translation markers — excluded from scan.
            if (rel.startsWith("design/")) continue;
            const html = readFileSync(file, "utf8");
            scanned += 1;
            keyRe.lastIndex = 0;
            const hit = keyRe.exec(html);
            if (hit) leaks.push(`${rel} → ${hit[0]}`);
        }
        record(
            "I10",
            "dist missing raw keys (untranslated markers)",
            leaks.length === 0,
            leaks.length
                ? `${leaks.length} pages:${leaks.slice(0, 3).join(" · ")}`
                : `${scanned} HTML × ${mod.allKeys.length} baseline keys, 0 hits`,
        );
    }
} finally {
    shadow.cleanup();
}

const failed = results.filter((r) => !r.pass);
console.log(
    `\nRESULT ${failed.length === 0 ? "PASS" : "FAIL"} ${results.length - failed.length}/${results.length}`,
);
process.exit(failed.length === 0 ? 0 : 1);
