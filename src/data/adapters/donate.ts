/**
 * donate adapter — the sole entry point for donation page data (M2-6b · P-07)
 *
 * Responsibility boundaries (D-0101-1 "built-in page + data adapter"):
 * - Only performs shape normalization and status determination, **does not throw exceptions**: dirty data degrades to status, page always returns 200.
 * - Two input types, same contract:
 *  · Ledger (ledger slot `src/data/<donatePage.dataFile>`, default `donators.json`)
 *  — site's own donation records, shape is `{ donators: [...] }` or raw array
 *  · Payment methods (injection point `donatePage.accounts`, see src/config/ui.ts)
 *  — account / QR code description; **no injection means no payment methods**, page will not render an empty <img>
 * - Payment QR codes only pass the "filename" (e.g., `wechat-pay.png`), which the page parses into
 *  ImageMetadata using astro:assets. The adapter does not import images, so it can run directly in vitest (node).
 *
 * Why the adapter, not the template, determines "has QR code": templates rely on `qr && <img>`,
 * and an empty string or single space from upstream would leak a broken image; here, unusable fields are unified into defaults.
 */

/** A single payment method (the minimal normalized contract; page only consumes these fields). */
export interface DonateAccount {
    /** Stable key: used for i18n text fallback and deduplication (`wechat` / `alipay` / `paypal`...). */
    id: string;
    /** `qr` = scan (renders image); `link` = redirect (renders external link). */
    kind: "qr" | "link";
    /** Display name; if missing, page looks up i18n by id, then falls back to id itself. */
    label?: string;
    /** Iconify icon name (closed set, rendering guaranteed by page whitelist). */
    icon?: string;
    /** QR code filename (under `src/assets/qr/`); if page parsing fails, the method is not rendered. */
    qr?: string;
    /** Target for link-type redirects (absolute http(s)); qr-type can also include one for "no image" fallback. */
    href?: string;
    /** Account text (e.g., email); if missing, this line is not rendered, no empty tags left. */
    account?: string;
    /** A brief description (arrival method, latency, etc.); if missing, not rendered. */
    note?: string;
}

/** Injection shape for payment methods (what is written in config, all fields optional). */
export interface DonateAccountConfig {
    id?: string;
    label?: string;
    icon?: string;
    kind?: "qr" | "link";
    qr?: string;
    href?: string;
    account?: string;
    note?: string;
}

/** A single donation record. */
export interface Donator {
    name: string;
    /** Amount (CNY); 0 means "gift received, not recorded", page does not render amount. */
    amount: number;
    /** YYYY-MM-DD; cannot parse to empty string (page skips time instead of showing Invalid Date). */
    date: string;
    message?: string;
    /** Avatar: absolute http(s) or absolute site path; invalid values are discarded (page falls back to first character). */
    avatar?: string;
}

export type DonateStatus = "ok" | "empty" | "error";

export type DonateIssueCode =
    | "slot-disabled"
    | "source-missing"
    | "source-empty"
    | "source-not-array"
    | "no-valid-entries"
    | "disabled";

export interface DonateFeed {
    status: DonateStatus;
    /** Whether site donations are enabled (`donate.enable`); if false, page shows "not yet open" and skips payment methods. */
    enabled: boolean;
    accounts: DonateAccount[];
    donators: Donator[];
    /** Record count (= donators.length). */
    total: number;
    /** Total amount (CNY, up to two decimal places). */
    amountTotal: number;
    /** Currency symbol (for display; ledger defaults to CNY). */
    currency: string;
    issue?: { code: DonateIssueCode; detail?: string };
}

/** Site data slot filename (under `src/data/`). Only this slot is registered during build. */
export const DONATE_SLOT = "donators.json";

/** Only the ledger slot is registered during build: glob is static and cannot expand via runtime strings. */
const SITE_SLOTS = import.meta.glob<{ default: unknown }>("../donators.json", { eager: true });

const SLOT_PREFIX = "../";
const LIST_KEYS = ["default", "donators", "items", "list", "records", "data"] as const;
const HTTP_PROTOCOLS = new Set(["http:", "https:"]);

function readText(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed === "" ? undefined : trimmed;
}

/** Only accepts http(s); protocol-relative becomes https, all other protocols (javascript:/data:) are rejected. */
function toHttpUrl(value: string): string | undefined {
    const candidate = value.startsWith("//") ? `https:${value}` : value;
    try {
        const parsed = new URL(candidate);
        if (!HTTP_PROTOCOLS.has(parsed.protocol)) return undefined;
        if (!parsed.hostname) return undefined;
        return parsed.toString();
    } catch {
        return undefined;
    }
}

function toAvatar(value: string | undefined): string | undefined {
    if (!value) return undefined;
    if (value.startsWith("/") && !value.startsWith("//")) return value;
    return toHttpUrl(value);
}

