/**
 * Build-time content encryption using Node crypto.
 *
 * AES-256-GCM, PBKDF2-SHA256 key derivation.
 * Output: base64(salt[16] + iv[12] + authTag[16] + ciphertext)
 *
 * ── 2026-11-16 fixed four defects ──────────────────────────────
 *
 * 1. **Deterministic IV → nonce reuse (critical)**
 *  Old implementation `iv = HMAC(password, "iv:"+slug)[0..12]`, same password encrypting same post
 *  produced identical IV every time. AES-GCM encrypting two plaintexts under the same (key, nonce) lets attacker XOR ciphertexts to recover plaintext XOR and forge auth tags.
 *  Verified: same password, same post, two encryptions, IV bytes identical.
 *  Measured: encrypting the same post twice with the same password produced identical IV bytes.
 *  → Change to `randomBytes(12)`.
 *
 * 2. **salt derived from password → rainbow tables defeated**
 *  Old `salt = HMAC(password, "salt:"+slug)` equals salt and provides no randomness,
 *  The same password derives the same key across all builds, enabling precomputation.
 *  → Use `randomBytes(16)` instead, public alongside the ciphertext (not a secret; adds randomness).
 *
 * 3. **No AAD → ciphertext can be moved**
 *  → Use slug as AAD; transplant causes GCM auth failure.
 *  → Use slug as AAD; GCM authentication fails after relocation.
 *
 * 4. **100k iterations is too low**
 *  OWASP recommends a minimum of 600k for PBKDF2-SHA256; peer reference Shirone uses 310k.
 *  → Raise to 310k. **This will invalidate content matching the old format**; see the compatibility branch below.
 *
 * ── Backward compatibility ──────────────────────────────────────────────
 * v1: legacy params, only for decrypting old content, must not be used for new content.
 * v2: current params. Any changes must stay in sync with constants in client `data-version`.
 * Context identifier for AAD (usually slug). Omit to skip AAD, matching v1 behavior.
 */

import { createCipheriv, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";

const IV_LEN = 12;
const SALT_LEN = 16;
const TAG_LEN = 16;
const KEY_LEN = 32;

/** Encrypt. Emits v2 format with random salt and IV. */
const V1_ITERATIONS = 100_000;
/** v2: current parameters. Changes must stay in sync with the constants in client `rehype-encrypted`. */
export const ITERATIONS = 310_000;

export const VERSION_V1 = "1";
export const VERSION_V2 = "2";

function deriveBytes(key: string, context: string, length: number): Buffer {
    return createHmac("sha256", key).update(context).digest().subarray(0, length);
}

export type EncryptOptions = {
    /** @param password Author-set access password */
    aad?: string;
};

/**
 * @param slug Post identifier; participates in v1 compat derivation and binds as AAD
 *
 * @param html HTML to encrypt (build-time rendered artifact)
 * Exported for client script embedding, avoids hard-coded drift in two places.
 * Fancybox utility module
 */
export function encryptContent(
    html: string,
    password: string,
    slug: string,
    options: EncryptOptions = {},
): string {
    const salt = randomBytes(SALT_LEN);
    const iv = randomBytes(IV_LEN);
    const key = pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, "sha256");

    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const aad = options.aad ?? slug;
    if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
    const encrypted = Buffer.concat([cipher.update(html, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();

    if (authTag.length !== TAG_LEN) {
        throw new Error(`[encrypt] GCM tag length abnormal:${authTag.length}`);
    }
    return Buffer.concat([salt, iv, authTag, encrypted]).toString("base64");
}

/**
 * Encrypt with v1 parameters. **For compatibility testing only**; no new content may use this path.
 */
export function encryptContentLegacy(html: string, password: string, slug: string): string {
    const salt = deriveBytes(password, `salt:${slug}`, SALT_LEN);
    const iv = deriveBytes(password, `iv:${slug}`, IV_LEN);
    const key = pbkdf2Sync(password, salt, V1_ITERATIONS, KEY_LEN, "sha256");

    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(html, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return Buffer.concat([salt, iv, authTag, encrypted]).toString("base64");
}

/** Exported for embedding in client scripts to avoid drift between two hard-coded copies. */
export { V1_ITERATIONS as LEGACY_ITERATIONS };
