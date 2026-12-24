/**
 * friend-link.mjs — Friend link application automation (called by .github/workflows/friend-link.yml)
 *
 *  validate: Check application (reachability / backlink), post review result
 *  merge: Merge approved applications into src/data/friends.json, post review and close Issue
 *
 * Environment variables (injected by workflow):
 *   GITHUB_TOKEN        ${{ github.token }}
 *  GITHUB_REPOSITORY owner/repo (automatically provided by Actions)
 *  ISSUE_NUMBER Application Issue number
 *  ISSUE_BODY Application Issue body (Markdown generated from the Issue form)
 *
 * Note: The site domain is dynamically read from src/config/site.ts, so theme snapshots are reusable.
 */

import { readFileSync, writeFileSync } from "node:fs";

const MODE = process.argv[2];
const FRIENDS_FILE = "src/data/friends.json";
const SITE_CONFIG = "src/config/site.ts";

const TOKEN = process.env.GITHUB_TOKEN || "";
const REPO = process.env.GITHUB_REPOSITORY || "";
const ISSUE = process.env.ISSUE_NUMBER || "";
const BODY = process.env.ISSUE_BODY || "";

// ── Basic Tools ──

function fail(message) {
    console.error(`[friend-link] ${message}`);
    process.exit(1);
}