/** Amount: number or numeric string; negative/NaN/empty becomes null (better to drop a record than show -¥3). */
function toAmount(value: unknown): number | null {
    if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
    if (typeof value !== "string") return null;
    const cleaned = value.replace(/[\u00A5\uFFE5,\s]/g, "").replace(/\u5143$/, "");
    if (cleaned === "") return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Normalize dates to YYYY-MM-DD; if parsing fails, treat as no date (do not show Invalid Date). */
function toDate(value: unknown): string {
    if (value instanceof Date) {
        const ts = value.getTime();
        return Number.isFinite(ts) ? value.toISOString().slice(0, 10) : "";
    }
    const raw = readText(value) ?? (typeof value === "number" ? String(value) : undefined);
    if (!raw) return "";
    const direct = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (direct) {
        const month = direct[2].padStart(2, "0");
        const day = direct[3].padStart(2, "0");
        return `${direct[1]}-${month}-${day}`;
    }
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : "";
}

/**
 * Normalize single payment method:
 * - Has QR code -> kind=qr (decode scan; `href` may coexist as fallback when no image)
 * - Only http(s) link -> kind=link
 * - Neither present -> null (page therefore shows no empty card, no empty <img>)
 */
export function normalizeAccount(raw: unknown, index = 0): DonateAccount | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;

    const qr = readText(record.qr) ?? readText(record.qrCode) ?? readText(record.image);
    const href = toHttpUrl(readText(record.href) ?? readText(record.url) ?? "");
    const label = readText(record.label) ?? readText(record.name) ?? readText(record.title);
    const id = readText(record.id) ?? label ?? `account-${index + 1}`;

    const declared = record.kind === "qr" || record.kind === "link" ? record.kind : undefined;
    const kind: DonateAccount["kind"] | null = qr ? "qr" : href ? "link" : (declared ?? null);
    if (!kind) return null;
    if (kind === "qr" && !qr) return null;
    if (kind === "link" && !href && !qr) return null;

    const icon = readText(record.icon);
    const account = readText(record.account) ?? readText(record.accountId);
    const note = readText(record.note) ?? readText(record.desc);

    return {
        id,
        kind,
        ...(label ? { label } : {}),
        ...(icon ? { icon } : {}),
        ...(qr ? { qr } : {}),
        ...(href ? { href } : {}),
        ...(account ? { account } : {}),
        ...(note ? { note } : {}),
    };
}

/** Normalize single appreciation record: missing name or invalid amount -> null (caller counts as dropped). */
export function normalizeDonator(raw: unknown): Donator | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const record = raw as Record<string, unknown>;

    const name = readText(record.name) ?? readText(record.nickname) ?? readText(record.from);
    if (!name) return null;

    const amount = toAmount(record.amount ?? record.total ?? record.money);
    if (amount === null) return null;

    const message = readText(record.message) ?? readText(record.note) ?? readText(record.comment);
    const avatar = toAvatar(readText(record.avatar) ?? readText(record.avatarUrl));

    return {
        name,
        amount: Math.round(amount * 100) / 100,
        date: toDate(record.date ?? record.createdAt ?? record.time),
        ...(message ? { message } : {}),
        ...(avatar ? { avatar } : {}),
    };
}

type ListRead =
    { list: unknown[]; code?: undefined } | { list: null; code: DonateIssueCode | null };

function readList(raw: unknown): ListRead {
    if (raw === undefined || raw === null) return { list: null, code: null };
    if (Array.isArray(raw)) return { list: raw };
    if (typeof raw === "object") {
        const record = raw as Record<string, unknown>;
        for (const key of LIST_KEYS) {
            if (!(key in record)) continue;
            const value = record[key];
            if (Array.isArray(value)) return { list: value };
            if (value === undefined || value === null) return { list: null, code: null };
            return { list: null, code: "source-not-array" };
        }
        return { list: null, code: null };
    }
    return { list: null, code: "source-not-array" };
}

/** Normalize payment method list: accepts array or `{ accounts }` wrapper; callable directly by page/tests. */
export function normalizeAccounts(raw: unknown): DonateAccount[] {
    if (!raw) return [];
    const list = Array.isArray(raw)
        ? raw
        : typeof raw === "object"
          ? (((raw as Record<string, unknown>).accounts as unknown[] | undefined) ?? [])
          : [];

    const seen = new Set<string>();
    const accounts: DonateAccount[] = [];
    list.forEach((entry, index) => {
        const account = normalizeAccount(entry, index);
        if (!account) return;
        if (seen.has(account.id)) return;
        seen.add(account.id);
        accounts.push(account);
    });
    return accounts;
}

export interface LoadDonateOptions {
    /** Inject payment methods (`donatePage.accounts`); default = render none. */
    accounts?: unknown;
    /** Whether site enables appreciation; false = page shows "not yet open" (status still determined by data). */
    enabled?: boolean;
    /** Below this count treat as empty state (default 1; 0 allows "only payment methods, no records"). */
    minItems?: number;
}

