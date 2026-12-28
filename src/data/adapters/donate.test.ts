/**
 * donate adapter three-state contract (M2-6b · P-07)
 *
 * Same skeleton as P-06, with one extra hard criterion:
 *  "Payment QR/account only appears upon injection" — empty string QR codes, empty entries without links,
 *  and duplicate IDs must all be normalized to "no such method"; the page will not render an empty <img>.
 */
import { describe, expect, it } from "vitest";
import {
    DONATE_SLOT,
    loadDonate,
    loadSiteDonate,
    normalizeAccount,
    normalizeAccounts,
    normalizeDonator,
    staticFeed,
    type DonateFeed,
} from "./donate";

/** Current site shape (src/data/donators.json): { donators: [...] }. */
const siteLedger = {
    donators: [
        {
            id: "1",
            name: "Alice",
            avatar: "",
            amount: 50,
            date: "2026-01-18",
            message: "Thanks for sharing!",
        },
        { id: "2", name: "Bob", avatar: "", amount: 100, date: "2026-01-20", message: "" },
        { id: "3", name: "Carol", avatar: "", amount: 40, date: "2026-02-05", message: "" },
    ],
};

/** Injection point shape (src/config/ui.ts · donatePage.accounts). */
const accounts = [
    {
        id: "wechat",
        kind: "qr",
        qr: "wechat-pay.png",
        label: "WeChat Pay",
        icon: "mingcute:wechat-pay-line",
    },
    { id: "alipay", kind: "qr", qr: "alipay.jpg", label: "Alipay", icon: "mingcute:alipay-line" },
    {
        id: "paypal",
        kind: "link",
        href: "https://paypal.me/zcily",
        label: "PayPal",
        icon: "mingcute:paypal-fill",
        account: "pay@example.com",
    },
];

const expectStatus = (feed: DonateFeed, status: DonateFeed["status"], code?: string) => {
    expect(feed.status).toBe(status);
    if (code) expect(feed.issue?.code).toBe(code);
};

describe("normalizeDonator · single ledger entry", () => {
    it("amount and date normalization: string amount, slash date, blank message produce no empty fields", () => {
        const donator = normalizeDonator({
            name: " Dave ",
            amount: "\uFFE5 66.50 ",
            date: "2026/2/9",
            message: "   ",
            avatar: "javascript:alert(1)",
        });
        expect(donator).toEqual({ name: "Dave", amount: 66.5, date: "2026-02-09" });
    });

    it("missing name / invalid amount / negative — null; zero is kept but not displayed", () => {
        expect(normalizeDonator({ amount: 10 })).toBeNull();
        expect(normalizeDonator({ name: "x", amount: "many" })).toBeNull();
        expect(normalizeDonator({ name: "x", amount: -5 })).toBeNull();
        expect(normalizeDonator({ name: "x", amount: 0 })?.amount).toBe(0);
        expect(normalizeDonator("a string")).toBeNull();
    });
});

describe("normalizeAccounts · payment method injection", () => {
    it("recognizes both qr and link shapes and exports account and description as needed", () => {
        const [wechat, alipay, paypal] = normalizeAccounts(accounts);
        expect(wechat.kind).toBe("qr");
        expect(wechat.qr).toBe("wechat-pay.png");
        expect(alipay.kind).toBe("qr");
        expect(paypal.kind).toBe("link");
        expect(paypal.href).toBe("https://paypal.me/zcily");
        expect(paypal.account).toBe("pay@example.com");
    });

    it("no QR code and no http(s) link → no method (so the page renders no empty <img>)", () => {
        expect(normalizeAccount({ id: "empty", qr: "   " })).toBeNull();
        expect(normalizeAccount({ id: "shell", kind: "qr" })).toBeNull();
        expect(normalizeAccount({ id: "bad-link", href: "javascript:alert(1)" })).toBeNull();
        expect(normalizeAccounts([{ id: "a", qr: "" }, { id: "b" }, null, "x"])).toEqual([]);
        expect(normalizeAccounts(undefined)).toEqual([]);
        expect(normalizeAccounts({ accounts: [] })).toEqual([]);
    });

    it("id dedupe: injecting the same method twice renders it once", () => {
        const deduped = normalizeAccounts([
            { id: "wechat", qr: "wechat-pay.png" },
            { id: "wechat", qr: "other.png" },
        ]);
        expect(deduped).toHaveLength(1);
        expect(deduped[0].qr).toBe("wechat-pay.png");
    });
});

