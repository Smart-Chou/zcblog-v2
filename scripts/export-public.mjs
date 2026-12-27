#!/usr/bin/env node
/**
 * export-public.mjs — export public theme source tree from private working repo
 *
 * Flow: allowlist copy → theme-template overlay (overlay files only) → text sanitization →
 * Remove personalization gate (check-personalization --mode=theme) → residual scan → Export report.
 *
 *  Usage:
 *   node scripts/export-public.mjs --dry-run
 *   node scripts/export-public.mjs --out /tmp/dogeared-export --force
 *   node scripts/export-public.mjs --out ../dogeared --force
 *
 * Parameters:
 *  --out <dir> output directory (default ../dogeared-public)
 *  --force clear output directory if not empty
 *  --dry-run only compute and print, do not write any files
 *  --template <dir> template directory (default theme-template)
 *  --with-screenshots export e2e/__screenshots__ together (excluded by default)
 *  --no-gate skip check-personalization gate (residual scan still fails the export)
 *  --report <path> report path (default <out>.report.md, placed outside export directory)
 *
 * Exit codes: 0 = export complete (gate passes and residual scan has 0 hits);
 * 1 = param / IO / gate / residual scan failure
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ───────────────────────── Parameters ───────────────────────── */

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(`--${name}`);
const argValue = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : null;
};

const DRY_RUN = hasFlag("dry-run");
const FORCE = hasFlag("force");
const WITH_SCREENSHOTS = hasFlag("with-screenshots");
const NO_GATE = hasFlag("no-gate");
const OUT = path.resolve(
    process.cwd(),
    argValue("out") ?? path.join(ROOT, "..", "dogeared-public"),
);
const TEMPLATE_DIR = argValue("template") ?? "theme-template";
// Report placed outside export directory to avoid committing to public repo and to prevent check-personalization from treating rule IDs in the report as leaks
const REPORT_PATH = argValue("report") ?? `${OUT}.report.md`;

/* ───────────────────────── Public Manifest ───────────────────────── */

const PUBLIC_ALLOW = [
    // Root config
    ".changeset/config.json",
    ".editorconfig",
    ".env.example",
    ".npmrc",
    ".prettierignore",
    ".prettierrc.mjs",
    "CHANGELOG.md",
    "LICENSE",
    "NOTICE",
    "astro.config.mjs",
    "package.json",
    "playwright.config.ts",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.json",
    "vercel.json",
    "vitest.config.ts",
    // Theme-level GitHub automation
    ".github/ISSUE_TEMPLATE/friend-link.yml",
    ".github/scripts/friend-link.mjs",
    ".github/workflows/friend-link.yml",
    ".github/workflows/release.yml",
    // Theme source (O-layer personal config / data / content / assets covered by template, not in allowlist)
    "src/components/**",
    "src/content.config.ts",
    "src/data/adapters/**",
    "src/data/i18n/en.json",
    "src/env.d.ts",
    "src/integrations/**",
    "src/layouts/**",
    "src/pages/**",
    "src/remark-plugin/**",
    "src/rehype-plugin/**",
    "src/schemas/**",
    "src/scripts/**",
    "src/styles/**",
    "src/types/**",
    "src/utils/**",
    "src/config/index.ts",
    "src/config/radio.ts",
    "src/config/radio-flags.ts",
    // Theme-level static assets
    "public/assets/rss/**",
    "public/favicon.*",
    "public/fonts/**",
    "public/icons.svg",
    "public/logo.webp",
    "public/_headers",
    "public/_redirects",
    // Publishable packages
    "packages/**",
    // Build / gate / release / visual scripts
    "scripts/**",
    // Example overlay
    "apps/demo/**",
    // Testing
    "e2e/**",
    // Public contract docs
    "docs/06-performance-budget.md",
    "docs/DESIGN.md",
    "docs/component-inventory.json",
    "docs/deploy-matrix.md",
    "docs/licenses/**",
    "docs/npm-consumer.md",
    "docs/overlay-contract.md",
    "docs/package-boundary.md",
    "docs/release.md",
    "docs/surface-token-baseline.json",
    "docs/upgrade.md",
    // Hard rules
    "rules/**",
];

const PUBLIC_DENY = [
    // Private repo tools / personal deploy
    "scripts/check-personalization.mjs",
    "scripts/export-public.mjs",
    "scripts/snapshot-theme.mjs",
    "scripts/paid-admin.mjs",
    "scripts/paid-codes.mjs",
    "scripts/paid-import.mjs",
    "src/scripts/__tests__/export-public.test.ts",
    // Tentative assets (330 PNGs, included only in --with-screenshots)
    "e2e/__screenshots__/**",
];

// Template takes only overlay files; package.json expired, design-guide and DESIGN.md duplicate, all excluded
// Template also provides public rules/ci-gates.md, overriding the exported private gate doc
const TEMPLATE_ALLOW = [
    "README.md",
    "AGENTS.md",
    "CONTRIBUTING.md",
    "rules/ci-gates.md",
    ".gitignore",
    ".github/workflows/ci.yml",
    ".github/workflows/deploy.yml",
    "public/**",
    "screenshots/**",
    "src/assets/**",
    "src/config/site.ts",
    "src/config/feature.ts",
    "src/config/ui.ts",
    "src/config/services.ts",
    "src/content/**",
    "src/data/*.json",
    "src/data/entities/**",
];

/* ───────────────────────── Text Sanitization ───────────────────────── */

// Per-file replacements (i18n site copy, following snapshot-theme.mjs terminology)
const FILE_REWRITES = [
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-title",
        from: /"title": "Marx's Blog"/g,
        to: '"title": "Dogeared"',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-subtitle",
        from: /"subtitle": "No answers here, just fellow travelers."/g,
        to: '"subtitle": "Write it down, fold the corner."',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-description",
        from: /"description": "Personal blog of MarxChou — a non-CS indie developer in Shenzhen, building SaaS products from scratch with AI-assisted coding\. Documenting tool explorations, pitfalls, idea validation, and revenue data\."/g,
        to: '"description": "Demo site for Dogeared — notes on tools, tutorials, and ideas."',
    },
    {
        file: "src/data/i18n/en.json",
        id: "i18n-en-cover-alt",
        from: /"coverImageAlt": "Marx's Blog Cover"/g,
        to: '"coverImageAlt": "Dogeared Cover"',
    },
];