function buildFeed(
    status: DonateStatus,
    parts: {
        enabled: boolean;
        accounts: DonateAccount[];
        donators: Donator[];
        issue?: { code: DonateIssueCode; detail?: string };
    },
): DonateFeed {
    const amountTotal =
        Math.round(parts.donators.reduce((sum, donator) => sum + donator.amount, 0) * 100) / 100;
    return {
        status,
        enabled: parts.enabled,
        accounts: parts.accounts,
        donators: parts.donators,
        total: parts.donators.length,
        amountTotal,
        currency: "¥",
        ...(parts.issue ? { issue: parts.issue } : {}),
    };
}

/**
 * Pure function entry: consumes ledger + payment method injection, emits three states. Never throws.
 *
 * Status describes ledger only; payment methods render independently:
 * - Ledger broken -> status=error (page shows warning block in list), payment methods display normally;
 * - Ledger empty/missing -> status=empty (page shows empty state), payment methods display normally;
 * - Only ledger, no payment methods -> status=ok, accounts=[] (page renders no <img>).
 */
export function loadDonate(raw: unknown, options: LoadDonateOptions = {}): DonateFeed {
    const enabled = options.enabled ?? true;
    const minItems = options.minItems ?? 1;
    const accounts = normalizeAccounts(options.accounts);
    const { list, code } = readList(raw);

    if (code) {
        return buildFeed("error", {
            enabled,
            accounts,
            donators: [],
            issue: { code, detail: `expected an array, got ${typeof raw}` },
        });
    }
    if (!list) {
        return buildFeed("empty", {
            enabled,
            accounts,
            donators: [],
            issue: { code: "source-missing" },
        });
    }
    if (list.length === 0) {
        return buildFeed("empty", {
            enabled,
            accounts,
            donators: [],
            issue: { code: "source-empty" },
        });
    }

    const seen = new Set<string>();
    const donators: Donator[] = [];
    for (const entry of list) {
        const donator = normalizeDonator(entry);
        if (!donator) continue;
        const key = `${donator.name}|${donator.date}|${donator.amount}`;
        if (seen.has(key)) continue;
        seen.add(key);
        donators.push(donator);
    }

    if (donators.length === 0) {
        return buildFeed("error", {
            enabled,
            accounts,
            donators: [],
            issue: {
                code: "no-valid-entries",
                detail: `${list.length} entr${list.length === 1 ? "y" : "ies"} rejected`,
            },
        });
    }
    if (donators.length < minItems) {
        return buildFeed("empty", {
            enabled,
            accounts,
            donators: [],
            issue: { code: "source-empty" },
        });
    }

    // Reverse chronological (undated sink to bottom, preserve input order).
    const sorted = donators
        .map((donator, index) => ({ donator, index }))
        .sort((a, b) => {
            if (!a.donator.date && !b.donator.date) return a.index - b.index;
            if (!a.donator.date) return 1;
            if (!b.donator.date) return -1;
            return a.donator.date < b.donator.date ? 1 : a.donator.date > b.donator.date ? -1 : 0;
        })
        .map((entry) => entry.donator);

    return buildFeed("ok", { enabled, accounts, donators: sorted });
}

/**
 * Build-time fixtures:
 * - `empty` -- no ledger, no payment methods
 * - `error` -- ledger broken (warning block)
 * - `no-accounts` -- has ledger, no injected payment methods: verify "no empty <img> rendered"
 */
export function staticFeed(state: "empty" | "error" | "no-accounts"): DonateFeed {
    if (state === "error") {
        return buildFeed("error", {
            enabled: true,
            accounts: [],
            donators: [],
            issue: {
                code: "no-valid-entries",
                detail: "PUBLIC_DONATE_STATE=error (build-time fixture)",
            },
        });
    }
    if (state === "no-accounts") {
        return buildFeed("empty", {
            enabled: true,
            accounts: [],
            donators: [],
            issue: { code: "source-empty" },
        });
    }
    return buildFeed("empty", {
        enabled: true,
        accounts: [],
        donators: [],
        issue: { code: "source-empty" },
    });
}

/**
 * Build-time state switch (for acceptance/preview): `PUBLIC_DONATE_STATE=empty|error|no-accounts`.
 * Only affects page state, not data files, so all three states can be asserted in real builds.
 */
function previewState(): "empty" | "error" | "no-accounts" | null {
    const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
    const value = env?.PUBLIC_DONATE_STATE;
    return value === "empty" || value === "error" || value === "no-accounts" ? value : null;
}

/**
 * Read from site-configured slots:
 * - `file` is empty string -> slot not enabled (empty state), build passes;
 * - Slot file missing (glob no match) -> empty state, build passes;
 * - File exists but content broken -> error state (payment methods still render).
 */
export function loadSiteDonate(
    file: string | undefined = DONATE_SLOT,
    options: LoadDonateOptions = {},
): DonateFeed {
    const forced = previewState();
    if (forced) return staticFeed(forced);
    if (!file) {
        return buildFeed("empty", {
            enabled: options.enabled ?? true,
            accounts: normalizeAccounts(options.accounts),
            donators: [],
            issue: { code: "slot-disabled" },
        });
    }

    const module = SITE_SLOTS[`${SLOT_PREFIX}${file}`];
    return loadDonate(module?.default, options);
}
