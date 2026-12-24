/**
 * Build-time content encryption using Node crypto.
 *
 * AES-256-GCM with PBKDF2-SHA256 key derivation.
 * Output: base64(salt[16] + iv[12] + authTag[16] + ciphertext)
 *
 * ── 2026-11-16 fixed four defects ──────────────────────────────
 *
 * 1. **Deterministic IV → nonce reuse (critical)**
 *  The old `iv = HMAC(password, "iv:"+slug)[0..12]` produced an identical IV every time the same post was
 *  encrypted with the same password. Once AES-GCM encrypts two plaintexts under the same (key, nonce),
 *  XORing the two ciphertexts yields the XOR of the two plaintexts, so an attacker can recover the plaintext
 *  and forge authentication tags. Measured: same password, same post, two runs, identical IV bytes.
 *  → Change to `randomBytes(12)`.
 *
 * 2. **Salt derived from the password → rainbow tables work**
 *  The old `salt = HMAC(password, "salt:"+slug)` provided no randomness, so the same password derived the same
 *  key in every build and could be precomputed.
 *  → Use `randomBytes(16)`, stored publicly alongside the ciphertext (not a secret; its job is randomness).
 *
 * 3. **No AAD → ciphertext can be moved**
 *  Pasting the ciphertext of free post A into the slot of paid post B decrypted A's content silently.
 *  → Use the slug as AAD, so moving the ciphertext makes GCM authentication fail.
 *
 * 4. **100k iterations is too low**
 *  OWASP recommends at least 600k for PBKDF2-SHA256; the peer reference Shirone uses 310k.
 *  → Raise to 310k. **This invalidates content in the old format**; see the compatibility branch below.
 *
 * ── Backward compatibility ──────────────────────────────────────────────
 * Published ciphertext uses the v1 format (100k iterations, deterministic IV, no AAD); changing the parameters
 * would make it permanently undecryptable. The decrypting side reads `data-version`: v1 takes the legacy path,
 * v2 the new one, and new content is always v2. Old content upgrades to the new format on the next deploy.
 */

import { createCipheriv, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";

const IV_LEN = 12;
const SALT_LEN = 16;
const TAG_LEN = 16;
const KEY_LEN = 32;

/** v1: legacy parameters, only for decrypting old content; never use for new content. */
const V1_ITERATIONS = 100_000;
/** v2: current parameters. Any change must stay in sync with the constants in client `rehype-encrypted`. */
export const ITERATIONS = 310_000;

export const VERSION_V1 = "1";
export const VERSION_V2 = "2";

function deriveBytes(key: string, context: string, length: number): Buffer {
    return createHmac("sha256", key).update(context).digest().subarray(0, length);
}

export type EncryptOptions = {
    /** Context identifier used as AAD (usually the slug). Omit to skip AAD, matching v1 behavior. */
    aad?: string;
};

/**
 * Encrypt. Emits the v2 format with a random salt and IV.
 *
 * @param html HTML to encrypt (build-time rendered artifact)
 * @param password Access password set by the author
 * @param slug Post identifier; used in the v1-compatible derivation and bound as the AAD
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