// Whole-file replacements: public repo is English-only, so the i18n registry and its consumers are exported in an
// English-only shape (the source repo keeps all 10 locale dictionaries).
const ENGLISH_ONLY_FILES = [
    {
        file: "src/utils/i18n.ts",
        id: "english-only-i18n-registry",
        to: `import en from "~/data/i18n/en.json";

/**
 * i18n registry (English-only public export)
 * ------------------------------------------------------------------
 * This layer does two things: language registry + missing-key fallback.
 * The public theme ships a single English dictionary; the locale plumbing stays so a site can add
 * dictionaries without touching call sites.
 */

export const defaultLocale = "en";

/** Language registry: order = display order in language switcher. */
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];

/** Languages with independent content (value range of the \`lang\` field in article collection). */
export const contentLocales = ["en"] as const;
export type ContentLocale = (typeof contentLocales)[number];

const defaultBuildLocales = ["en"] as const;

interface LocaleMeta {
    label: string;
    tag: string;
    hreflang: string;
    name: string;
}

export const localeMeta: Record<Locale, LocaleMeta> = {
    en: { label: "EN", tag: "en", hreflang: "en", name: "English" },
};

type Dict = typeof en;
type DeepPartial<T> = {
    [K in keyof T]?: T[K] extends string ? string : DeepPartial<T[K]>;
};

const translations: Record<Locale, DeepPartial<Dict>> = {
    en,
};

/* ─────────────────── Build Switches ─────────────────── */

function readLocalesEnv(): string {
    try {
        return String(process.env?.I18N_LOCALES ?? "").trim();
    } catch {
        return "";
    }
}

/** Languages enabled for this build (single source for route generation, switcher, hreflang). */
export function enabledLocales(): Locale[] {
    const raw = readLocalesEnv();
    if (!raw) return [...defaultBuildLocales];
    if (raw.toLowerCase() === "all") return [...locales];
    const wanted = raw
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    const picked = locales.filter((locale) =>
        wanted.includes(locale.toLowerCase() as Lowercase<Locale>),
    );
    return picked.length > 0 ? picked : [...defaultBuildLocales];
}

/** Languages taken over by \`src/pages/[locale]/**\`: every enabled language except the default one. */
export function templateLocales(): Locale[] {
    return enabledLocales().filter((locale) => locale !== defaultLocale);
}

/* ─────────────────── Resolution / Fallback ─────────────────── */

export function matchLocale(value: string | undefined | null): Locale | null {
    if (!value) return null;
    const probe = value.trim().toLowerCase();
    return locales.find((locale) => locale.toLowerCase() === probe) ?? null;
}

export function getLocale(locale: string | undefined | null): Locale {
    return matchLocale(locale) ?? defaultLocale;
}

export function fallbackChain(locale: Locale): Locale[] {
    return locale === defaultLocale ? [defaultLocale] : [locale, defaultLocale];
}

export function contentLocaleOf(_locale: Locale): ContentLocale {
    return "en";
}

export function isFallbackContent(locale: Locale): boolean {
    return contentLocaleOf(locale) !== locale;
}

export function articleLangOf(_locale: Locale): ContentLocale {
    return "en";
}

export function htmlLangOf(locale: Locale): string {
    return localeMeta[locale].tag;
}

export function hreflangOf(locale: Locale): string {
    return localeMeta[locale].hreflang;
}

export function localeLabelOf(locale: Locale): string {
    return localeMeta[locale].label;
}

/* ─────────────────── Routing Capabilities ─────────────────── */

export function hasLocaleRoute(path: string): boolean {
    const clean = (path.split(/[?#]/)[0] || "/").replace(/\\/{2,}/g, "/");
    if (clean === "/" || clean === "") return true;
    if (clean === "/archives/" || clean === "/tags/" || clean === "/culture/") return true;
    if (/^\\/blog\\/\\d+\\/$/.test(clean)) return true;
    return false;
}

export function stripLocalePrefix(path: string): string {
    const prefixed: string | undefined = (locales as readonly string[])
        .filter((locale) => locale !== defaultLocale)
        .sort((a, b) => b.length - a.length)
        .map((locale) => \`/\${locale}\`)
        .find((prefix) => path === \`\${prefix}/\` || path.startsWith(\`\${prefix}/\`));
    if (!prefixed) return path || "/";
    const rest = path.slice(prefixed.length);
    return rest === "" ? "/" : rest;
}

export function getLocalePath(locale: Locale, path: string = ""): string {
    const suffix = path && path !== "/" ? (path.startsWith("/") ? path : \`/\${path}\`) : "/";
    if (locale === defaultLocale) {
        return suffix;
    }
    return \`/\${locale}\${suffix === "/" ? "/" : suffix}\`;
}

/* ─────────────────── Dictionary Lookup ─────────────────── */

function lookup(dict: unknown, keys: string[]): unknown {
    let value: unknown = dict;
    for (const key of keys) {
        if (value && typeof value === "object" && key in (value as Record<string, unknown>)) {
            value = (value as Record<string, unknown>)[key];
        } else {
            return undefined;
        }
    }
    return value;
}

function format(template: string, params?: Record<string, string | number>): string {
    if (!params) return template;
    return template.replace(
        /\\{\\{?(\\w+)\\}\\}?/g,
        (_, paramKey) => params[paramKey]?.toString() ?? \`{\${paramKey}}\`,
    );
}

export function t(locale: Locale, key: string, params?: Record<string, string | number>): string {
    const keys = key.split(".");
    for (const candidate of fallbackChain(locale)) {
        const value = lookup(translations[candidate], keys);
        if (typeof value === "string") {
            return format(value, params);
        }
    }
    return key;
}

export function tSource(locale: Locale, key: string): Locale | null {
    const keys = key.split(".");
    for (const candidate of fallbackChain(locale)) {
        if (typeof lookup(translations[candidate], keys) === "string") return candidate;
    }
    return null;
}

/* ─────────────────── Dictionary Health Check (Gate Consumer) ─────────────────── */

function flatten(dict: unknown, prefix = ""): string[] {
    if (!dict || typeof dict !== "object") return [];
    return Object.entries(dict as Record<string, unknown>).flatMap(([key, value]) =>
        typeof value === "object" && value !== null
            ? flatten(value, \`\${prefix}\${key}.\`)
            : [\`\${prefix}\${key}\`],
    );
}

/** All keys of the default language dictionary (baseline set). */
export const allKeys: string[] = flatten(en);

/** Keys directly translated for a language (excluding fallback). */
export function translatedKeys(locale: Locale): string[] {
    return flatten(translations[locale]);
}

/** Missing key in a language (= fallback key). */
export function missingKeys(locale: Locale): string[] {
    const own = new Set(translatedKeys(locale));
    return allKeys.filter((key) => !own.has(key));
}

/** Coverage (relative to default language). */
export function coverage(locale: Locale): { translated: number; total: number; ratio: number } {
    const total = allKeys.length;
    const translated = allKeys.length - missingKeys(locale).length;
    return { translated, total, ratio: total === 0 ? 1 : translated / total };
}

/** A key appears in the dictionary that is not in the baseline set (misspelled / expired), gate must be red. */
export function unknownKeys(locale: Locale): string[] {
    const base = new Set(allKeys);
    return translatedKeys(locale).filter((key) => !base.has(key));
}
`,
    },
    {
        file: "src/components/Pages/ServicesContent.astro",
        id: "english-only-services-content",
        from: /import \{ servicesZh, servicesEn, contactZh, contactEn \} from "~\/config\/services";[\s\S]*?const t = locale === "zh" \? zhI18n\.services : enI18n\.services;/,
        to: `import { servicesEn, contactEn } from "~/config/services";
import enI18n from "~/data/i18n/en.json";

interface Props {
    locale: "en";
}

const { locale: _locale } = Astro.props;
const services = servicesEn;
const contact = contactEn;
const t = enI18n.services;`,
    },
    {
        file: "src/remark-plugin/rehype-encrypted.ts",
        id: "english-only-encrypted-copy",
        from: /function readPluginMessages\(locale: "zh" \| "en"\): PluginMessages \{[\s\S]*?const DEFAULT_COPY = PLUGIN_COPY\.zh\.encrypted;/,
        to: `function readPluginMessages(locale: "en"): PluginMessages {
    const file = join(process.cwd(), "src/data/i18n", \`\${locale}.json\`);
    return JSON.parse(readFileSync(file, "utf8")).plugin as PluginMessages;
}

const PLUGIN_COPY = { en: readPluginMessages("en") } as const;
const PLUGIN_COPY_JSON = JSON.stringify(PLUGIN_COPY).replace(/</g, "\\\\u003c");
const DEFAULT_COPY = PLUGIN_COPY.en.encrypted;`,
    },
    {
        file: "src/remark-plugin/rehype-encrypted.ts",
        id: "english-only-encrypted-script",
        from: /var pack=\(document\.documentElement\.lang\|\|""\)\.toLowerCase\(\)\.indexOf\("en"\)===0\?\$\{PLUGIN_COPY_JSON\}\.en:\$\{PLUGIN_COPY_JSON\}\.zh;/,
        to: "var pack=${PLUGIN_COPY_JSON}.en;",
    },
    {
        file: "src/rehype-plugin/rehype-task-list-a11y.ts",
        id: "english-only-task-list-fallback",
        from: /function readTaskListFallback\(locale: "zh" \| "en"\): string \{[\s\S]*?const FALLBACK_LABEL = readTaskListFallback\("zh"\);\nconst FALLBACK_SCRIPT = `[^\n]*`;/,
        to: `function readTaskListFallback(locale: "en"): string {
    const file = join(process.cwd(), "src/data/i18n", \`\${locale}.json\`);
    return JSON.parse(readFileSync(file, "utf8")).plugin.taskListFallback as string;
}

const FALLBACK_LABEL = readTaskListFallback("en");
const FALLBACK_SCRIPT = \`(function(){var n=document.querySelectorAll("[data-task-list-fallback]");for(var i=0;i<n.length;i++)n[i].setAttribute("aria-label",\${JSON.stringify(FALLBACK_LABEL).replace(/</g, "\\\\u003c")})})();\`;`,
    },
    {
        file: "src/components/Layout/LanguageSwitcher.astro",
        id: "english-only-language-switcher",
        from: /const currentLocale = getLocale\(Astro\.currentLocale \|\| defaultLocale\);[\s\S]*?const items = enabled\.map\(\(locale\) => \(\{/,
        to: `const currentLocale = getLocale(Astro.currentLocale || defaultLocale);
const currentPath = Astro.url.pathname;
const enabled = enabledLocales();
const basePath = stripLocalePrefix(currentPath);
const items = enabled.map((locale) => ({`,
    },
    {
        file: "src/components/Layout/LanguageSwitcher.astro",
        id: "english-only-language-switcher-href",
        from: /    href: targetPath\(locale\),/,
        to: "    href: currentPath,",
    },
    {
        file: "astro.config.mjs",
        id: "english-only-astro-locales",
        from: /        locales: \["zh", "en", "zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"\],/,
        to: '        locales: ["en"],',
    },
    {
        file: "scripts/gates/verify-i18n.mjs",
        id: "english-only-verify-i18n-locales",
        from: /const TEMPLATE_LOCALES = \["zh", "zh-TW", "ja", "ko", "fr", "de", "es", "pt-BR", "ru"\];/,
        to: "const TEMPLATE_LOCALES = [];",
    },
    {
        file: "scripts/gates/verify-i18n.mjs",
        id: "english-only-verify-i18n-coverage",
        from: /row\.ratio < MIN_COVERAGE && !\["zh", DEFAULT_LOCALE\]\.includes\(row\.locale\),/,
        to: "row.ratio < MIN_COVERAGE && row.locale !== DEFAULT_LOCALE,",
    },
    {
        file: "scripts/gates/verify-i18n.mjs",
        id: "english-only-verify-i18n-subset",
        from: /    const subset = probe\("ja,fr"\);[\s\S]*?const switchOk =[\s\S]*?fallbackChainOk;/,
        to: `    const subset = probe("en");
    const junk = probe("xx,yy");
    const fallbackChainOk = locales.every((locale) => {
        const chain = mod.fallbackChain(locale);
        return locale === mod.defaultLocale
            ? chain.join(",") === mod.defaultLocale
            : chain.join(",") === \`\${locale},\${mod.defaultLocale}\`;
    });
    const switchOk =
        dflt.enabled.join(",") === DEFAULT_LOCALE &&
        dflt.templates.length === 0 &&
        all.enabled.length === locales.length &&
        all.templates.length === 0 &&
        subset.enabled.join(",") === DEFAULT_LOCALE &&
        subset.templates.length === 0 &&
        junk.enabled.join(",") === DEFAULT_LOCALE &&
        fallbackChainOk;`,
    },
    {
        file: "src/utils/__tests__/i18n.test.ts",
        id: "english-only-i18n-test",
        to: `import { describe, it, expect } from "vitest";
import {
    coverage,
    defaultLocale,
    getLocale,
    getLocalePath,
    hasLocaleRoute,
    matchLocale,
    stripLocalePrefix,
    t,
    tSource,
} from "../i18n";

describe("getLocale", () => {
    it("returns 'en' for 'en'", () => {
        expect(getLocale("en")).toBe("en");
    });

    it("is case-insensitive but keeps the canonical form", () => {
        expect(getLocale("EN")).toBe("en");
        expect(matchLocale("EN")).toBe("en");
    });

    it("returns defaultLocale for unknown locale", () => {
        expect(getLocale("xx")).toBe(defaultLocale);
        expect(matchLocale("xx")).toBeNull();
    });

    it("returns defaultLocale for empty string", () => {
        expect(getLocale("")).toBe(defaultLocale);
    });
});

describe("getLocalePath", () => {
    it("returns path without prefix for the default locale", () => {
        expect(getLocalePath(defaultLocale, "/blog/")).toBe("/blog/");
    });

    it("returns '/' for empty path in the default locale", () => {
        expect(getLocalePath(defaultLocale)).toBe("/");
    });
});

describe("stripLocalePrefix", () => {
    it("leaves unprefixed paths untouched", () => {
        expect(stripLocalePrefix("/blog/1/")).toBe("/blog/1/");
        expect(stripLocalePrefix("/")).toBe("/");
    });
});

describe("hasLocaleRoute", () => {
    it("accepts the five template routes", () => {
        expect(hasLocaleRoute("/")).toBe(true);
        expect(hasLocaleRoute("/blog/1/")).toBe(true);
        expect(hasLocaleRoute("/archives/")).toBe(true);
        expect(hasLocaleRoute("/tags/")).toBe(true);
        expect(hasLocaleRoute("/culture/")).toBe(true);
    });

    it("rejects routes the template set does not build", () => {
        expect(hasLocaleRoute("/talks/")).toBe(false);
        expect(hasLocaleRoute("/article/foo/")).toBe(false);
        expect(hasLocaleRoute("/douban/")).toBe(false);
        expect(hasLocaleRoute("/blog/")).toBe(false);
    });
});

describe("fallback chain", () => {
    it("uses the English dictionary for known keys", () => {
        expect(t("en", "blog.title")).toBe("Blog");
        expect(tSource("en", "blog.title")).toBe("en");
    });

    it("returns the key itself when even the default locale has nothing", () => {
        expect(t("en", "no.such.key")).toBe("no.such.key");
        expect(tSource("en", "no.such.key")).toBeNull();
    });

    it("interpolates params", () => {
        expect(t("en", "archives.postCount", { count: 12 })).toContain("12");
    });

    it("reports coverage per locale", () => {
        expect(coverage("en").ratio).toBe(1);
    });
});
`,
    },
];

// Per-file replacements: public repo keeps release-chain docs but removes personal npm account and bare scope references
const PATH_REWRITES = [
    {
        file: "src/components/Index/HeroMasthead.astro",
        id: "brand-comment-example",
        from: /Marx's Blog → Marx \/ Blog/g,
        to: "Example's Blog → Example / Blog",
    },
    {
        file: "scripts/gates/check-relative-assets.py",
        id: "usage-path",
        from: /scripts\/check-relative-assets\.py/g,
        to: "scripts/gates/check-relative-assets.py",
    },
    {
        file: "scripts/gates/check-legacy-keys.py",
        id: "usage-path",
        from: /scripts\/check-legacy-keys\.py/g,
        to: "scripts/gates/check-legacy-keys.py",
    },
    {
        file: "src/components/Layout/Footer.astro",
        id: "script-path",
        from: /scripts\/umami-counter\.ts/g,
        to: "src/scripts/umami-counter.ts",
    },
    {
        file: "src/components/UI/organism/SitePlayer.astro",
        id: "script-path",
        from: /`scripts\/site-player\.ts`/g,
        to: "`src/scripts/site-player.ts`",
    },
    {
        file: "docs/release.md",
        id: "release-npm-account",
        from: /\bmifsh\b/gi,
        to: "<npm-account>",
    },
    {
        file: "docs/release.md",
        id: "release-npm-org",
        from: /\bnpm org ls marxchou\b/gi,
        to: "npm org ls <npm-scope>",
    },
    {
        file: "docs/release.md",
        id: "release-npm-scope",
        from: /@marxchou(?!\/dogeared-|\\\/dogeared-|%2Fdogeared-)/gi,
        to: "@<npm-scope>",
    },
    {
        file: "src/pages/design/_docs/data/alert.json",
        id: "doc-drift-decision-marker",
        from: /≥ 4\.5\s*[\uff08(]D-0104[\uff09)]/g,
        to: "≥ 4.5 (existing decision)",
    },
    {
        file: "src/pages/design/_docs/data/alert.json",
        id: "doc-drift-decision-marker-note",
        from: /(`--color-fg-default`)\s*[\uff08(]D-0104[\uff09)]/g,
        to: "$1 (existing decision)",
    },
    {
        file: "scripts/verify-build.mjs",
        id: "public-feature-samples",
        from: /const FEATURE_SAMPLES = \[[\s\S]*?\n\];/,
        to: [
            "const FEATURE_SAMPLES = [",
            '    { slug: "getting-started", render: { \'class="expressive-code"\': 2 } },',
            "];",
        ].join("\n"),
    },
    {
        file: "scripts/gates/verify-doc-drift.mjs",
        id: "doc-drift-decision-marker",
        from: /\\bD-\\d\{4\}\\b/g,
        to: "existing decision",
    },
    {
        file: "scripts/gates/verify-overlay.mjs",
        id: "public-overlay-change-id",
        from: /if \(!\/\^D-\\d\{4\}\$\/\.test\(entry\.decision\)\)\n\s+problems\.push\(`\$\{where\}\.decision=\$\{entry\.decision\} (?:\u4e0d\u662f D-NNNN \u5f62\u5f0f|Not in D-NNNN format)`\);/,
        to: "if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(entry.decision))\n                problems.push(`${where}.decision=${entry.decision} is not a valid change ID`);",
    },
    {
        file: "docs/overlay-contract.md",
        id: "overlay-friend-link-paths",
        from: /`friend-link\.mjs`\u3001`ISSUE_TEMPLATE\/friend-link\.yml`/g,
        to: "`.github/scripts/friend-link.mjs`, `.github/ISSUE_TEMPLATE/friend-link.yml`",
    },
];

// Global replacements: longer strings first, then shorter
const GLOBAL_REWRITES = [
    { id: "pkg-name", from: /@marxchou\/zcblog/g, to: "dogeared" },
    {
        id: "repo-url",
        from: /github\.com\/([A-Za-z0-9_.-]+)\/zcblog/g,
        to: "github.com/smart-chou/dogeared",
    },
    { id: "articles-repo", from: /zcblog-articles/g, to: "dogeared-articles" },
    {
        id: "articles-slug",
        from: /\byourname\/dogeared-articles\b/g,
        to: "smart-chou/dogeared-articles",
    },
    { id: "repo-slug", from: /\byourname\/dogeared(?![\w-])/g, to: "smart-chou/dogeared" },
    { id: "old-account", from: /Smart-Chou/g, to: "smart-chou" },
    { id: "old-repo-v2", from: /dogeared-v2/g, to: "dogeared" },
    { id: "brand-v2", from: /zcblog-v2/g, to: "dogeared" },
    { id: "brand", from: /zcblog/g, to: "dogeared" },
    { id: "old-brand", from: /Marx's Blog/g, to: "Dogeared" },
    { id: "old-design-name", from: /marx_s_blog/g, to: "dogeared" },
    { id: "owner-name", from: /\u5468\u806a/g, to: "site owner" },
    { id: "npm-org-url", from: /npmjs\.com\/org\/marxchou/g, to: "npmjs.com/org/<npm-scope>" },
    { id: "memos-domain", from: /memos\.marxchou\.com/g, to: "memos.example.com" },
    { id: "umami-domain", from: /umami\.marxchou\.com/g, to: "umami.example.com" },
    { id: "picapi-domain", from: /pic-api\.marxchou\.com/g, to: "pic-api.example.com" },
    { id: "site-domain", from: /marxchou\.com/g, to: "example.com" },
    { id: "escaped-domain", from: /marxchou\\\.com/g, to: "example\\.com" },
    { id: "alt-domain", from: /mcc\.im/g, to: "example.com" },
    { id: "handle", from: /MIFSH912?/g, to: "yourhandle" },
    { id: "zcily", from: /zcily/gi, to: "example" },
    { id: "umami-id", from: /73b29141/g, to: "00000000" },
];

// Dangling references: unexported workflows / private scripts / non-existent script paths replaced with neutral wording
// Already exported (PUBLIC_ALLOW / TEMPLATE_ALLOW) ci.yml, deploy.yml, release.yml, friend-link.yml are not in the table.
const WORKFLOW_LABELS = {
    perf: "performance workflow",
    "a11y-pr": "a11y PR workflow",
    "a11y-nightly": "a11y nightly workflow",
    "deploy-matrix": "deploy-matrix workflow",
    demo: "demo workflow",
    "visual-baseline-linux": "Linux visual baseline workflow",
    notify: "notify workflow",
};

const DANGLING_REWRITES = [
    {
        id: "workflow-ref",
        from: /`\.github\/workflows\/\{ci,perf,a11y-pr,a11y-nightly,friend-link,deploy-matrix\}\.yml`/g,
        to: "`.github/workflows/ci.yml`, `.github/workflows/friend-link.yml`, and the other auxiliary workflows",
    },
    {
        id: "workflow-ref",
        from: /\.github\/workflows\/(perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml(?::\d+)?/g,
        to: (_match, name) => WORKFLOW_LABELS[name],
    },
    {
        id: "workflow-ref",
        from: /(?<![A-Za-z0-9_./-])(perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml(?::\d+)?(?![A-Za-z0-9_.-])/g,
        to: (_match, name) => WORKFLOW_LABELS[name],
    },
    {
        id: "dangling-script",
        from: /scripts\/check-personalization\.mjs/g,
        to: "site identity check script",
    },
    {
        id: "dangling-script",
        from: /check-personalization/g,
        to: "site identity check",
    },
    {
        id: "dangling-script",
        from: /\uff08\u771f\u8dd1\uff0c`scripts\/probe-player-contrast\.py` \u590d\u73b0\uff09/g,
        to: "(measured with the §3.4.7 algorithm)",
    },
    {
        id: "dangling-script",
        from: /scripts\/probe-player-contrast\.py/g,
        to: "contrast check script",
    },
    {
        id: "dangling-script",
        from: /\u653e\u5728 `scripts\/gates\/design-tokens-check\.py`\uff08M1-5 \u843d\u5730\uff09\uff0c`python3` \u76f4\u63a5\u8dd1/g,
        to: "save the script below to a local file and run it directly with `python3`",
    },
    {
        id: "dangling-script",
        from: /scripts\/gates\/design-tokens-check\.py/g,
        to: "inline check script",
    },
    {
        id: "dangling-doc",
        from: /docs\/28\b/g,
        to: "entity contract doc",
    },
    {
        id: "dangling-doc",
        from: /docs\/27\b/g,
        to: "donate page spec",
    },
    {
        id: "dangling-doc",
        from: /docs\/26-m8-4-player-spec\.md/g,
        to: "player spec",
    },
];

// Internal governance refs → neutral wording in public repo (applies only at export, does not modify source repo)
const GOV_M = String.raw`M\d+(?:-[0-9A-Za-z]+)+`;
const GOV_D = String.raw`D-(?:\d{4}(?:-\d+)?|0xxx|[ED])`;
const GOV_H = String.raw`H-\d{2}`;
const GOV_ANY = `(?:${GOV_D}|${GOV_H}|${GOV_M})`;
const GOV_SEP = String.raw`[\uff08(\u3001\uff0c,·\uff1a:\uff1b;+="'|/\uff0f]`;
const GOV_SLASH = String.raw`[ \t]*[/\uff0f][ \t]*`;
const GOV_LINE_PREFIX = String.raw`^[ \t]*(?:>[ \t]*)?(?:(?:\/\/|\/\*\*?|<!--)[ \t]*|[-*+][ \t]+)?`;

const HISTORICAL_REVIEW_DIRS = [
    ["m2-12", "a11y-audit"],
    ["m2-2-home", "home"],
    ["m2-3-article", "article"],
    ["m2-4-archives", "archives"],
    ["m2-5-overlays", "overlays"],
    ["m2-6a-friends", "friends"],
    ["m2-6b-talks-donate", "talks-donate"],
    ["m6-5a", "not-found"],
    ["m6-5b", "redirects"],
    ["m7-1a", "search"],
    ["m7-2a", "comments"],
    ["m7-2b", "comments-desktop"],
    ["m7-3a", "share"],
    ["m7-3b-1", "poster"],
    ["m7-3c", "share-poster"],
    ["m7-3d-1", "quote-card"],
    ["m7-3d-2", "quote-selection"],
    ["m7-4a", "annotations"],
    ["m7-4b", "annotations-article"],
    ["m7-4c", "annotations-hud"],
    ["m7-5a", "shortcuts"],
    ["m7-5b", "encrypted-unlock"],
    ["m8-2-projects", "projects"],
    ["m8-3a", "albums-grid"],
    ["m8-3b", "albums-detail"],
    ["m8-3c", "albums-lightbox"],
    ["m8-5a", "friends-visual"],
    ["m8-5c", "friends-apply"],
    ["m8-6-1", "devices-games"],
    ["m8-6-2-culture", "culture-heatmap"],
    ["m4-1", "release-notices"],
    ["m4-2", "release-packages"],
    ["m4-3", "release-verify"],
    ["m4-9", "consumer-audit"],
    ["m5-3", "release-workflow"],
    ["m5-5", "registry-verify"],
    ["m5-6", "consumer-matrix"],
    ["m5-7b", "overlay-audit"],
    ["m5-8", "npm-publish"],
    ["m5-15", "ci-visual"],
];

const GOVERNANCE_REWRITES = [
    // Paths and doc names (longer strings first)
    {
        id: "gov-paths",
        from: /docs\/governance\/decision-log\.md/g,
        to: "decision log",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/_reviews\//g,
        to: "test-results/reviews/",
    },
    {
        id: "gov-paths",
        from: /docs\/_reviews\//g,
        to: "test-results/reviews/",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/M(?=\d)/g,
        to: "test-results/reviews/m",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/m3-exit\//g,
        to: "test-results/reviews/readiness/",
    },
    // Paths like path.join("docs", "_reviews",...) are also normalized
    {
        id: "gov-paths",
        from: /"docs",\s*"governance",\s*"_reviews"/g,
        to: '"test-results", "reviews"',
    },
    {
        id: "gov-paths",
        from: /"docs",\s*"_reviews"/g,
        to: '"test-results", "reviews"',
    },
    // Historical phase code directories → semantic directory names
    ...HISTORICAL_REVIEW_DIRS.map(([from, to]) => ({
        id: "gov-paths",
        from: new RegExp(String.raw`test-results\/reviews\/${from}(?![0-9a-z-])`, "g"),
        to: `test-results/reviews/${to}`,
    })),
    {
        id: "gov-paths",
        from: /test-results\/reviews\/m5-\*\//g,
        to: "test-results/reviews/release-*/",
    },
    {
        id: "gov-paths",
        from: /test-results\/reviews\/ci-visual\/h11-ci-only-visual\.md/g,
        to: "test-results/reviews/ci-visual/ci-only-visual.md",
    },
    {
        id: "gov-paths",
        from: /`m8-wip-20261110`/g,
        to: "`visual-baseline`",
    },
    // Internal governance docs → neutral names (these docs are not exported with the public repo)
    {
        id: "gov-paths",
        from: /docs\/governance\/12-product-charter\.md/g,
        to: "product boundary spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/13-package-boundaries\.md/g,
        to: "package boundary spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/16-m1-brief\.md/g,
        to: "design delivery spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/17-stitch-baseline\.md/g,
        to: "visual baseline spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/19-m2-plan\.md/g,
        to: "page delivery spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/21-m3-plan\.md/g,
        to: "theme delivery spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/26-m8-4-player-spec\.md/g,
        to: "player spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/28-m8-card-split\.md/g,
        to: "card split spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/04-architecture\.md/g,
        to: "architecture spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/11-team-org\.md/g,
        to: "collaboration spec",
    },
    // Bare doc filenames in source that omit the docs/governance/ prefix
    {
        id: "gov-paths",
        from: /\b16-m1-brief(?:\.md)?/g,
        to: "design delivery spec",
    },
    {
        id: "gov-paths",
        from: /\b19-m2-plan(?:\.md)?/g,
        to: "page delivery spec",
    },
    {
        id: "gov-paths",
        from: /\b20-m2-resplit(?:\.md)?/g,
        to: "phase split spec",
    },
    {
        id: "gov-paths",
        from: /\b21-m3-plan(?:\.md)?/g,
        to: "theme delivery spec",
    },
    {
        id: "gov-paths",
        from: /\b26-m8-4-player-spec(?:\.md)?/g,
        to: "player spec",
    },
    {
        id: "gov-paths",
        from: /\b28-m8-card-split(?:\.md)?/g,
        to: "card split spec",
    },
    {
        id: "gov-paths",
        from: /\bm80-csp-media-src-20261112\.md/g,
        to: "CSP spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/schema\/article\.schema\.ts/g,
        to: "rules/content-contract.md",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\/\*\*/g,
        to: "project spec",
    },
    {
        id: "gov-paths",
        from: /docs\/governance\//g,
        to: "project spec",
    },
    {
        id: "gov-paths",
        from: /docs\/_data\//g,
        to: "test-results/data/",
    },
    {
        id: "gov-paths",
        from: /test-results\/data\/m80-audio-source-audit-/g,
        to: "test-results/data/audio-source-audit-",
    },
    {
        id: "gov-paths",
        from: /dogeared\/\.claude\/DESIGN\.md/g,
        to: "legacy design doc",
    },
    {
        id: "gov-paths",
        from: /archive\/DESIGN\.md/g,
        to: "legacy design doc",
    },
    {
        id: "gov-paths",
        from: /\.claude\/DESIGN\.md/g,
        to: "docs/DESIGN.md",
    },
    {
        id: "gov-paths",
        from: /\.claude\/\*\*/g,
        to: "AI config",
    },
    {
        id: "gov-paths",
        from: /\.agents\/skills\/\*\*/g,
        to: "agent skills config",
    },
    {
        id: "gov-paths",
        from: /\.agents\/\*\*/g,
        to: "agent config",
    },
    {
        id: "gov-paths",
        from: /\.claude\//g,
        to: "AI config",
    },
    {
        id: "gov-paths",
        from: /\.agents\/skills\//g,
        to: "agent skills config",
    },
    {
        id: "gov-paths",
        from: /\.agents\//g,
        to: "agent config",
    },
    // Decision records (including references left after path-rule replacement)
    {
        id: "decision-log",
        from: /decision-log\.md/g,
        to: "decision log",
    },
    {
        id: "decision-log",
        from: /decision[ -]log/gi,
        to: "decision log",
    },
    // Numbered placeholders
    {
        id: "id-placeholder",
        from: /\bD-(?:[Xx]{4}|[Nn]{4})\b/g,
        to: "decision number",
    },
    {
        id: "id-placeholder",
        from: /\bH-(?:[Xx]{2})\b/g,
        to: "known item number",
    },
    {
        id: "gov-id-combined",
        from: /\bD-D\s*\u51b3\u7b56\s*\u2460/g,
        to: "existing decision 1",
    },
    {
        id: "gov-id-combined",
        from: /\bD-E\s*①/g,
        to: "existing decision 1",
    },
    {
        id: "gov-id-combined",
        from: /\u51b3\u7b56\s*D-D\s*\u2460/g,
        to: "existing decision 1",
    },
    {
        id: "gov-id-combined",
        from: /\bD-D\s*①/g,
        to: "existing decision 1",
    },
    {
        id: "gov-id-combined",
        from: /\u51b3\u7b56\s*D-D\b/g,
        to: "existing decision",
    },
    // HTML comments containing only a number are removed entirely
    {
        id: "gov-id-comment",
        from: new RegExp(String.raw`<!--\s*(?:${GOV_ANY}\s*(?:[·,\uff0c/]\s*)?)+-->`, "g"),
        to: "",
    },
    // Milestone ranges combined with M/D
    {
        id: "gov-id-combined",
        from: new RegExp(
            String.raw`\b${GOV_M}(?:[ \t]*(?:\u2026|\.{2,}|[\u2013\u2014~\uff5e]|\u81f3|\u5230)[ \t]*${GOV_M})+\b`,
            "g",
        ),
        to: "early phase",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}[ \t]*[/\uff0f][ \t]*[0-9]+[a-z]?(?![0-9A-Za-z_-])`, "g"),
        to: "this phase",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*[/\uff0f]\s*${GOV_D}\s*[\u8d77\u540e]`, "g"),
        to: "since that version",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*\u51b3\u7b56\s*${GOV_D}\b`, "g"),
        to: "existing decision",
    },
    {
        id: "gov-id-combined",
        from: new RegExp(String.raw`\b${GOV_M}\s*[/\uff0f]\s*${GOV_D}\b`, "g"),
        to: "existing decision",
    },
    // Slash-separated lists merged by strongest semantic whole
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_D}(?:${GOV_SLASH}${GOV_ANY})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "existing decision",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_ANY}(?:${GOV_SLASH}${GOV_ANY})*${GOV_SLASH}${GOV_D}(?:${GOV_SLASH}${GOV_ANY})*(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "existing decision",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_H}(?:${GOV_SLASH}${GOV_ANY})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "existing deferred item",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_ANY}(?:${GOV_SLASH}${GOV_ANY})*${GOV_SLASH}${GOV_H}(?:${GOV_SLASH}${GOV_ANY})*(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "existing deferred item",
    },
    {
        id: "gov-id-slash-list",
        from: new RegExp(
            String.raw`(?<![A-Za-z0-9_-])${GOV_M}(?:${GOV_SLASH}${GOV_M})+(?![A-Za-z0-9_-])`,
            "g",
        ),
        to: "this phase",
    },
    // Pure numbered parentheses and range parentheses removed entirely
    {
        id: "gov-id-paren",
        from: new RegExp(String.raw`[\uff08(]\s*(?:${GOV_ANY}\s*(?:[/\uff0f\u3001,\uff0c·]\s*)?)+[\uff09)]`, "g"),
        to: "",
    },
    {
        id: "gov-id-paren",
        from: new RegExp(String.raw`[\uff08(]\s*${GOV_M}\s*[\u8d77\u540e]\s*[\uff09)]`, "g"),
        to: "",
    },
    // Parentheses starting with a number: keep parentheses and following text
    {
        id: "gov-id-label",
        from: new RegExp(String.raw`([\uff08(]\s*)${GOV_ANY}\s*[\uff0c,]\s*`, "g"),
        to: "$1",
    },
    // Retain semantics when a number is followed by "de"
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_D}[ \t]*\u7684`, "g"),
        to: "existing decision ",
    },
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_H}[ \t]*\u7684`, "g"),
        to: "existing deferred item ",
    },
    {
        id: "gov-id-possessive",
        from: new RegExp(String.raw`${GOV_M}[ \t]*\u7684`, "g"),
        to: "this phase ",
    },
    // Time/Direction suffixes
    {
        id: "gov-id-time",
        from: new RegExp(String.raw`(?:\u81ea\s*)?${GOV_ANY}[ \t]*[\u8d77\u540e]`, "g"),
        to: "later",
    },
    {
        id: "gov-id-time",
        from: new RegExp(String.raw`(?:\u81ea\s*)?${GOV_ANY}[ \t]*\u524d`, "g"),
        to: "earlier",
    },
    // Remove trailing "· ID"
    {
        id: "gov-id-label",
        from: new RegExp(
            String.raw`[ \t]*·[ \t]*${GOV_ANY}(?:[ \t]*[/\uff0f][ \t]*${GOV_ANY})*[ \t]*(?=[\uff09)])`,
            "g",
        ),
        to: "",
    },
    // Remove ID tags following line starts or separators
    {
        id: "gov-id-label",
        from: new RegExp(
            `((?:${GOV_LINE_PREFIX}|${GOV_SEP})[ \t]*)${GOV_ANY}[ \t]*(?:[:\uFF1A\u00B7][ \t]*|[ \t]+)`,
            "gm",
        ),
        to: "$1",
    },
    // Replace remaining IDs with neutral terms
    {
        id: "decision-id",
        from: new RegExp(String.raw`\b${GOV_D}\b`, "g"),
        to: "existing decision",
    },
    {
        id: "open-item-id",
        from: new RegExp(String.raw`\b${GOV_H}\b`, "g"),
        to: "existing deferred item",
    },
    {
        id: "milestone-id",
        from: new RegExp(String.raw`\b${GOV_M}\b`, "g"),
        to: "this phase",
    },
    {
        id: "decision-id",
        from: /\bD-(?=[0-9A-Za-z]*[A-Za-z])[0-9A-Za-z]+\b/g,
        to: "existing decision",
    },
    // Text cleanup: only collapse spaces and dangling punctuation around replacement terms (do not touch ASCII symbols or original layout)
    {
        id: "gov-tidy",
        from: /(existing decision|existing deferred item|this phase|early phase|earlier|later)(?:[ \t]*[\u00b7\u3001,\uff0c;\uff1b/\uff0f][ \t]*\1)+/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /`?decision log`?[ \t]*(?=existing decision)/g,
        to: "",
    },
    {
        id: "gov-tidy",
        from: /\u6302\u8d77\u4e8b\u9879\u767b\u8bb0[ \t]*(?=existing deferred item)/g,
        to: "",
    },
    {
        id: "gov-tidy",
        from: /([\u4e00-\u9fff])[ \t]+((?:existing decision|existing deferred item|this phase|early phase|decision log|decision number|known item number|later|earlier))/g,
        to: "$1$2",
    },
    {
        id: "gov-tidy",
        from: /((?:existing decision|existing deferred item|this phase|early phase|decision log|decision number|known item number|later|earlier))[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
    {
        id: "gov-tidy",
        from: /[ \t]+([\uff0c\u3002\u3001\uff1b\uff1a\uff01\uff1f\uff09])/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /([\uff08\u300c\u300e\u300a])[ \t]+/g,
        to: "$1",
    },
    {
        id: "gov-tidy",
        from: /\uff08[ \t]*[\u3001\uff0c,\u00b7\uff1b;\uff1a:]+[ \t]*/g,
        to: "(",
    },
    {
        id: "gov-tidy",
        from: /[ \t]*[\u3001\uff0c,\u00b7\uff1b;\uff1a:]+\uff09[ \t]*/g,
        to: ")",
    },
];

// Raw stage names M1–M8 → neutral phrasing; protect path data and matrix formulas before application
const BARE_M_BOUNDARY = String.raw`(?<![A-Za-z0-9_-])M[1-8](?![0-9A-Za-z_-])`;
const BARE_M_REWRITES = [
    {
        id: "bare-stage-range",
        from: /(?<![A-Za-z0-9_-])M[1-8](?:[ \t]*(?:[\u2013\u2014~-]|\u81f3|\u5230)[ \t]*M[1-8])+(?![0-9A-Za-z_-])/g,
        to: "early phase",
    },
    {
        id: "bare-stage-english",
        from: /\bM2[ \t]+neither\b/g,
        to: "the current implementation neither",
    },
    {
        id: "bare-stage-leave",
        from: /\u7559[ \t]*M[1-8](?![0-9A-Za-z_-])/g,
        to: "deferred",
    },
    {
        id: "bare-stage-unit",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u9636\u6bb5/g,
        to: "this phase",
    },
    {
        id: "bare-stage-unit",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u65f6\u4ee3/g,
        to: "this phase",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u4e4b\u524d/g,
        to: "earlier",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u4e4b\u540e/g,
        to: "later",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u524d(?![\u7aef\u9762\u671f\u7f00])/g,
        to: "earlier",
    },
    {
        id: "bare-stage-relative",
        from: /(?<![A-Za-z0-9_-])M[1-8][ \t]*\u540e(?![\u7aef\u9762\u7eed\u671f\u7f00])/g,
        to: "later",
    },
    {
        id: "bare-stage",
        from: new RegExp(BARE_M_BOUNDARY, "g"),
        to: "this phase",
    },
    {
        id: "bare-stage-tidy",
        from: /([\u4e00-\u9fff])[ \t]+(this phase|earlier|later|early phase|deferred)/g,
        to: "$1$2",
    },
    {
        id: "bare-stage-tidy",
        from: /(this phase|earlier|later|early phase|deferred)[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
];

// Internal work cards / pages / risk IDs (N/P/R/C family) are not exported; public contract IDs P1–P10, N1–N12, C1–C3, R1–R11 are excluded from this
const INTERNAL_CODE_SRC = String.raw`(?<![A-Za-z0-9_#-])(?:P-(?:\d{2}|RD)|P\d+-[0-9A-Za-z]+(?:[/\uff0f]\d{2})*|N-\d+[a-z]?|R-\d{2}|R\d+-\d{2}|C-\d+[a-z]?|C\d{2})(?![A-Za-z0-9_-])`;
const INTERNAL_CODE_RE = new RegExp(INTERNAL_CODE_SRC, "g");
const INTERNAL_DROP = "\uE010";

const INTERNAL_CODE_PHRASES = [
    {
        id: "internal-code-phrase",
        from: /\bC01['’]s\b/g,
        to: "the notice's",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-05[ \t]*\u8d77\u5f52\u8bbe\u8ba1\u7cfb\u7edf/g,
        to: "now part of the design system",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-06[ \t]*\u968f\u7b14[ \t]*\/[ \t]*P-07[ \t]*\u8d5e\u8d4f/g,
        to: "essays / donations",
    },
    {
        id: "internal-code-phrase",
        from: /\bV-01[ \t]*\/[ \t]*P-09[ \t]*\u884c/g,
        to: "V-01 / mobile row",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-09[ \t]*24[ \t]*\u7ec4\u5408/g,
        to: "mobile 24 combinations",
    },
    {
        id: "internal-code-phrase",
        from: /\u662f[ \t]*P2-01…P2-05/g,
        to: "matches the page structure contract",
    },
    {
        id: "internal-code-phrase",
        from: /§2\.2[ \t]*P2-06/g,
        to: "§2.2 page specifics",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-(?:05|06)[ \t]*\u7684\u9a8c\u6536\u662f/g,
        to: "the acceptance criterion is",
    },
    {
        id: "internal-code-phrase",
        from: /\bP-06[ \t]*\/[ \t]*P-07[ \t]*\u540c\u4e00\u5224\u636e/g,
        to: "same criterion for other pages",
    },
    {
        id: "internal-code-phrase",
        from: /\bP5-01[ \t]*\/[ \t]*P5-02[ \t]*\u7684/g,
        to: "existing",
    },
    {
        id: "internal-code-phrase",
        from: /\u7531[ \t]*P3-a[ \t]*\u7edf\u4e00\u6e05/g,
        to: "cleared by the caller",
    },
    {
        id: "internal-code-phrase",
        from: /\bC21[ \t]*\/[ \t]*C27[ \t]*\/[ \t]*C28[ \t]*\u5171\u7528/g,
        to: "shared by three pages",
    },
    {
        id: "internal-code-phrase",
        from: /\u4e0e[ \t]*C-1[ \t]*\/[ \t]*C-2[ \t]*\u5176\u4f59\u9875/g,
        to: "like the other pages",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*\u6536\u53e3[ \t]*——[ \t]*/g,
        to: "",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*\u7684\u76f4\u63a5\u6210\u56e0/g,
        to: "direct cause of this issue",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-47[ \t]*\u7684\u771f\u5b9e\u98ce\u9669/g,
        to: "real risk of this convention",
    },
    {
        id: "internal-code-phrase",
        from: /\bR-31[ \t]*\u660e\u786e\u8981\u6c42/g,
        to: "the budget constraint requires",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-2b\uff082026-11-20\uff09\u628a/g,
        to: "on 2026-11-20 ",
    },
    {
        id: "internal-code-phrase",
        from: /\u4e0e[ \t]*R-31[ \t]*\u5df2\u7ecf\u628a\u8d26\u7b97\u5230/g,
        to: "already accounted for",
    },
    {
        id: "internal-code-phrase",
        from: /`risks\.md`[ \t]+R-31\uff08([^\uff09\n]+)\uff09\u3001R-34\uff08([^\uff09\n]+)\uff09/g,
        to: "`risks.md` ($1, $2)",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-7[ \t]*\u4e4b\u524d/g,
        to: "earlier",
    },
    {
        id: "internal-code-phrase",
        from: /\bN-7[ \t]*\u4e4b\u540e/g,
        to: "later",
    },
    {
        id: "internal-code-phrase",
        from: /\u4e0e[ \t]*P-06[ \t]*\u540c\u4e00\u5957\u9aa8\u67b6/g,
        to: "same skeleton as the essay adapter",
    },
];

const INTERNAL_CODE_CLEANUP = [
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*\u7684[ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*\u8d77[ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`${INTERNAL_DROP}(?:[ \t]*[/\uff0f\u3001,\uff0c·…—–~-][ \t]*${INTERNAL_DROP})+`,
            "g",
        ),
        to: INTERNAL_DROP,
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`[\uff08(][ \t/\uff0f\u3001,\uff0c;\uff1b:\uff1a·…—–~-]*${INTERNAL_DROP}[ \t/\uff0f\u3001,\uff0c;\uff1b:\uff1a·…—–~-]*[\uff09)]`,
            "g",
        ),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`\[[ \t]*${INTERNAL_DROP}[ \t]*\][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*[/\uff0f][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(
            String.raw`(?<![/\\])[ \t]*[/\uff0f][ \t]*${INTERNAL_DROP}(?=[ \t]*(?:[\uff09)\]]|[,\uff0c\u3002\uff1b;\uff1a:|]|$))`,
            "gm",
        ),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]*[\uff1a:·—–-][ \t]*`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`([\u4e00-\u9fff\uff08(])[ \t]*${INTERNAL_DROP}[ \t]*`, "g"),
        to: "$1",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(String.raw`${INTERNAL_DROP}[ \t]+`, "g"),
        to: "",
    },
    {
        id: "internal-code-cleanup",
        from: new RegExp(INTERNAL_DROP, "g"),
        to: "",
    },
    {
        id: "internal-code-tidy",
        from: /(\u65e2\u6709\u51b3\u7b56|\u65e2\u6709\u4e8b\u9879|\u8be5\u9636\u6bb5|\u65e9\u671f\u9636\u6bb5)(?:[ \t]*[·\u3001,\uff0c;\uff1b/\uff0f][ \t]*(?:\u65e2\u6709\u51b3\u7b56|\u65e2\u6709\u4e8b\u9879|\u8be5\u9636\u6bb5|\u65e9\u671f\u9636\u6bb5))+/g,
        to: (match) =>
            match.includes("\u65e2\u6709\u51b3\u7b56")
                ? "existing decision"
                : match.includes("\u65e2\u6709\u4e8b\u9879")
                  ? "existing deferred item"
                  : match.includes("\u65e9\u671f\u9636\u6bb5")
                    ? "early phase"
                    : "this phase",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]*[\u3001\uff0c\uff1b;·][ \t]*(?=\uff09)/g,
        to: "",
    },
    {
        id: "internal-code-tidy",
        from: /\uff08[ \t]*[\u3001\uff0c\uff1b;·\uff1a]+[ \t]*/g,
        to: "(",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]*[\u3001\uff0c\uff1b;][ \t]*(?=\|)/g,
        to: " ",
    },
    {
        id: "internal-code-tidy",
        from: /[ \t]+([\uff0c\u3002\u3001\uff1b\uff1a\uff01\uff1f\uff09])/g,
        to: "$1",
    },
    {
        id: "internal-code-tidy",
        from: /([\u4e00-\u9fff])[ \t]+([\u300c\u300e\u300a])/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /([\u4e00-\u9fff])[ \t]+(\u8be5\u95ee\u9898|\u5176\u5b83\u9875\u9762|\u8be5\u7ea6\u5b9a|\u4e09\u9875\u5171\u7528|\u6b64\u524d|\u6b64\u540e|\u8be5\u9636\u6bb5|\u65e9\u671f\u9636\u6bb5|\u7559\u5f85\u540e\u7eed)/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /(\u8be5\u95ee\u9898|\u5176\u5b83\u9875\u9762|\u8be5\u7ea6\u5b9a|\u4e09\u9875\u5171\u7528|\u6b64\u524d|\u6b64\u540e|\u8be5\u9636\u6bb5|\u65e9\u671f\u9636\u6bb5|\u7559\u5f85\u540e\u7eed)[ \t]+([\u4e00-\u9fff])/g,
        to: "$1$2",
    },
    {
        id: "internal-code-tidy",
        from: /([\uff08\u300c\u300e\u300a])[ \t]+/g,
        to: "$1",
    },
];

// Convert internal process terminology (task cards / kanban / collaborative roles) to neutral phrasing during export
const WORKFLOW_WORDING_REWRITES = [
    // This card
    { id: "workflow-wording", from: /\uff08\u672c\u5361\u6838\u5fc3\uff09/g, to: " (core constraint)" },
    { id: "workflow-wording", from: /\u672c\u5361\u6838\u5fc3/g, to: "core constraint" },
    { id: "workflow-wording", from: /\uff08\u672c\u5361\u7684\u6838\u5fc3\u5224\u636e\uff09/g, to: " (core criterion)" },
    { id: "workflow-wording", from: /\uff08\u672c\u5361\uff09/g, to: "" },
    { id: "workflow-wording", from: /\u672c\u5361\u4e13\u9879/g, to: "this task" },
    { id: "workflow-wording", from: /\u672c\u5361\u9a8c\u6536/g, to: "this acceptance" },
    { id: "workflow-wording", from: /\u672c\u5361\u8bc1\u636e/g, to: "this evidence" },
    { id: "workflow-wording", from: /\u672c\u5361\u6388\u6743/g, to: "this authorization" },
    { id: "workflow-wording", from: /\u672c\u5361\u8bc4\u8bba/g, to: "review comment" },
    { id: "workflow-wording", from: /\u672c\u5361\u5224\u636e/g, to: "this criterion" },
    { id: "workflow-wording", from: /\u672c\u5361\u7684\u4e3b\u573a/g, to: "focus of this change" },
    { id: "workflow-wording", from: /(?<!\u8d26)\u672c\u5361/g, to: "this change" },
    // Card face / Card face §...
    { id: "workflow-wording", from: /\u5224\u636e\uff08\u5361\u9762 §\u9a8c\u6536\uff09\uff1a/g, to: "Criterion: " },
    { id: "workflow-wording", from: /\u5224\u636e\uff08\u5361\u9762\uff09\uff1a/g, to: "Criterion: " },
    { id: "workflow-wording", from: /\uff08\u5361\u9762\u786c\u8981\u6c42\uff09/g, to: " (hard requirement)" },
    {
        id: "workflow-wording",
        from: /\uff08\u5361\u9762 §\u9636\u6bb5 a-1 \/ \u9a8c\u6536\u6807\u51c6 §3\.4 M-05\u3001M-09\uff09/g,
        to: "",
    },
    { id: "workflow-wording", from: /\uff08\u5361\u9762[^\uff09\n]*\uff09/g, to: "" },
    { id: "workflow-wording", from: /\u5361\u9762/g, to: "" },
    // Task card / Kanban process
    { id: "workflow-wording", from: /\uff08\u5361\u7c92\u5ea6\uff09/g, to: " (single-change granularity)" },
    { id: "workflow-wording", from: /\u5361\u7c92\u5ea6/g, to: "single-change granularity" },
    { id: "workflow-wording", from: /\u5361\u7eaa\u5f8b/g, to: "change discipline" },
    { id: "workflow-wording", from: /\u5361\u8bc4\u8bba/g, to: "review comment" },
    { id: "workflow-wording", from: /\u5361\u9a8c\u6536/g, to: "acceptance" },
    { id: "workflow-wording", from: /\u5361\u6807 done/g, to: "task marked done" },
    { id: "workflow-wording", from: /\u770b\u5361\u72b6\u6001/g, to: "check task status" },
    { id: "workflow-wording", from: /\u5361\u540d/g, to: "name" },
    {
        id: "workflow-wording",
        from: /\u5728 `blog2` \u677f\u5f00\u5361\uff0c\u5361\u91cc\u5fc5\u987b\u5199/g,
        to: "must be written when creating a task",
    },
    { id: "workflow-wording", from: /\u5199\u8fdb\u5361\u91cc/g, to: "write into the task" },
    { id: "workflow-wording", from: /\u5355\u72ec\u5f00\u5361/g, to: "track separately" },
    { id: "workflow-wording", from: /\u53e6\u5f00\u5361/g, to: "track separately" },
    { id: "workflow-wording", from: /\u5361\u5185 finding[ \t]*/g, to: "review finding" },
    { id: "workflow-wording", from: /\u7531\u5361\u5185\u624b\u52a8\u8dd1/g, to: "run manually" },
    {
        id: "workflow-wording",
        from: /\u5728\u5361\u5185\u5220\u9664\u8be5\u6587\u4ef6/g,
        to: "delete the file in this change",
    },
    { id: "workflow-wording", from: /\u56db\u5f20\u5361\u5404\u81ea/g, to: "each of the four changes" },
    { id: "workflow-wording", from: /\u6765\u6e90\u5361/g, to: "source change" },
    { id: "workflow-wording", from: /\u5404\u5361/g, to: "each change" },
    {
        id: "workflow-wording",
        from: /\u6bcf\u5f20\u5361\u7684\u7b2c\u4e00\u6b21\u95e8\u7981\u675f/g,
        to: "the first gate bundle for each change",
    },
    { id: "workflow-wording", from: /\u6bcf\u5361\u95e8\u7981\u675f/g, to: "the gate bundle for each change" },
    { id: "workflow-wording", from: /\u4e00\u5f20\u5361 = \u4e00\u4e2a\u8def\u7531/g, to: "one change = one route" },
    { id: "workflow-wording", from: /\u4e00\u5f20\u5361\u628a\u72b6\u6001\u7ea7\u57fa\u7ebf/g, to: "one change updates the state-level baseline" },
    { id: "workflow-wording", from: /\u53f6\u5b50\u5361/g, to: "leaf change" },
    { id: "workflow-wording", from: /\u53d1\u5e03\u5361/g, to: "release process" },
    { id: "workflow-wording", from: /\u5305\u5361/g, to: "package release process" },
    { id: "workflow-wording", from: /\u8bc4\u5ba1\u5361/g, to: "review" },
    { id: "workflow-wording", from: /\u5f52\u6863\u5361/g, to: "archive page" },
    { id: "workflow-wording", from: /\u5e76\u884c\u5361/g, to: "parallel change" },
    { id: "workflow-wording", from: /\u540e\u7eed\u5361/g, to: "follow-up change" },
    { id: "workflow-wording", from: /\u7b2c 14 \u5361\u9a8c\u6536/g, to: "acceptance item 14" },
    { id: "workflow-wording", from: /\u628a\u503a\u5199\u5728\u5361\u4e0a/g, to: "record tech debt in docs" },
    { id: "workflow-wording", from: /\uff08\u5361 \+ \u7406\u7531\uff09/g, to: " (change + rationale)" },
    { id: "workflow-wording", from: /\u4f46\u8981\u6709\u5361 \+ \u8bc1\u636e/g, to: "but with a change + evidence" },
    { id: "workflow-wording", from: /\uff08\u5c5e\u8be5\u9636\u6bb5\u5361\uff09/g, to: " (part of this phase)" },
    { id: "workflow-wording", from: /\u8be5\u9636\u6bb5\u7684\u9875\u9762\u5361/g, to: "page changes in this phase" },
    {
        id: "workflow-wording",
        from: /\u53e6\u5f00\u6309 CSS \u58f0\u660e\u4f4d\u7f6e\u89e3\u6790\u7684\u5361/g,
        to: "track separately to resolve by CSS declaration order",
    },
    { id: "workflow-wording", from: /\u5144\u5f1f\u5361/g, to: "sibling task" },
    { id: "workflow-wording", from: /\u591a\u5f20\u5361\u540c\u65f6/g, to: "multiple changes at once" },
    { id: "workflow-wording", from: /\u5361\u7684\u72b6\u6001/g, to: "task status" },
    { id: "workflow-wording", from: /\u6309\u5361\u62c6\u5f00/g, to: "split by change" },
    { id: "workflow-wording", from: /\u540c\u5361\u5220\u9664/g, to: "delete in the same change" },
    { id: "workflow-wording", from: /\u65e2\u6709\u5361\u7ef4\u62a4/g, to: "existing workflow maintenance" },
    { id: "workflow-wording", from: /\u5176\u5b83\u5361/g, to: "other changes" },
    { id: "workflow-wording", from: /\u6539\u4e4b\u524d\u5148\u8bfb\u5361/g, to: "read the docs before changing" },
    { id: "workflow-wording", from: /\u9875\u5934\u5c40\u90e8\u5361/g, to: "header-local change" },
    {
        id: "workflow-wording",
        from: /\u8be5\u9636\u6bb5\u5361\u7247\u7684\u9a8c\u6536\u6761\u6b3e/g,
        to: "acceptance terms for this phase",
    },
    {
        id: "workflow-wording",
        from: /`\u534f\u4f5c\u89c4\u8303` §5\.2 \u7684\u4ea4\u63a5\u4e09\u4ef6\u5957\u540c\u53e3\u5f84/g,
        to: "consistent delivery wording",
    },
    { id: "workflow-wording", from: /\u5df2\u5728 report\.md \u8bb0\u4e3a\u9057\u7559/g, to: "recorded as legacy" },
    { id: "workflow-wording", from: /\u5df2\u5728 report\.md \u8bb0\u4e3a\u5f85\u51b3\u9879/g, to: "recorded as pending" },
    { id: "workflow-wording", from: /\u4f9b report\.md \u5f15\u7528/g, to: "for report reference" },
    // Process completion point
    { id: "workflow-wording", from: /docs-misc-sync \u6536\u53e3\u65f6/g, to: "at the most recent inventory" },
    { id: "workflow-wording", from: /\u4ece\u8be5\u9636\u6bb5\u6536\u53e3\u7684/g, to: "from the completion of this phase" },
    { id: "workflow-wording", from: /\u6536\u53e3\u65f6/g, to: "on completion" },
    // Collaborative roles and internal kanban names
    { id: "workflow-wording", from: /PO\uff08\u9879\u76ee\u8d1f\u8d23\u4eba\uff09/g, to: "site owner" },
    {
        id: "workflow-wording",
        from: /PO[ \t]+(?=[\u4e00-\u9fff\uff08\u300c])/g,
        to: "site owner",
    },
    { id: "workflow-wording", from: /\bPO\b/g, to: "site owner" },
    {
        id: "workflow-wording",
        from: /\u811a\u672c\uff1a`~\/\.hermes\/profiles\/blog-design\/cache\/scratch\/probe-atoms\.py`/g,
        to: "Verification: local temp script probe-atoms.py",
    },
    {
        id: "workflow-wording",
        from: /\u53d6\u8bc1\u811a\u672c\u5728 `~\/\.hermes\/profiles\/blog-design\/cache\/scratch\/`/g,
        to: "evidence scripts live in a local temp directory",
    },
    { id: "workflow-wording", from: /`blog-design`/g, to: "Design" },
    { id: "workflow-wording", from: /\bblog-design\b/g, to: "Design" },
    { id: "workflow-wording", from: /`blog-platform`/g, to: "Platform" },
    { id: "workflow-wording", from: /\bblog-platform\b/g, to: "Platform" },
    { id: "workflow-wording", from: /`blog-fe`/g, to: "Frontend" },
    { id: "workflow-wording", from: /\bblog-fe\b/g, to: "Frontend" },
    { id: "workflow-wording", from: /`blog-qa`/g, to: "QA" },
    { id: "workflow-wording", from: /\bblog-qa\b/g, to: "QA" },
    { id: "workflow-wording", from: /`blog-pm`\uff08\u9a8c\u6536\uff09/g, to: "acceptance review" },
    { id: "workflow-wording", from: /`blog-pm`/g, to: "acceptance review" },
    { id: "workflow-wording", from: /\bblog-pm\b/g, to: "acceptance review" },
    {
        id: "workflow-wording",
        from: /\u4ea7\u51fa\u4eba\uff1a\u9879\u76ee\u9a8c\u6536\uff08\u95e8\u7981\u76d8\u70b9\uff09/g,
        to: "Produced by: maintainer (gate inventory)",
    },
    {
        id: "workflow-wording",
        from: /\bPM\b[ \t]+(?=[\u4e00-\u9fff\uff08\u300c])/g,
        to: "acceptance review",
    },
    { id: "workflow-wording", from: /\bPM\b/g, to: "acceptance review" },
    {
        id: "workflow-wording",
        from: /([\u4e00-\u9fff])[ \t]+(\u9879\u76ee\u8d1f\u8d23\u4eba|\u9879\u76ee\u9a8c\u6536|\u6700\u8fd1\u4e00\u6b21\u76d8\u70b9\u65f6)/g,
        to: "$1$2",
    },
    {
        id: "workflow-wording",
        from: /(\u9879\u76ee\u8d1f\u8d23\u4eba|\u9879\u76ee\u9a8c\u6536|\u6700\u8fd1\u4e00\u6b21\u76d8\u70b9\u65f6)[ \t]+(?=[\u4e00-\u9fff\uff08\u300c])/g,
        to: "$1",
    },
];

// Remove acceptance item IDs (M-xx) and QA document section references during export
const ACCEPTANCE_REF_REWRITES = [
    {
        id: "acceptance-ref",
        from: /\uff08acceptance-standard §2\.2 \u9875\u9762\u4e13\u9879 \+ §3\.4 M-01…M-16 \u4e2d\n \* \u672c\u9875\u65b0\u589e\u7684\u90e8\u5206\uff09/g,
        to: "(the part added by this page)",
    },
    { id: "acceptance-ref", from: /\/\* \/ M-\d{2}\uff1a/g, to: "/* " },
    { id: "acceptance-ref", from: /\/\* M-\d{2}\uff1a/g, to: "/* " },
    { id: "acceptance-ref", from: /\/\/ M-\d{2}\uff1a/g, to: "// " },
    { id: "acceptance-ref", from: /\uff08M-\d{2}\uff09/g, to: "" },
    { id: "acceptance-ref", from: /M-\d{2}\uff1a/g, to: "" },
    { id: "acceptance-ref", from: /acceptance-standard/g, to: "acceptance standard" },
    { id: "acceptance-ref", from: /\uff08QA §[^\uff09\n]*\uff09/g, to: "" },
    { id: "acceptance-ref", from: /QA §[^\s\uff0c\u3002\uff1b\uff09]*/g, to: "" },
];

const PACKAGE_IDENTITY_RE =
    /@marxchou(?:\\?\/|%2F)dogeared-[a-z0-9*._-]*|marxchou-dogeared-[a-z0-9*._-]*/gi;

const PLACEHOLDER_VALUE_RE =
    /^(?:|\.{2,}|<[^>]*>|\{\{[^}]*\}\}|\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|undefined|null|true|false|--[a-z0-9-]+|(?:your|example|sample|placeholder|changeme|change-me|dummy|fake|test|mock|redacted|todo|none)[-_ ]?.*|(?:secret|password|passwd|token|apikey|api[_-]?key|key)(?:[-_ ]?(?:here|value|placeholder|example|change[-_]?me|xxx))?|x{3,}|\*{3,}|-+)$/i;

const HARDCODED_ASSIGN_RE =
    /(?<![A-Za-z0-9_])(?:["']?)(?:(?:[A-Z][A-Z0-9]*_)+(?:PASSWORD|PASSWD|TOKEN|SECRET|KEY|PAT)(?:_V[0-9A-Z]+)?|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|client[_-]?secret|secret|password|passwd|(?:auth|access|refresh|api)[_-]?token|token)(?:["']?)\s*[:=]\s*(?:(["'])([^"'\n]{6,})\1|([A-Za-z0-9_\-/+=]{12,}))/i;
const HARDCODED_ASSIGN_ALL_RE = new RegExp(HARDCODED_ASSIGN_RE.source, "gi");
const BENIGN_KEY_NAME_RE =
    /(?:^|_)(?:STORAGE|CACHE|STATION|VOLUME|THEME|LOCALE|SCHEMA|SORT|PRIMARY|FOREIGN|PUBLIC|MAP|COOKIE|ANNOTATION|ANNOTATIONS|TRACK)_KEY$/i;

const SECRET_RESIDUAL_CHECKS = [
    {
        id: "Secrets/credentials: private key block",
        re: /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY(?: BLOCK)?-----/,
    },
    {
        id: "Secrets/credentials: GitHub token",
        re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/,
    },
    { id: "Secrets/credentials: npm token", re: /\bnpm_[A-Za-z0-9]{30,}\b/ },
    {
        id: "Secrets/credentials: AWS access key",
        re: /\b(?:AKIA|ASIA|AIDA|AROA|AIPA|ANPA|ANVA|APKA|ASCA)[A-Z0-9]{16}\b/,
    },
    { id: "Secrets/credentials: Slack token", re: /\bxox[baprs]-[0-9A-Za-z-]{10,}(?![0-9A-Za-z-])/ },
    {
        id: "Secrets/credentials: Google API key",
        re: /\bAIza[0-9A-Za-z_-]{30,}(?![A-Za-z0-9_-])/,
    },
    {
        id: "Secrets/credentials: sk- model / Stripe key",
        re: /\b(?:sk-[A-Za-z0-9_-]{20,}|(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,})\b/,
    },
    {
        id: "Secrets/credentials: JWT",
        re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
    },
    {
        id: "Secrets/credentials: connection string with username",
        re: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?|amqps?):\/\/[^\s/@:]+(?::[^\s/@]+)?@[^\s/@]+/i,
    },
    {
        id: "Secrets/credentials: URL-embedded basic auth",
        re: /\b[a-z][a-z0-9+.-]*:\/\/[^:\s/@]+:[^@\s/]+@[^\s/@]+/i,
    },
    {
        id: "Secrets/credentials: hardcoded credential assignment",
        re: HARDCODED_ASSIGN_RE,
        skipFile: (rel) =>
            rel === "pnpm-lock.yaml" ||
            /(^|\/)(?:__tests__|fixtures?|test-data|e2e)\//.test(rel) ||
            /\.(?:test|spec)\.[^/]+$/.test(rel),
        accept: (line) => {
            HARDCODED_ASSIGN_ALL_RE.lastIndex = 0;
            for (const match of line.matchAll(HARDCODED_ASSIGN_ALL_RE)) {
                const name = match[0].match(/^["']?([A-Za-z0-9_]+)["']?\s*[:=]/)?.[1] ?? "";
                if (BENIGN_KEY_NAME_RE.test(name)) continue;
                const value = match[2] ?? match[3] ?? "";
                if (PLACEHOLDER_VALUE_RE.test(value)) continue;
                if (match[2] && value.length < 12 && /^[A-Za-z]+$/.test(value)) continue;
                if (!match[2] && (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value))) continue;
                return true;
            }
            return false;
        },
    },
];

// Post-export residual scan (report and fail only, no automatic rewriting)
const RESIDUAL_CHECKS = [
    {
        id: "Personal identifier (except published package name / attribution files)",
        re: /marxchou|mcc\.im|mifsh|zcily/i,
        stripPackageIdentity: true,
        skipAttribution: true,
    },
    { id: "Old brand", re: /zcblog/i },
    { id: "Old account Smart-Chou", re: /Smart-Chou/ },
    { id: "Public repo slug placeholder", re: /yourname\/dogeared(?:-articles)?\b/ },
    { id: "Old brand Marx's Blog", re: /Marx's Blog/ },
    { id: "Old design name marx_s_blog", re: /marx_s_blog/i },
    { id: "Old repo name dogeared-v2", re: /dogeared-v2/i },
    { id: "Personal name", re: /\u5468\u806a/ },
    { id: "Old component directory path", re: /components\/C\// },
    { id: "C-layer internal code", re: /C ?\u5c42/ },
    { id: "Decision ID D-xxxx", re: /\bD-[0-9A-Za-z]+\b/ },
    { id: "Deferred item ID H-xx", re: /\bH-(?:\d{2}|[Xx]{2})\b/ },
    { id: "Milestone M#-#", re: /\bM\d+(?:-[0-9A-Za-z]+)+\b/, protectCode: true },
    {
        id: "Bare stage name M1–M8",
        re: /(?<![A-Za-z0-9_-])M[1-8](?![0-9A-Za-z_-])/,
        protectCode: true,
    },
    {
        id: "Internal ID N/P/R/C",
        re: new RegExp(INTERNAL_CODE_SRC),
        protectCode: true,
        skipFile: (rel) => rel === "pnpm-lock.yaml" || rel.startsWith("public/assets/vendor/"),
    },
    {
        id: "Internal env var code",
        re: /\bM\d+[A-Z0-9]*_[A-Z0-9_]+\b/,
        protectCode: true,
    },
    {
        id: "Output directory code",
        re: /(?:test-results|_reviews)\/(?:[A-Za-z0-9_*-]+\/)*(?:[a-z][a-z0-9]*-)?m\d+[a-z]?(?=[-_/"'`\s)\uff09]|$)/,
        protectCode: true,
    },
    {
        id: "Internal governance doc filename",
        re: /\b(?:16-m1-brief|19-m2-plan|20-m2-resplit|21-m3-plan|26-m8-4-player-spec|28-m8-card-split|m80-csp-media-src-20261112)\b/,
    },
    { id: "Internal task ID t_xxxxxxxx", re: /\bt_[0-9a-f]{8}\b/ },
    {
        id: "Internal process wording",
        re: /(?:(?<!\u8d26)\u672c\u5361|\u5361\u9762|\u5361\u7c92\u5ea6|\u5361\u7eaa\u5f8b|\u5361\u8bc4\u8bba|\u5361\u9a8c\u6536|\u5361\u5185 finding|\u6765\u6e90\u5361|\u53d1\u5e03\u5361|\u5305\u5361|\u8bc4\u5ba1\u5361|\u5f52\u6863\u5361|\u5e76\u884c\u5361|\u540e\u7eed\u5361|\u53f6\u5b50\u5361|\u62c6\u5361|\u5361\u540d|\u5361\u6807 done|\u770b\u5361\u72b6\u6001|\u5404\u5361|\u6bcf\u5361\u95e8\u7981\u675f|\u56db\u5f20\u5361\u5404\u81ea|\u7b2c 14 \u5361)/,
    },
    {
        id: "Internal role title",
        re: /\bPO\b|\bPM\b|\bblog2\b|\bblog-(?:design|pm|fe|qa|platform)\b/,
    },
    { id: "Acceptance item ID M-xx", re: /\bM-\d{2}\b/ },
    { id: "QA doc section reference", re: /QA\s*§|acceptance-standard/ },
    { id: "Governance/review path", re: /docs\/(?:governance|_reviews)\// },
    { id: "Dangling governance path", re: /docs\/internal\// },
    { id: "AI role path", re: /\.claude\/|\.agents\/|\.ai\// },
    {
        id: "Dangling workflow",
        re: /\.github\/workflows\/(?:perf|a11y-pr|a11y-nightly|deploy-matrix|demo|visual-baseline-linux|notify)\.yml/,
    },
    {
        id: "Dangling script",
        re: /scripts\/(?:check-personalization\.mjs|probe-player-contrast\.py|gates\/design-tokens-check\.py)/,
    },
    { id: "decision-log", re: /decision[_-]log/i },
    {
        id: "Chinese/CJK characters",
        re: /[\u3400-\u4dbf\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/,
    },
    ...SECRET_RESIDUAL_CHECKS,
];

const FILENAME_RESIDUAL_CHECKS = [
    {
        id: "Internal code filename",
        re: /(^|[-_.])(?:m\d{1,2}[a-z]?|n\d{1,2}|c\d{1,2}|p\d{1,2}|r\d{1,2}|h-\d{2})(?=[-_.]|$)/i,
    },
    { id: "Single-letter component directory", re: /(^|\/)src\/components\/[A-Z]\// },
];

/* ───────────────────────── Utility Functions ───────────────────────── */

const toPosix = (p) => p.split(path.sep).join("/");

function globToRegExp(glob) {
    let re = "";
    for (let i = 0; i < glob.length; i++) {
        const ch = glob[i];
        if (ch === "*") {
            if (glob[i + 1] === "*") {
                re += ".*";
                i++;
                if (glob[i + 1] === "/") i++;
            } else {
                re += "[^/]*";
            }
        } else {
            re += ch.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
        }
    }
    return new RegExp(`^${re}$`);
}

const matchers = (patterns) => patterns.map((p) => globToRegExp(p));
const matchesAny = (rel, regexps) => regexps.some((re) => re.test(rel));

const WALK_SKIP_DIRS = new Set([
    ".git",
    "node_modules",
    "dist",
    ".astro",
    ".vite-cache",
    ".visual-states",
    "test-results",
    "playwright-report",
    ".team",
    ".claude",
    ".agents",
    "__pycache__",
    ".cache",
    "release-pack",
    "theme-snapshot",
    "tasks",
    "_articles",
    "governance",
    "_reviews",
]);

const WALK_SKIP_PREFIXES = [
    "public/pagefind",
    "public/assets/vendor",
    "src/content/article",
    "src/assets/fonts",
    "src/assets/coverimage",
    "paid-keys",
];

function walkFiles(dir, base = ROOT, out = [], skipPrefixes = WALK_SKIP_PREFIXES) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (WALK_SKIP_DIRS.has(entry.name)) continue;
        const abs = path.join(dir, entry.name);
        const rel = toPosix(path.relative(base, abs));
        if (skipPrefixes.some((p) => rel === p || rel.startsWith(`${p}/`))) continue;
        if (entry.isDirectory()) walkFiles(abs, base, out, skipPrefixes);
        else out.push(rel);
    }
    return out;
}

function listRepoFiles() {
    try {
        const stdout = execFileSync("git", ["ls-files", "-z"], {
            cwd: ROOT,
            encoding: "utf8",
            maxBuffer: 16 * 1024 * 1024,
        });
        return { source: "git ls-files", files: stdout.split("\0").filter(Boolean) };
    } catch {
        return { source: "fs walk", files: walkFiles(ROOT) };
    }
}

const isBinary = (buf) => buf.includes(0);

const isPathData = (value) =>
    /^M[1-8](?:\.\d|\d|\s+[-+]?(?:\d|\.))/.test(value) &&
    /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/.test(value);

function protectCode(text) {
    const guards = [];
    const stash = (match) => {
        const token = `\uE000${guards.length}\uE001`;
        guards.push(match);
        return token;
    };
    text = text
        .replace(/\bd\s*=\s*"[^"\n]*"/g, stash)
        .replace(/\bd\s*=\s*'[^'\n]*'/g, stash)
        .replace(/\bd\s*:\s*"[^"\n]*"/g, stash)
        .replace(/\bd\s*:\s*'[^'\n]*'/g, stash)
        .replace(/\bM[12](?=[ \t]*=[ \t]*\[)/g, stash)
        .replace(/(?<=\bmul\()M[12](?=[ \t]*,)/g, stash)
        .replace(/"([^"\n]*)"/g, (match, inner) =>
            isPathData(inner) ? `"${stash(inner)}"` : match,
        )
        .replace(/'([^'\n]*)'/g, (match, inner) =>
            isPathData(inner) ? `'${stash(inner)}'` : match,
        );
    return {
        text,
        restore(value) {
            return guards.length
                ? value.replace(/\uE000(\d+)\uE001/g, (_, i) => guards[Number(i)])
                : value;
        },
    };
}


const CJK_PUNCTUATION = /[\u3000-\u303f\uff00-\uffef]/;

function normalizeCjkPunctuation(text) {
    let out = text
        .replace(/\u3000/g, " ")
        .replace(/(\S)\uff08/g, "$1 (")
        .replace(/\uff08/g, "(")
        .replace(/\uff09/g, ")")
        .replace(/[\u3001\uff0c]/g, ", ")
        .replace(/\uff1b/g, "; ")
        .replace(/\uff1a/g, ": ")
        .replace(/\u3002/g, ". ")
        .replace(/\uff01/g, "! ")
        .replace(/\uff1f/g, "? ")
        .replace(/[\u300c\u300d\u300e\u300f\u300a\u300b]/g, '"');
    out = out
        .replace(/[ \t]+(?=\n)/g, "")
        .replace(/[ \t]+([.,;:!?)\]])/g, "$1")
        .replace(/,([ \t]*)\)/g, "$1)");
    return out;
}

function applyRewrites(rel, buf, stats) {
    let text = buf.toString("utf8");
    const originalText = text;
    const record = (id, count) => {
        if (!count) return;
        const entry = stats.get(id) ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += count;
        stats.set(id, entry);
    };
    const apply = (rule) => {
        const matches = text.match(rule.from);
        if (!matches) return;
        text = text.replace(rule.from, rule.to);
        record(rule.id, matches.length);
    };
    for (const rule of ENGLISH_ONLY_FILES) {
        if (rule.file !== rel) continue;
        if (rule.to !== undefined && rule.from === undefined) {
            text = rule.to;
            record(rule.id, 1);
            continue;
        }
        apply(rule);
    }
    for (const rule of PATH_REWRITES) {
        if (rule.file === rel) apply(rule);
    }
    if (rel.startsWith("src/data/i18n/")) {
        for (const rule of FILE_REWRITES) {
            if (rule.file === rel) apply(rule);
        }
        if (rel !== "src/data/i18n/en.json") {
            apply({
                id: "i18n-title",
                from: /"title": "Marx's Blog"/g,
                to: '"title": "Dogeared"',
            });
            apply({
                id: "i18n-cover-alt",
                from: /"coverImageAlt": "[^"\n]*Marx's Blog[^"\n]*"/g,
                to: '"coverImageAlt": "Dogeared Cover"',
            });
            apply({
                id: "i18n-description",
                from: /"description": "[^"\n]*"/g,
                to: '"description": "Dogeared — a warm editorial blog theme for Astro."',
            });
        }
    }
    for (const rule of GLOBAL_REWRITES) apply(rule);
    for (const rule of DANGLING_REWRITES) apply(rule);

    // SVG path data, icon strings, and OKLab matrix variables are excluded from stage name / internal ID rewriting
    const guarded = protectCode(text);
    text = guarded.text;
    for (const rule of GOVERNANCE_REWRITES) apply(rule);
    for (const rule of WORKFLOW_WORDING_REWRITES) apply(rule);
    if (rel !== "pnpm-lock.yaml" && !rel.startsWith("public/assets/vendor/")) {
        for (const rule of BARE_M_REWRITES) apply(rule);
        for (const rule of INTERNAL_CODE_PHRASES) apply(rule);
        apply({ id: "internal-code", from: INTERNAL_CODE_RE, to: INTERNAL_DROP });
        for (const rule of INTERNAL_CODE_CLEANUP) apply(rule);
    }
    for (const rule of ACCEPTANCE_REF_REWRITES) apply(rule);
    const restored = guarded.restore(text);
    if (rel !== "pnpm-lock.yaml" && CJK_PUNCTUATION.test(restored)) {
        const normalized = normalizeCjkPunctuation(restored);
        if (normalized !== restored) record("cjk-punctuation", 1);
        return normalized;
    }
    for (const name of exportedWorkflowNames) {
        const workflowPath = `.github/workflows/${name}`;
        if (originalText.split(workflowPath).length > restored.split(workflowPath).length) {
            workflowViolations.push({ rel, name });
        }
    }
    return restored;
}

function rewritePackageJson(buf, droppedScripts) {
    const pkg = JSON.parse(buf.toString("utf8"));
    pkg.name = "dogeared";
    pkg.description =
        "Dogeared — a warm editorial blog theme for Astro: Pagefind search, optional Waline comments, PWA, English i18n.";
    for (const key of ["check:personal", "snapshot:theme", "test:roles", "preview:deploy"]) {
        if (pkg.scripts && key in pkg.scripts) {
            delete pkg.scripts[key];
            droppedScripts.push(key);
        }
    }
    return `${JSON.stringify(pkg, null, 4)}\n`;
}

function syncGeneratedTokenHashes(outBuffers, stats) {
    const tokensJson = outBuffers.get("packages/tokens/tokens.json");
    if (!tokensJson) return;
    const digest = createHash("sha256").update(tokensJson).digest("hex");
    for (const rel of ["packages/tokens/tokens.css", "src/styles/tokens/tokens.css"]) {
        const css = outBuffers.get(rel);
        if (!css) continue;
        const text = css.toString("utf8");
        const updated = text.replace(/^(\s*sha256\s*:\s*)[0-9a-f]{64}(\s*)$/m, `$1${digest}$2`);
        if (updated === text) continue;
        outBuffers.set(rel, Buffer.from(updated, "utf8"));
        if (!DRY_RUN) writeFileSync(path.join(OUT, rel), outBuffers.get(rel));
        const entry = stats.get("tokens-css-sha256") ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += 1;
        stats.set("tokens-css-sha256", entry);
    }
}

async function formatPublicBuffer(rel, buf) {
    if (isBinary(buf)) return { ok: true, changed: false, buf };
    const info = await prettier.getFileInfo(rel, {
        ignorePath: path.join(ROOT, ".prettierignore"),
    });
    if (info.ignored || !info.inferredParser) return { ok: true, changed: false, buf };
    try {
        const config = await prettier.resolveConfig(path.join(ROOT, rel), {
            editorconfig: true,
        });
        const text = buf.toString("utf8");
        const formatted = await prettier.format(text, {
            ...config,
            filepath: path.join(OUT, rel),
        });
        if (formatted === text) return { ok: true, changed: false, buf };
        return { ok: true, changed: true, buf: Buffer.from(formatted, "utf8") };
    } catch (err) {
        return { ok: false, rel, reason: err.message };
    }
}

async function formatPublicBuffers(outBuffers, stats) {
    let formatted = 0;
    for (const [rel, buf] of outBuffers) {
        const result = await formatPublicBuffer(rel, buf);
        if (!result.ok) return result;
        if (!result.changed) continue;
        outBuffers.set(rel, result.buf);
        if (!DRY_RUN) writeFileSync(path.join(OUT, rel), result.buf);
        formatted += 1;
        const entry = stats.get("prettier-format") ?? { files: new Set(), count: 0 };
        entry.files.add(rel);
        entry.count += 1;
        stats.set("prettier-format", entry);
    }
    return { ok: true, formatted };
}

function refreshPublicSurfaceBaseline() {
    if (DRY_RUN) return { ok: true, skipped: true };
    const script = path.join(ROOT, "scripts/gates/verify-surface-tokens.mjs");
    if (!existsSync(script)) return { ok: true, skipped: true };
    try {
        execFileSync(process.execPath, [script, "--update", "--root", OUT], {
            cwd: ROOT,
            stdio: "pipe",
            encoding: "utf8",
        });
    } catch (err) {
        return {
            ok: false,
            skipped: false,
            reason: String(err.stderr || err.stdout || err.message).trim(),
        };
    }
    const baseline = path.join(OUT, "docs/surface-token-baseline.json");
    const prettier = path.join(ROOT, "node_modules/.bin/prettier");
    if (existsSync(baseline) && existsSync(prettier)) {
        try {
            execFileSync(prettier, ["--write", "--log-level", "warn", baseline], {
                cwd: ROOT,
                stdio: "pipe",
                encoding: "utf8",
            });
        } catch (err) {
            return {
                ok: false,
                skipped: false,
                reason: `prettier: ${String(err.stderr || err.stdout || err.message).trim()}`,
            };
        }
    }
    return { ok: true, skipped: false };
}

function refreshPublicIconArtifacts() {
    if (DRY_RUN) return { ok: true, skipped: true };
    const script = path.join(OUT, "scripts/generate-icons.js");
    if (!existsSync(script)) return { ok: true, skipped: true };
    const sourceModules = path.join(ROOT, "node_modules");
    if (!existsSync(sourceModules)) {
        return { ok: false, skipped: false, reason: "source repo has no node_modules; cannot regenerate icons" };
    }
    const outModules = path.join(OUT, "node_modules");
    const createdLink = !existsSync(outModules);
    if (createdLink) symlinkSync(sourceModules, outModules, "dir");
    try {
        execFileSync(process.execPath, [script], {
            cwd: OUT,
            stdio: "pipe",
            encoding: "utf8",
        });
    } catch (err) {
        return {
            ok: false,
            skipped: false,
            reason: String(err.stderr || err.stdout || err.message).trim(),
        };
    } finally {
        if (createdLink) rmSync(outModules, { force: true });
    }
    return { ok: true, skipped: false };
}

function scanResiduals(files, readOut) {
    const result = new Map();
    for (const { id } of RESIDUAL_CHECKS)
        result.set(id, { files: new Set(), lines: 0, sample: "" });
    for (const { id } of FILENAME_RESIDUAL_CHECKS)
        result.set(id, { files: new Set(), lines: 0, sample: "" });
    const isAttribution = (rel) => {
        const base = rel.split("/").pop();
        return rel === "README.md" || ["LICENSE", "NOTICE", "package.json"].includes(base);
    };
    for (const rel of files) {
        for (const check of FILENAME_RESIDUAL_CHECKS) {
            if (!check.re.test(rel)) continue;
            const entry = result.get(check.id);
            entry.lines += 1;
            if (!entry.sample) entry.sample = rel;
            entry.files.add(rel);
        }
        const buf = readOut(rel);
        if (isBinary(buf)) continue;
        const text = buf.toString("utf8");
        if (!text) continue;
        const lines = text.split("\n");
        const protectedLines = lines.some((line) => line.includes("M"))
            ? protectCode(text).text.split("\n")
            : lines;
        for (const check of RESIDUAL_CHECKS) {
            if (check.skipFile?.(rel)) continue;
            const entry = result.get(check.id);
            if (check.skipAttribution && isAttribution(rel)) continue;
            let hit = false;
            for (const [i, line] of lines.entries()) {
                const candidate = check.protectCode ? protectedLines[i] : line;
                const probe = check.stripPackageIdentity
                    ? candidate.replace(PACKAGE_IDENTITY_RE, "")
                    : candidate;
                if (!check.re.test(probe)) continue;
                if (check.accept && !check.accept(probe)) continue;
                hit = true;
                entry.lines++;
                if (!entry.sample) entry.sample = `${rel}:${i + 1} ${line.trim().slice(0, 100)}`;
            }
            if (hit) entry.files.add(rel);
        }
    }
    return result;
}

function buildPublicManifest(files) {
    const sourceManifest = JSON.parse(readFileSync(path.join(ROOT, "site.manifest.json"), "utf8"));
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const fileSet = new Set(files);
    const ruleMatches = (glob) => {
        const re = globToRegExp(glob);
        return files.some((rel) => re.test(rel));
    };

    const classes = {};
    for (const cls of ["T", "O", "X"]) {
        const sourceClass = sourceManifest.classes?.[cls] ?? {};
        const rules = [...(sourceClass.rules ?? [])];
        if (cls === "T" && !rules.includes("screenshots/**") && ruleMatches("screenshots/**")) {
            rules.push("screenshots/**");
        }
        classes[cls] = {
            label: sourceClass.label,
            upgrade: sourceClass.upgrade,
            rules: [...new Set(rules.filter((glob) => ruleMatches(glob)))],
            reserved: [...new Set(sourceClass.reserved ?? [])],
        };
    }

    const overrides = (sourceManifest.overrides ?? []).map((entry) => ({ ...entry }));
    const overrideMap = new Map(overrides.map((entry) => [entry.path, entry.class]));
    const classify = (rel) => {
        if (overrideMap.has(rel)) return [overrideMap.get(rel)];
        const found = new Set();
        for (const cls of ["T", "O", "X"]) {
            for (const glob of [...classes[cls].rules, ...classes[cls].reserved]) {
                if (globToRegExp(glob).test(rel)) found.add(cls);
            }
        }
        return [...found];
    };

    const anchors = [];
    const seenAnchors = new Set();
    const addAnchor = (entry) => {
        if (!entry?.path || !entry?.class || seenAnchors.has(entry.path)) return;
        if (!fileSet.has(entry.path)) return;
        const actual = classify(entry.path);
        if (actual.length !== 1 || actual[0] !== entry.class) return;
        seenAnchors.add(entry.path);
        anchors.push({ path: entry.path, class: entry.class });
    };
    for (const anchor of sourceManifest.anchors ?? []) addAnchor(anchor);
    addAnchor({ path: "package.json", class: "T" });
    addAnchor({ path: "theme-template/src/config/site.ts", class: "T" });
    addAnchor({ path: "src/config/site.ts", class: "O" });
    addAnchor({ path: "apps/demo/README.md", class: "O" });
    addAnchor({ path: "docs/licenses/AUDIO-SOURCES.md", class: "X" });

    const today = new Date().toISOString().slice(0, 10);
    return {
        manifestVersion: 1,
        $comment:
            "Site overlay manifest: T = theme code (replaced wholesale on upgrade); O = site overlay (never touched on upgrade); X = excluded (build artifacts, cache, and non-theme files). Criteria: node scripts/gates/verify-overlay.mjs --report → unclassified=0. Contract: docs/overlay-contract.md.",
        theme: {
            name: "dogeared",
            package: "dogeared",
            version: pkg.version,
            ref: `v${pkg.version}`,
            repository: "https://github.com/smart-chou/dogeared",
        },
        planBaseline: {
            files: files.length,
            source: "public export baseline",
        },
        changeLog: [
            {
                decision: `public-${today}`,
                date: today,
                summary:
                    "Public source export: complete the overlay baseline, public manifest, and runnable gates.",
            },
        ],
        classes,
        overrides,
        anchors,
    };
}

/* ───────────────────────── Main Flow ───────────────────────── */

const allowRes = matchers(PUBLIC_ALLOW);
const denyPats = WITH_SCREENSHOTS
    ? PUBLIC_DENY.filter((p) => !p.startsWith("e2e/__screenshots__"))
    : PUBLIC_DENY;
const denyRes = matchers(denyPats);
const templateRes = matchers(TEMPLATE_ALLOW);

const { source, files: repoFiles } = listRepoFiles();
const selected = repoFiles.filter((rel) => !matchesAny(rel, denyRes) && matchesAny(rel, allowRes));
const deniedByRule = repoFiles.filter(
    (rel) => matchesAny(rel, denyRes) && matchesAny(rel, allowRes),
);

const templateRoot = path.join(ROOT, TEMPLATE_DIR);
const templateFiles = existsSync(templateRoot) ? walkFiles(templateRoot, templateRoot, [], []) : [];
const overlay = templateFiles
    .filter((rel) => matchesAny(rel, templateRes))
    .map((rel) => ({ src: path.join(templateRoot, rel), rel }));
const baseline = templateFiles
    .filter((rel) => rel.startsWith("src/") || rel.startsWith("public/"))
    .map((rel) => ({ src: path.join(templateRoot, rel), rel: `theme-template/${rel}` }));
const templateSkipped = templateFiles.filter((rel) => !matchesAny(rel, templateRes));

if (DRY_RUN) {
    console.log("[dry-run] No files written");
}

// Output directory validation
if (!DRY_RUN) {
    if (OUT === ROOT || ROOT.startsWith(`${OUT}${path.sep}`)) {
        console.error(`✗ Output directory must not be the repo root or its parent: ${OUT}`);
        process.exit(1);
    }
    if (existsSync(OUT) && readdirSync(OUT).length > 0) {
        if (!FORCE) {
            console.error(`✗ Output directory is not empty: ${OUT} (use --force to clear and rewrite)`);
            process.exit(1);
        }
        rmSync(OUT, { recursive: true, force: true });
    }
    mkdirSync(OUT, { recursive: true });
}

// Assemble export content (rewriting performed in memory; dry-run provides full statistics)
const rewriteStats = new Map();
const workflowViolations = [];
let exportedWorkflowNames = new Set();
const droppedScripts = [];
const written = [];
const outBuffers = new Map();
const failed = [];

const addFile = (rel, abs, isTemplate) => {
    let buf;
    try {
        buf = readFileSync(abs);
    } catch (err) {
        failed.push({ rel, reason: err.message });
        return;
    }
    let out;
    if (rel === "package.json" && !isTemplate) {
        out = Buffer.from(rewritePackageJson(buf, droppedScripts), "utf8");
    } else if (isBinary(buf)) {
        out = buf;
    } else {
        out = Buffer.from(applyRewrites(rel, buf, rewriteStats), "utf8");
    }
    outBuffers.set(rel, out);
    written.push(rel);
    if (!DRY_RUN) {
        const dest = path.join(OUT, rel);
        mkdirSync(path.dirname(dest), { recursive: true });
        writeFileSync(dest, out);
    }
};

exportedWorkflowNames = new Set(
    [...selected, ...overlay.map(({ rel }) => rel), ...baseline.map(({ rel }) => rel)]
        .filter((rel) => rel.startsWith(".github/workflows/") && rel.endsWith(".yml"))
        .map((rel) => rel.slice(".github/workflows/".length)),
);

for (const rel of selected) addFile(rel, path.join(ROOT, rel), false);
for (const { rel, src } of overlay) addFile(rel, src, true);
for (const { rel, src } of baseline) addFile(rel, src, false);

const publicManifestFiles = [...outBuffers.keys(), "site.manifest.json"].sort();
const publicManifest = buildPublicManifest(publicManifestFiles);
const publicManifestBuf = Buffer.from(`${JSON.stringify(publicManifest, null, 4)}\n`, "utf8");
outBuffers.set("site.manifest.json", publicManifestBuf);
written.push("site.manifest.json");
const formatResult = await formatPublicBuffers(outBuffers, rewriteStats);
if (!formatResult.ok) {
    console.error(`✗ Public file formatting failed: ${formatResult.rel}: ${formatResult.reason}`);
    process.exit(1);
}
syncGeneratedTokenHashes(outBuffers, rewriteStats);
if (!DRY_RUN) {
    const dest = path.join(OUT, "site.manifest.json");
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, outBuffers.get("site.manifest.json"));
}

const iconRefresh = refreshPublicIconArtifacts();
if (!iconRefresh.ok) {
    console.error(`✗ Public icon artifact regeneration failed: ${iconRefresh.reason}`);
    process.exit(1);
}
const surfaceBaselineRefresh = refreshPublicSurfaceBaseline();
if (!surfaceBaselineRefresh.ok) {
    console.error(`✗ Public surface-token baseline refresh failed: ${surfaceBaselineRefresh.reason}`);
    process.exit(1);
}
for (const rel of [
    "src/components/Icons/index.ts",
    "src/components/Icons/sprite.ts",
    "public/icons.svg",
    "docs/surface-token-baseline.json",
]) {
    if (DRY_RUN || !outBuffers.has(rel)) continue;
    outBuffers.set(rel, readFileSync(path.join(OUT, rel)));
}

const exportedFiles = [...outBuffers.keys()].sort();
const residuals = scanResiduals(exportedFiles, (rel) => outBuffers.get(rel));

// Summary statistics
const topCounts = new Map();
for (const rel of exportedFiles) {
    const seg = rel.includes("/") ? rel.split("/")[0] : "(root)";
    topCounts.set(seg, (topCounts.get(seg) ?? 0) + 1);
}

const lines = [];
const push = (s = "") => lines.push(s);

push("# Public export report");
push("");
const sourceNote = source === "git ls-files" ? "tracked files" : "files (filesystem walk fallback when git is unavailable)";
push(`- Source: ${source} (${repoFiles.length} ${sourceNote})`);
push(
    `- Export: ${exportedFiles.length} files (allowlist ${selected.length} + template overlay ${overlay.length} + overlay baseline ${baseline.length} + public manifest 1, deduped by path)`,
    `- Excluded by rules within allowlist: ${deniedByRule.length} (${deniedByRule
        .slice(0, 6)
        .map((f) => `\`${f}\``)
        .join(", ")}${deniedByRule.length > 6 ? " …" : ""})`,
);
push(`- Output directory: ${DRY_RUN ? "(dry-run, nothing written)" : OUT}`);
push(`- Template directory: ${TEMPLATE_DIR}/`);
push("");
push("## Top-level directories");
push("");
push("| Directory | Files |");
push("| --- | --- |");
for (const [seg, n] of [...topCounts.entries()].sort((a, b) => b[1] - a[1])) {
    push(`| \`${seg}\` | ${n} |`);
}
push("");
push("## Template overlay");
push("");
push(
    `- Overlay files: ${overlay.length} (from \`${TEMPLATE_DIR}/\`, including README / CONTRIBUTING / AGENTS / config / data / content / assets / CI and deploy.yml)`,
);
if (templateSkipped.length > 0) {
    push(`- Skipped in template: ${templateSkipped.map((f) => `\`${f}\``).join(", ")}`);
}
push("");
push("## Text sanitization (hit counts)");
push("");
push("| Rule | Files | Hits |");
push("| --- | --- | --- |");
for (const [id, s] of rewriteStats) push(`| \`${id}\` | ${s.files.size} | ${s.count} |`);
if (rewriteStats.size === 0) push("| — | 0 | 0 |");
if (droppedScripts.length > 0) {
    push("");
    push(`- Private scripts removed from \`package.json\`: ${droppedScripts.map((s) => `\`${s}\``).join(", ")}`);
}
push("");
push("## Residual scan (post-export)");
push("");
push(
    `- ${residuals.size} categories (text ${RESIDUAL_CHECKS.length}, of which secrets/credentials ${SECRET_RESIDUAL_CHECKS.length}; filename ${FILENAME_RESIDUAL_CHECKS.length}). Any hit turns the result red: \`RESULT FAIL\`, exit code 1; \`--no-gate\` skips only \`check-personalization\`, not the residual scan.`,
);
push("");
push("| Category | Files | Lines | Example |");
push("| --- | --- | --- | --- |");
for (const [id, e] of residuals) {
    push(
        `| ${id} | ${e.files.size} | ${e.lines} | ${e.sample ? `\`${e.sample.replace(/\|/g, "\\|")}\`` : "—"} |`,
    );
}
push("");
push("## Known gaps");
push("");
push(
    `- \`e2e/__screenshots__\`: 330 PNGs ${WITH_SCREENSHOTS ? "exported" : "not exported (use --with-screenshots to include)"}.`,
);
push(
    "- `.github/workflows/`: exports `ci.yml` (public template), `deploy.yml` (template), `release.yml` and `friend-link.yml`; other workflows bind to the personal site or private content repo and are not exported; references in docs are rewritten to neutral names.",
);
push("- `.changeset/`: only `config.json` required by the release chain is exported; `README.md` is private workflow documentation and not exported.");
push("- `CONTRIBUTING.md` / `AGENTS.md` / root `README.md`: taken from the public version in `theme-template/`.");
push(
    "- `theme-template/package.json` is stale (includes `tailwindcss` dependency) and not exported; the public repo exports only `theme-template/{src,public}` as the overlay baseline.",
);
push(
    "- The secrets/credentials residual scan covers text files in the export tree (binary files skipped), matching private key blocks, GitHub/npm/AWS/Slack/Google/sk-/JWT tokens, connection strings with usernames, URL basic auth, and hardcoded credential assignments; hardcoded assignments cover `[A-Z][A-Z0-9]*_` PASSWORD/TOKEN/SECRET/KEY/PAT constants and skip placeholder values, test fixtures, `pnpm-lock.yaml` (to avoid integrity hash false positives), quoted values shorter than 12 characters consisting only of letters (e.g. `token: \"primary\"`), and non-credential key names such as `STORAGE_KEY` / `CACHE_KEY` / `STATION_KEY` / `VOLUME_KEY`.",
);
push("");
push("## Overlay baseline");
push("");
push(
    "- The public repo exports `site.manifest.json` and `theme-template/{src,public}`; the manifest is trimmed from the source manifest to the public file set, keeping T/O/X rules, reserved, and overrides.",
);
push(
    "- The public manifest `theme.version` stays lockstep with root `package.json`, `changeLog` uses neutral change IDs; `scripts/gates/verify-overlay.mjs` uses the public manifest scope and public probes on export.",
);
push(
    `- \`docs/surface-token-baseline.json\`: ${
        surfaceBaselineRefresh.skipped
            ? "dry-run skipped; a real export recomputes line numbers and entries from public files"
            : "recomputed and formatted from public files"
    }.`,
);
push(
    `- Icon artifacts \`src/components/Icons/{index.ts,sprite.ts}\` and \`public/icons.svg\`: ${
        iconRefresh.skipped ? "dry-run skipped; a real export regenerates from public source" : "regenerated from public source"
    }.`,
);
push("");
push("## Personal identifier rules");
push("");
push(
    "- Published package identity `@marxchou/dogeared-*` (including `\\/` escapes, `%2F` encoding, and `marxchou-dogeared-*.tgz`) is allowed in theme mode; other personal strings still fail.",
);
push(
    "- `LICENSE`, `NOTICE`, `package.json` (including `packages/*` copies), and root `README.md` keep attribution and are exempt from the gate.",
);
push(
    "- The npm account and bare scope references in `docs/release.md` are rewritten to `<npm-account>` / `<npm-scope>` on export; published package names are preserved.",
);
push(
    "- `Smart-Chou`, `dogeared-v2`, `Marx's Blog`, `marx_s_blog` are rewritten on export to `smart-chou`, `dogeared`, `Dogeared`, `dogeared`; repo slug placeholders `yourname/dogeared` and `yourname/dogeared-articles` become `smart-chou/dogeared` and `smart-chou/dogeared-articles`; the owner name becomes \"site owner\".",
);
push("");
push("## Internal governance reference rules");
push("");
push(
    "- Decision, hold, milestone, and bare stage names `M1`–`M8` are rewritten to neutral wording (existing decision / existing deferred item / this phase / early phase); ID-only parentheses and comments are removed.",
);
push(
    "- Internal `N/P/R/C` task, page, and risk IDs (e.g. `N-2b`, `P-04`, `R-47`, `C20`) are removed on export, keeping only natural-language explanations.",
);
push(
    "- Internal code filenames are renamed to descriptive names: `src/components/Display/`, `verify-theme-readiness.mjs`, `lazy-load-toc.spec.ts`, `pages-{devices-games,projects-skills}.spec.ts`, `pages-friends-{visual,apply}.spec.ts`.",
);
push(
    "- Legacy e2e env vars and output dirs are renamed semantically (e.g. `SEARCH_SHOTS`, `COMMENTS_DESKTOP_SHOTS`, `ALBUMS_EVIDENCE_DIR`, `test-results/projects-skills`, `test-results/reviews/search/screens`); legacy `test-results/reviews/m*` references map to the matching semantic dir on export.",
);
push(
    "- Public contract IDs `P1`–`P10`, `N1`–`N12`, `C1`–`C3`, `R1`–`R11` are kept; SVG path data, icon strings, OKLab matrices, and lockfiles are not rewritten.",
);
push(
    "- Governance docs under `docs/governance/` become neutral names; evidence paths like `docs/_reviews/`, `docs/_data/` become generated dirs under `test-results/`, never the nonexistent `docs/internal/`.",
);
push(
    "- References to unexported workflows and private scripts become neutral names; nonexistent script paths in `docs/DESIGN.md` become inline notes or algorithm descriptions.",
);
push(
    "- `.claude/` / `.agents/` are rewritten to neutral wording such as AI config / agent config; `decision-log` is uniformly written as decision log.",
);
push(
    "- `verify-doc-drift` contrast exemption markers are rewritten to reference an existing decision so the gate stays runnable; source docs are not changed.",
);
push(
    "- Internal workflow wording (this card / card face / card granularity / release card) is rewritten neutrally (this change / this acceptance / review comment / on completion); roles `blog-*` and `PO` become Design / Platform / Frontend / QA / acceptance review / site owner, and internal board names and local evidence paths are rewritten too; UI wording card and heatmap board (dashboard) are preserved.",
);
push(
    "- Acceptance item IDs `M-01`–`M-16` are removed on export (keeping the natural-language text after them); `QA §x.y` section refs and `acceptance-standard §…` doc refs are removed too.",
);
push("");
push("## Open items");
push("");
push(
    "- `rules/pitfalls.md` and `docs/upgrade.md` record original-site operations experience; domains are replaced with `example.com`; content retention is pending decision.",
);
if (failed.length > 0) {
    push("");
    push("## Read failures");
    push("");
    for (const f of failed) push(`- \`${f.rel}\`: ${f.reason}`);
}
if (workflowViolations.length > 0) {
    push("");
    push("## Exported workflow rewritten");
    push("");
    for (const v of workflowViolations)
        push(`- \`${v.rel}\`: \`.github/workflows/${v.name}\` was rewritten`);
}
push("");
const report = `${lines.join("\n")}\n`;

