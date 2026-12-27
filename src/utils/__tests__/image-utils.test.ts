import { describe, it, expect } from "vitest";
import {
    buildPicImageUrl,
    buildTransformUrl,
    getDisplayImageUrl,
    getPicImageUrl,
    PLACEHOLDER_IMAGE,
} from "../image-utils";
import { imageService } from "../../config/site";

describe("buildTransformUrl", () => {
    const base = "https://example.com";

    it("wraps http(s) URLs with the given width", () => {
        const out = buildTransformUrl("https://img.example.com/a.png", 480, base);
        expect(out).toBe(
            "https://example.com/cdn-cgi/image/width=480,fit=scale-down,format=auto/https://img.example.com/a.png",
        );
    });

    it("includes quality option when provided", () => {
        expect(buildTransformUrl("https://img.example.com/a.png", 800, base, 78)).toContain(
            "width=800,fit=scale-down,format=auto,quality=78",
        );
    });

    it("returns non-http paths untouched", () => {
        expect(buildTransformUrl("/cover.png", 480, base)).toBe("/cover.png");
        expect(buildTransformUrl("", 480, base)).toBe("");
    });

    it("does not double-wrap transformed URLs", () => {
        const once = buildTransformUrl("https://img.example.com/a.png", 480, base);
        expect(buildTransformUrl(once, 640, base)).toBe(once);
    });

    it("tolerates a trailing slash in the base URL", () => {
        expect(buildTransformUrl("https://img.example.com/a.png", 480, `${base}/`)).toContain(
            "https://example.com/cdn-cgi/image/",
        );
    });
});

describe("buildPicImageUrl", () => {
    it("keeps the placeholder for an empty path", () => {
        expect(buildPicImageUrl("", "https://img.example.com", "/api/pic")).toBe(PLACEHOLDER_IMAGE);
    });

    it("joins relative paths onto the image service base", () => {
        expect(buildPicImageUrl("/x/y.png", "https://img.example.com", "/api/pic")).toBe(
            "https://img.example.com/api/pic/x/y.png",
        );
    });

    it("returns relative paths untouched when no base URL is configured", () => {
        expect(buildPicImageUrl("/x/y.png", "", "/api/pic")).toBe("/x/y.png");
    });

    it("passes absolute URLs through even with a base URL configured", () => {
        expect(
            buildPicImageUrl(
                "https://cdn.example.com/a.png",
                "https://img.example.com",
                "/api/pic",
            ),
        ).toBe("https://cdn.example.com/a.png");
    });
});

describe("getPicImageUrl", () => {
    it("keeps the placeholder for an empty path", () => {
        expect(getPicImageUrl("")).toBe(PLACEHOLDER_IMAGE);
    });

    it("joins relative paths onto the image service base", () => {
        const result = getPicImageUrl("/x/y.png");
        if (imageService.baseUrl) {
            expect(result).toContain(`${imageService.picPath}/x/y.png`);
        } else {
            expect(result).toBe("/x/y.png");
        }
    });
});

describe("default image config", () => {
    it("keeps direct image host URLs when site transform is disabled", () => {
        expect(getDisplayImageUrl("/x.png", 640)).toBe("/x.png");
        const result = getPicImageUrl("/x/y.png", 640);
        if (imageService.baseUrl) {
            expect(result).toBe(`${imageService.baseUrl}${imageService.picPath}/x/y.png`);
        } else {
            expect(result).toBe("/x/y.png");
        }
        expect(getPicImageUrl("/x/y.png", 640)).not.toContain("/cdn-cgi/image/");
    });
});
