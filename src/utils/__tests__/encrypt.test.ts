import { describe, it, expect } from "vitest";
import { encryptContent, encryptContentLegacy } from "../encrypt";

describe("encryptContent", () => {
    it("returns a base64 string", () => {
        const result = encryptContent("<p>hello</p>", "mypassword", "my-slug");
        expect(typeof result).toBe("string");
        expect(() => Buffer.from(result, "base64")).not.toThrow();
    });

    it("produces different output for different passwords", () => {
        const a = encryptContent("<p>hello</p>", "password1", "my-slug");
        const b = encryptContent("<p>hello</p>", "password2", "my-slug");
        expect(a).not.toBe(b);
    });

    it("produces different output for different slugs", () => {
        const a = encryptContent("<p>hello</p>", "password", "slug-a");
        const b = encryptContent("<p>hello</p>", "password", "slug-b");
        expect(a).not.toBe(b);
    });

    it("produces different output for same inputs", () => {
        /*
         * This originally asserted `a === b` ("deterministic output"), the erroneous expectation before 2026-11-16:
         * Deterministic means the same (password, slug) always uses the same IV, i.e., AES-GCM's
         * nonce reuse — XOR two ciphertexts to recover plaintext and forge authentication tag.
         * Now it should be the opposite: random IV + random salt, different output every time.
         */
        const a = encryptContent("<p>hello</p>", "password", "my-slug");
        const b = encryptContent("<p>hello</p>", "password", "my-slug");
        expect(a).not.toBe(b);
    });

    it("handles empty content", () => {
        const result = encryptContent("", "password", "slug");
        expect(typeof result).toBe("string");
        expect(result.length).toBeGreaterThan(0);
    });

    it("legacy path stays deterministic (that is exactly why it is retired)", () => {
        const a = encryptContentLegacy("<p>hello</p>", "password", "my-slug");
        const b = encryptContentLegacy("<p>hello</p>", "password", "my-slug");
        expect(a).toBe(b);
    });
});