if (!DRY_RUN) {
    mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    writeFileSync(REPORT_PATH, report);
}

console.log(report);

// De-identification gate (runs on export directory; skipped during dry-run)
let gatePass = null;
if (!DRY_RUN && !NO_GATE) {
    console.log("── check-personalization --mode=theme ──");
    try {
        execFileSync(
            process.execPath,
            [path.join(ROOT, "scripts/check-personalization.mjs"), "--mode=theme", `--dir=${OUT}`],
            { stdio: "inherit" },
        );
        gatePass = true;
    } catch {
        gatePass = false;
    }
}

const residualFiles = new Set();
for (const entry of residuals.values()) {
    for (const rel of entry.files) residualFiles.add(rel);
}
const failedExport = gatePass === false || workflowViolations.length > 0 || residualFiles.size > 0;
const summary = `RESULT ${failedExport ? "FAIL" : "PASS"} files=${exportedFiles.length} overlay=${overlay.length} rewrites=${rewriteStats.size} residuals=${residualFiles.size} workflowViolations=${workflowViolations.length}`;
console.log(summary);
if (residualFiles.size > 0) {
    console.error(`✗ Residual scan hit ${residualFiles.size} files (see report section "Residual scan (post-export)")`);
}
if (workflowViolations.length > 0) {
    console.error("✗ Exported workflow paths were rewritten by rules:");
    for (const v of workflowViolations) {
        console.error(`  - ${v.rel}: .github/workflows/${v.name}`);
    }
}
process.exit(failedExport ? 1 : 0);
