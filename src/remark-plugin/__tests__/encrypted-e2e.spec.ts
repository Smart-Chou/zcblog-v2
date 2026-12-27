/**
 * E2E: ciphertext in real build artifact, can page inline script decrypt with correct password.
 *
 * This is the only test proving "user enters password → can read content". Previous unit tests only verified
 * algorithm compatibility, here we verify **wiring**: data-version, data-slug, AAD,
 * iteration count — all four must align exactly with build time.
 */
import { describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const HTML_PATH = resolve(__dirname, "../../../dist/article/e2e-encrypted-check/index.html");
const PASSWORD = "test-pass-123";

/** Extract the three attributes the inline script actually reads from artifact HTML. */
function readBlock(html: string) {
    const m = html.match(
        /<div[^>]*data-encrypted="([^"]+)"[^>]*data-slug=([^\s>"]+)[^>]*data-version=([^\s>"]+)/,
    );
    if (!m) return null;
    return { cipher: m[1], slug: m[2].replace(/^"|"$/g, ""), version: m[3] };
}

/** Replicate rehype-encrypted inline script's dec(). */
async function dec(b64: string, pwd: string, slug: string, version: string): Promise<string> {
    const bin = Buffer.from(b64, "base64");
    const salt = bin.subarray(0, 16);
    const iv = bin.subarray(16, 28);
    const tag = bin.subarray(28, 44);
    const ct = bin.subarray(44);

    const buf = new Uint8Array(ct.length + tag.length);
    buf.set(ct);
    buf.set(tag, ct.length);

    const iterations = version === "1" ? 100_000 : 310_000;
    const km = await webcrypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(pwd),
        "PBKDF2",
        false,
        ["deriveKey"],
    );
    const key = await webcrypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
        km,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"],
    );
    const params: AesGcmParams = { name: "AES-GCM", iv };
    if (version !== "1") params.additionalData = new TextEncoder().encode(slug);
    const plain = await webcrypto.subtle.decrypt(params, key, buf);
    return new TextDecoder().decode(plain);
}

describe("Real artifact end-to-end decryption", () => {
    const has = existsSync(HTML_PATH);

    it.skipIf(!has)(
        "Ciphertext in the artifact decrypts to plaintext with the correct password",
        async () => {
            const html = readFileSync(HTML_PATH, "utf-8");
            const block = readBlock(html);
            expect(
                block,
                "No encrypted block found in artifact — run build:ci first",
            ).not.toBeNull();

            const out = await dec(block!.cipher, PASSWORD, block!.slug, block!.version);
            expect(out).toContain("SECRET-MARKER-9f3a2b");
            expect(out).toContain("encrypted content");
        },
    );

    it.skipIf(!has)("Wrong password fails to decrypt", async () => {
        const html = readFileSync(HTML_PATH, "utf-8");
        const block = readBlock(html)!;
        await expect(
            dec(block.cipher, "wrong-password", block.slug, block.version),
        ).rejects.toThrow();
    });

    it.skipIf(!has)("Artifact contains no plaintext password or plaintext body", () => {
        const html = readFileSync(HTML_PATH, "utf-8");
        expect(html).not.toContain(PASSWORD);
        expect(html).not.toContain("SECRET-MARKER-9f3a2b");
    });

    it.skipIf(!has)("Artifact declares version=2 (determines which client parameter set)", () => {
        const html = readFileSync(HTML_PATH, "utf-8");
        expect(readBlock(html)?.version).toBe("2");
    });
});
