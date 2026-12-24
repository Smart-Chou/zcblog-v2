import { test, expect, type APIRequestContext } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * M7-3b-2 · Article vertical poster is **build-time static asset** (`/poster/<slug>.png`, 3:4 / 1200×1600).
 *
 * Here verify three things, all against build artifacts:
 *  1. Artifacts actually written to disk: every PNG under `dist/poster/` is 1200×1600 and strictly 3:4
 *  (not "can render" but "actually generated at build time");
 *  2. preview server serves it as static file: `<img src="/poster/…">` path works,
 *  no runtime rendering needed (share modal M7-3c consumes this URL directly);
 *  3. Default OG branch not led astray: same slug's `/og/<slug>.png` still 1200×630.
 *
 * Read-only IHDR (8-byte signature + first 24 bytes), no pixel decode — wrong size is already red.
 */

const FIXTURE = "blog-as-a-product";

/** PNG dimensions: IHDR width/height at bytes 8..16 / 16..24 after signature (big-endian). */
function pngSize(buffer: Buffer): { width: number; height: number } {
    expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const distDir = path.join(process.cwd(), "dist");

async function fetchPng(request: APIRequestContext, url: string): Promise<Buffer> {
    const res = await request.get(url);
    expect(res.status(), `${url} Should be 200`).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/png");
    return res.body();
}

test("dist/poster: every artifact is 1200×1600 and strictly 3:4", () => {
    const dir = path.join(distDir, "poster");
    expect(existsSync(dir), "Missing dist/poster — run pnpm run build:ci first").toBe(true);

    const files = readdirSync(dir).filter((f) => f.endsWith(".png"));
    expect(files.length).toBeGreaterThan(0);

    const wrong: string[] = [];
    for (const file of files) {
        const { width, height } = pngSize(readFileSync(path.join(dir, file)));
        if (width !== 1200 || height !== 1600 || width * 4 !== height * 3) {
            wrong.push(`${file}: ${width}×${height}`);
        }
    }
    expect(wrong, `Non 3:4 poster:${wrong.slice(0, 5).join(", ")}`).toHaveLength(0);
});

test("preview: /poster/<slug>.png accessible as static asset (fixture 1200×1600)", async ({
    request,
}) => {
    const body = await fetchPng(request, `/poster/${FIXTURE}.png`);
    const { width, height } = pngSize(body);
    expect({ width, height }).toEqual({ width: 1200, height: 1600 });
    expect(width * 4).toBe(height * 3);
    // sanity: not empty PNG / not 1×1 placeholder
    expect(body.length).toBeGreaterThan(20_000);
});

test("regression: same slug /og/<slug>.png still 1200×630", async ({ request }) => {
    const body = await fetchPng(request, `/og/${FIXTURE}.png`);
    expect(pngSize(body)).toEqual({ width: 1200, height: 630 });
});
