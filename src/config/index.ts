import * as siteConfig from "./site";
import * as featureConfig from "./feature";
import * as uiConfig from "./ui";
import * as servicesConfig from "./services";

export * from "./site";
export * from "./feature";
export * from "./ui";
export * from "./services";

// Export structure remains consistent with legacy self.config.ts (backward compatible).
export const { site, author, notFoundPage, tagsPage, archivesPage, redirectPage, imageService } =
    siteConfig;

export const {
    config,
    pageView,
    postView,
    donate,
    comments,
    waline,
    twikoo,
    search,
    umami,
    popular,
    notice,
    watermark,
    share,
} = featureConfig;

export const { categories, socialLinks, friendsPage, footerList } = uiConfig;

export const { servicesZh, servicesEn, contactZh, contactEn } = servicesConfig;
