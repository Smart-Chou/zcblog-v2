/**
 * Security property test for encrypt.ts.
 *
 * Each corresponds to a real defect fixed on 2026-11-16. These assertions were **inverse** before the fix,
 * so they also serve as regression protection: if anyone reverts IV to deterministic derivation, this turns red immediately.
 */
import { describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { encryptContent, encryptContentLegacy, ITERATIONS, LEGACY_ITERATIONS } from "../encrypt";

/** Layout consistent with rehype-encrypted inline script: salt[16] + iv[12] + tag[16] + ct */
function split(b64: string) {
    const raw = Buffer.from(b64, "base64");
    return {
        salt: raw.subarray(0, 16),
        iv: raw.subarray(16, 28),
        tag: raw.subarray(28, 44),
        ct: raw.subarray(44),
    };
}

/** Decrypt with WebCrypto, simulating browser side (including v1/v2 two parameter sets). */
async function decryptWith(
    b64: string,
    password: string,
    opts: { iterations: number; aad?: string },
): Promise<string> {
    const { salt, iv, tag, ct } = split(b64);
    const km = await webcrypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveKey"],
    );
    const key = await webcrypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations: opts.iterations, hash: "SHA-256" },
        km,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"],
    );
    const buf = new Uint8Array(ct.length + tag.length);
    buf.set(ct);
    buf.set(tag, ct.length);
    const params: AesGcmParams = { name: "AES-GCM", iv };
    if (opts.aad) params.additionalData = new TextEncoder().encode(opts.aad);
    const plain = await webcrypto.subtle.decrypt(params, key, buf);
    return new TextDecoder().decode(plain);
}

describe("encrypt.ts security properties", () => {
    it("① Encrypting same password same article twice, IV must differ (fix nonce reuse)", () => {
        const a = split(encryptContent("<p>A</p>", "pw", "post-1"));
        const b = split(encryptContent("<p>B</p>", "pw", "post-1"));
        expect(a.iv.equals(b.iv)).toBe(false);
    });

    it("① Same, salt must also differ (prevent rainbow table precomputation)", () => {
        const a = split(encryptContent("<p>A</p>", "pw", "post-1"));
        const b = split(encryptContent("<p>B</p>", "pw", "post-1"));
        expect(a.salt.equals(b.salt)).toBe(false);
    });

    it("① Identical inputs also produce different ciphertexts (randomness from IV/salt, not content)", () => {
        const a = encryptContent("<p>same</p>", "pw", "post-1");
        const b = encryptContent("<p>same</p>", "pw", "post-1");
        expect(a).not.toBe(b);
    });

    it("② v2 ciphertext decryptable by WebCrypto with 310k iterations + slug as AAD", async () => {
        const html = "<p>Protected content</p>";
        const enc = encryptContent(html, "pw", "my-post");
        expect(await decryptWith(enc, "pw", { iterations: ITERATIONS, aad: "my-post" })).toBe(html);
    });

    it("③ AAD binding: changing slug must fail decryption (prevent ciphertext relocation)", async () => {
        const enc = encryptContent("<p>Belongs to article A</p>", "pw", "article-a");
        await expect(
            decryptWith(enc, "pw", { iterations: ITERATIONS, aad: "article-b" }),
        ).rejects.toThrow();
    });

    it("③ Omitting AAD also fails decryption (proves AAD is enforced, not optional decoration)", async () => {
        const enc = encryptContent("<p>x</p>", "pw", "article-a");
        await expect(decryptWith(enc, "pw", { iterations: ITERATIONS })).rejects.toThrow();
    });

    it("④ Iteration count is 310k, not legacy 100k", () => {
        expect(ITERATIONS).toBe(310_000);
        expect(LEGACY_ITERATIONS).toBe(100_000);
        expect(ITERATIONS).toBeGreaterThan(LEGACY_ITERATIONS);
    });

    it("Wrong password must fail", async () => {
        const enc = encryptContent("<p>x</p>", "right", "s");
        await expect(
            decryptWith(enc, "wrong", { iterations: ITERATIONS, aad: "s" }),
        ).rejects.toThrow();
    });

    it("v1 legacy ciphertext still decryptable with historical parameters (backward compatibility)", async () => {
        const html = "<p>Legacy content</p>";
        const legacy = encryptContentLegacy(html, "pw", "old-post");
        expect(await decryptWith(legacy, "pw", { iterations: LEGACY_ITERATIONS })).toBe(html);
    });

    it("v1 is deterministic (which is why it is no longer used)", () => {
        const a = encryptContentLegacy("<p>same</p>", "pw", "p");
        const b = encryptContentLegacy("<p>same</p>", "pw", "p");
        expect(a).toBe(b);
    });

    it("Custom AAD overrides default slug", async () => {
        const enc = encryptContent("<p>y</p>", "pw", "slug-x", { aad: "override" });
        expect(await decryptWith(enc, "pw", { iterations: ITERATIONS, aad: "override" })).toBe(
            "<p>y</p>",
        );
        await expect(
            decryptWith(enc, "pw", { iterations: ITERATIONS, aad: "slug-x" }),
        ).rejects.toThrow();
    });
});