async function ghApi(method, path, body) {
    const res = await fetch(`https://api.github.com${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${TOKEN}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "friend-link-bot",
            "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`GitHub API ${method} ${path} -> ${res.status}`);
    return res.status === 204 ? null : res.json();
}

const comment = (body) => ghApi("POST", `/repos/${REPO}/issues/${ISSUE}/comments`, { body });

/** Parse Issue form body: split by "### Field Name" */
function parseIssueBody(body) {
    const fields = {};
    const sections = String(body || "").split(/^###\s+/m);
    for (const section of sections.slice(1)) {
        const nl = section.indexOf("\n");
        if (nl === -1) continue;
        const label = section.slice(0, nl).trim();
        const value = section.slice(nl + 1).trim();
        fields[label] = value;
    }
    return fields;
}

const LABELS = {
    name: "Site name",
    url: "Site URL",
    description: "Site description",
    avatar: "Avatar URL",
    confirm: "Confirm",
};

function readSubmission() {
    const fields = parseIssueBody(BODY);
    // GitHub form empty fields render as "_No response_", treated uniformly as null values
    const firstLine = (v) => {
        const line = String(v || "")
            .split("\n")[0]
            .trim();
        return line === "_No response_" ? "" : line;
    };
    return {
        name: firstLine(fields[LABELS.name]),
        url: firstLine(fields[LABELS.url]),
        description: firstLine(fields[LABELS.description]),
        avatar: firstLine(fields[LABELS.avatar]),
        confirmed: /\[[xX]\]/.test(fields[LABELS.confirm] || ""),
        rawFields: fields,
    };
}

/** Read the site domain from site configuration (for backlink detection; skip detection if reading fails) */
function readOwnDomains() {
    try {
        const text = readFileSync(SITE_CONFIG, "utf8");
        const list = text.match(/domains:\s*\[([^\]]*)\]/);
        if (list) {
            const domains = [...list[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
            if (domains.length > 0) return domains;
        }
        const url = text.match(/url:\s*"https?:\/\/([^"/]+)"/);
        if (url) return [url[1]];
    } catch {
        /* Ignore, return empty array */
    }
    return [];
}

function validHttpUrl(value) {
    try {
        const u = new URL(value);
        return u.protocol === "http:" || u.protocol === "https:";
    } catch {
        return false;
    }
}

function normalizeUrl(value) {
    return String(value || "")
        .trim()
        .replace(/\/+$/, "")
        .toLowerCase();
}

function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const toHex = (x) =>
        Math.round(255 * x)
            .toString(16)
            .padStart(2, "0");
    return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

// ── validate ──

async function runValidate() {
    const sub = readSubmission();

    if (!sub.name || !validHttpUrl(sub.url)) {
        await comment(
            "🤖 The application appears incomplete. Check **Site name** and **Site URL** (the URL must start with http(s)://). The bot will re-check after you update the issue.",
        );
        return;
    }

    const probe = { reachable: false, status: null, html: "", note: "" };
    const fetchOptions = {
        redirect: "follow",
        signal: AbortSignal.timeout(20000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; friend-link-bot/1.0)" },
    };
    try {
        const res = await fetch(sub.url, fetchOptions);
        probe.status = res.status;
        probe.reachable = res.status < 400;
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("text/html")) {
            probe.html = (await res.text()).slice(0, 400000);
        }
    } catch (err) {
        probe.note = String(err?.message || err).slice(0, 120);
    }

    const domains = readOwnDomains();
    const lowerHtml = probe.html.toLowerCase();
    let backlink = null; // null = unable to determine
    if (probe.html && domains.length > 0) {
        backlink = domains.some((d) => lowerHtml.includes(d.toLowerCase()));
    }

    const reachableText = probe.reachable
        ? `✅ Reachable (HTTP ${probe.status})`
        : `❌ Unreachable${probe.note ? ` (${probe.note})` : probe.status ? ` (HTTP ${probe.status})` : ""}`;
    const backlinkText =
        backlink === null
            ? "➖ Skipped (page unreadable or site domain not configured)"
            : backlink
              ? "✅ Backlink found on the homepage"
              : "⚠️ Not found on the homepage (the site owner will review manually if it is on a subpage)";

    console.log(`[friend-link] validate: reachable=${probe.reachable} backlink=${backlink}`);
    await comment(
        [
            "🤖 Friend link application received. Automated check results:",
            "",
            "| Check | Result |",
            "| --- | --- |",
            `| Site reachability | ${reachableText} |`,
            `| Backlink check | ${backlinkText} |`,
            "",
            "The site owner will review this soon. After approval, adding the `approved` label lets the bot merge the entry and rebuild the site.",
        ].join("\n"),
    );
}

// ── merge ──

async function runMerge() {
    const sub = readSubmission();
    if (!sub.name || !validHttpUrl(sub.url)) {
        await comment(
            "🤖 Cannot merge automatically: the site name or URL is missing or invalid. The site owner must handle this manually.",
        );
        fail("invalid submission");
    }

    const raw = readFileSync(FRIENDS_FILE, "utf8");
    const list = JSON.parse(raw);

    const target = normalizeUrl(sub.url);
    if (list.some((item) => normalizeUrl(item.link) === target)) {
        await comment(
            "🤖 This link already exists in the friend links list; no duplicate is needed.",
        );
        console.log("[friend-link] merge: duplicate, skipped");
        return;
    }

    const hue = [...sub.name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
    const entry = {
        id: sub.name.startsWith("@") ? sub.name : `@${sub.name}`,
        link: sub.url,
        avatar: sub.avatar || "",
        style: `color: #fff; background-color: ${hslToHex(hue, 45, 42)}`,
    };

    list.push(entry);
    writeFileSync(FRIENDS_FILE, `${JSON.stringify(list, null, 4)}\n`);

    // Note: This only writes changes to the working directory; the actual merge is done by subsequent workflow steps via PR, manually merged by the site owner.
    // Therefore, wording cannot say "already added" — nothing goes live before the PR is merged.
    // The issue is automatically closed upon merge by the `Closes #N` in the PR body.
    await comment(
        [
            `✅ Friend link update **${entry.id}** was generated and submitted as a PR, pending owner merge.`,
            "",
            "> The bot is triggered when the site owner adds the `approved` label. If anything is wrong, reply in this issue.",
        ].join("\n"),
    );
    console.log(`[friend-link] merge: staged ${entry.id}`);
}

// ── Entry Points ──

if (!TOKEN || !REPO || !ISSUE) {
    fail("Missing GITHUB_TOKEN / GITHUB_REPOSITORY / ISSUE_NUMBER environment variables");
}

try {
    if (MODE === "validate") {
        await runValidate();
    } else if (MODE === "merge") {
        await runMerge();
    } else {
        fail(`Unknown mode: ${MODE} (expected validate or merge)`);
    }
} catch (err) {
    console.error(`[friend-link] ${MODE} failed: ${err.message}`);
    try {
        await comment(
            `🤖 Automated processing failed: \`${String(err.message).slice(0, 200)}\`. The site owner must check manually.`,
        );
    } catch {
        /* If review also fails, ignore */
    }
    process.exit(1);
}
