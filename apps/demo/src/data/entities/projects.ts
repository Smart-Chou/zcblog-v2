/**
 * Demo site project entities (overlay O).
 *
 * Real sites keep their project data here. The theme file `src/data/entities/projects.ts`
 * contains author data; overriding this file removes that identity without changing theme code.
 */
import type { EntityMeta, Project } from "~/types/entities";

export const projectsMeta: EntityMeta = {
    updated: "2026-11-06",
    owner: "Dogeared Demo",
    source: "manual",
};

export const projects: Project[] = [
    {
        id: "dogeared-demo",
        title: { zh: "Dogeared demo site", en: "Dogeared demo site" },
        summary: {
            zh: "A minimal site assembled from the Dogeared theme plus the apps/demo overlay. Config, content and project data live in the overlay and survive theme upgrades.",
            en: "A minimal site assembled from the Dogeared theme plus the apps/demo overlay. Config, content and project data live in the overlay and survive theme upgrades.",
        },
        status: "active",
        started: "2026-11",
        ended: null,
        role: { zh: "Example consumer", en: "Example consumer" },
        stack: ["Astro", "TypeScript", "Dogeared"],
        highlights: [
            {
                zh: "One command assembles and builds theme + overlay",
                en: "One command assembles and builds theme + overlay",
            },
            {
                zh: "Overlay files are untouched by theme upgrades",
                en: "Overlay files are untouched by theme upgrades",
            },
        ],
        links: [{ label: "demo.example.com", href: "https://demo.example.com" }],
        updated: "2026-11-06",
    },
    {
        id: "dogeared-packages",
        title: { zh: "Dogeared npm packages", en: "Dogeared npm packages" },
        summary: {
            zh: "Published tokens and og-image packages: consumers can install them without forking the theme repository.",
            en: "Published tokens and og-image packages: consumers can install them without forking the theme repository.",
        },
        status: "active",
        started: "2026-11",
        ended: null,
        role: { zh: "Package consumer", en: "Package consumer" },
        stack: ["npm", "CSS", "Satori", "Sharp"],
        highlights: [
            {
                zh: "tokens ships CSS variables and tokens.json",
                en: "tokens ships CSS variables and tokens.json",
            },
            {
                zh: "og-image exposes createOgImageRoute",
                en: "og-image exposes createOgImageRoute",
            },
        ],
        links: [
            {
                label: "@marxchou/dogeared-tokens",
                href: "https://www.npmjs.com/package/@marxchou/dogeared-tokens",
            },
        ],
        updated: "2026-11-06",
    },
];
