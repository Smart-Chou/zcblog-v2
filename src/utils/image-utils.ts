import { imageService, site } from "~/config";

/** Local placeholder image when image hosting is not configured (theme users can replace public/cover.png themselves). */
export const PLACEHOLDER_IMAGE = "/cover.png";

/** Whether an external image hosting service is configured */
export const hasImageService = Boolean(imageService.baseUrl);

function generateRandomString(length: number = 10): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

/**
 * Build Cloudflare Image Transformations URL (pure function for testability).
 * Requires Image Transformations enabled on the zone of the site domain; only processes absolute http(s) URLs,
 * URLs already containing /cdn-cgi/image/ are returned as-is to avoid duplicate nesting.
 */
export function buildTransformUrl(
    url: string,
    width: number,
    baseUrl: string,
    quality?: number,
): string {
    if (!url || !width || !/^https?:\/\//.test(url)) return url;
    if (url.includes("/cdn-cgi/image/")) return url;
    const base = baseUrl.replace(/\/+$/, "");
    const options = [`width=${width}`, "fit=scale-down", "format=auto"];
    if (quality) options.push(`quality=${quality}`);
    return `${base}/cdn-cgi/image/${options.join(",")}/${url}`;
}

/**
 * Image display URL: apply /cdn-cgi/image/ by width when the image host enables edge thumbnails (imageService.transform);
 * return as-is when disabled or not applicable (relative paths/placeholders).
 */
export function getDisplayImageUrl(url: string, width: number): string {
    if (!imageService.transform?.enable) return url;
    return buildTransformUrl(url, width, site.url, imageService.transform.quality);
}

/** Random illustration URL (falls back to local placeholder when image hosting not configured; optional width for edge thumbnail) */
export function getRandomImageUrl(width?: number): string {
    if (!hasImageService) return PLACEHOLDER_IMAGE;
    const url = `${imageService.baseUrl}${imageService.randomPath}?${generateRandomString()}`;
    return width ? getDisplayImageUrl(url, width) : url;
}

/** Concatenate image hosting specific image URL (pure function for testability) */
export function buildPicImageUrl(path: string, baseUrl: string, picPath: string): string {
    if (!path) return PLACEHOLDER_IMAGE;
    if (!baseUrl || /^https?:\/\//.test(path)) return path;
    return `${baseUrl}${picPath}${path}`;
}

/** Image hosting specific image URL (use as-is when image hosting not configured or already a full URL; optional width for edge thumbnail) */
export function getPicImageUrl(path: string, width?: number): string {
    const url = buildPicImageUrl(path, imageService.baseUrl, imageService.picPath);
    return width ? getDisplayImageUrl(url, width) : url;
}