describe("loadDonate · three states", () => {
    it("ok: ledger sorted by date descending, total at most two decimals, payment methods passed through", () => {
        const feed = loadDonate(siteLedger, { accounts });
        expectStatus(feed, "ok");
        expect(feed.total).toBe(3);
        expect(feed.donators.map((donator) => donator.name)).toEqual(["Carol", "Bob", "Alice"]);
        expect(feed.amountTotal).toBe(190);
        expect(feed.currency).toBe("¥");
        expect(feed.accounts).toHaveLength(3);
        expect(feed.enabled).toBe(true);
    });

    it("ledger only without injected payment methods → accounts=[] (acceptance: do not render by default)", () => {
        const feed = loadDonate(siteLedger);
        expect(feed.accounts).toEqual([]);
        expectStatus(feed, "ok");
        const bare = staticFeed("no-accounts");
        expect(bare.accounts).toEqual([]);
        expect(bare.total).toBe(0);
    });

    it("recognizes bare arrays and wrapper shapes; enabled=false toggles only the switch", () => {
        const bare = loadDonate(siteLedger.donators);
        expectStatus(bare, "ok");
        expect(bare.total).toBe(3);
        const wrapped = loadDonate({ records: [{ name: "a", amount: 1 }] });
        expectStatus(wrapped, "ok");
        expect(loadDonate(siteLedger, { enabled: false }).enabled).toBe(false);
    });

    it("empty state: undefined / null / [] / {} / { donators: null }", () => {
        for (const value of [undefined, null, [], {}, { donators: null }]) {
            expectStatus(loadDonate(value, { accounts }), "empty");
        }
        expect(loadDonate(undefined).issue?.code).toBe("source-missing");
        expect(loadDonate([]).issue?.code).toBe("source-empty");
    });

    it("error state: non-array, wrapper value not an array, entire batch invalid (payment methods still passed through)", () => {
        expectStatus(loadDonate("a string"), "error", "source-not-array");
        expectStatus(loadDonate({ donators: "nope" }), "error", "source-not-array");
        expectStatus(
            loadDonate([{ name: 1 }, { amount: "x" }], { accounts }),
            "error",
            "no-valid-entries",
        );
        expect(loadDonate([{ name: 1 }], { accounts }).accounts).toHaveLength(3);
    });

    it("never throws: dirty input resolves to a status", () => {
        const dirty: unknown[] = [
            0,
            false,
            NaN,
            Symbol("x"),
            [[]],
            [{ name: "x", amount: {}, date: { y: 1 } }],
            { donators: [[]] },
        ];
        for (const value of dirty) {
            expect(() => loadDonate(value, { accounts })).not.toThrow();
            expect(["ok", "empty", "error"]).toContain(loadDonate(value, { accounts }).status);
        }
    });

    it("fixtures and slots: staticFeed three states plus empty/missing slots do not throw", () => {
        expect(staticFeed("empty").status).toBe("empty");
        expect(staticFeed("error").status).toBe("error");
        expect(staticFeed("no-accounts").accounts).toEqual([]);
        expect(loadSiteDonate(DONATE_SLOT, { accounts }).status).toBeTypeOf("string");
        expect(loadSiteDonate("", { accounts }).issue?.code).toBe("slot-disabled");
        expect(loadSiteDonate("not-exist.json").status).toBe("empty");
    });
});
