/**
 * Decode Base64 string to UTF-8 string.
 *
 * Browser atob() only correctly decodes Latin-1 (single-byte);
 * multi-byte UTF-8 characters like Chinese require TextDecoder conversion.
 */
export function b64ToUtf8(b64: string): string {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}
