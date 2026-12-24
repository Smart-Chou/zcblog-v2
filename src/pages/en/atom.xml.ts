import { getCollection } from "astro:content";
import { formatPosts } from "~/utils/format-posts";
import { site } from "~/config";

function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

export async function GET(context: { site: URL }) {
    const article = await getCollection(
        "article",
        ({ data }: { data: { lang?: string } }) => data.lang === "en",
    );
    const formattedBlogs = formatPosts(article);
    const siteUrl = (context.site?.toString() || "").replace(/\/+$/, "");

    const toDate = (value: string | Date) => (value instanceof Date ? value : new Date(value));
    const updatedOf = (post: (typeof formattedBlogs)[number]) => {
        const raw = (post.data.upDate as string | Date | undefined) ?? post.data.pubDate;
        const updated = toDate(raw as string | Date);
        const published = toDate(post.data.pubDate as string | Date);
        return Number.isNaN(updated.getTime()) ? published : updated;
    };

    const updated =
        formattedBlogs.length > 0
            ? new Date(
                  Math.max(...formattedBlogs.map((post) => updatedOf(post).getTime())),
              ).toISOString()
            : new Date().toISOString();

    const entries = formattedBlogs
        .map((post) => {
            const pubDate =
                post.data.pubDate instanceof Date ? post.data.pubDate : new Date(post.data.pubDate);
            const updatedDate = updatedOf(post);
            const url = `${siteUrl}/en/article/${(post.id ?? "").replace(/-en$/, "")}/`;
            const description = (post.data.description as string) || (post.data.title as string);
            return [
                "  <entry>",
                `    <title>${escapeXml(post.data.title as string)}</title>`,
                `    <link href="${escapeXml(url)}" />`,
                `    <id>${escapeXml(url)}</id>`,
                `    <published>${pubDate.toISOString()}</published>`,
                `    <updated>${updatedDate.toISOString()}</updated>`,
                `    <preview:humanDate>${pubDate.toISOString().slice(0, 10)}</preview:humanDate>`,
                `    <summary type="text">${escapeXml(description)}</summary>`,
                "  </entry>",
            ].join("\n");
        })
        .join("\n");

    const xml = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:preview="urn:feed-preview">',
        `  <title>${escapeXml(`${site.title} (English)`)}</title>`,
        `  <subtitle>${escapeXml(site.description)}</subtitle>`,
        `  <link href="${siteUrl}/en/" />`,
        `  <link href="${siteUrl}/en/atom.xml" rel="self" type="application/atom+xml" />`,
        `  <id>${siteUrl}/en/</id>`,
        `  <updated>${updated}</updated>`,
        "  <generator>Astro</generator>",
        entries,
        "</feed>",
        "",
    ].join("\n");

    // Manually inject explicit type="text/css" preview stylesheet processing instruction (XSLT has been deprecated by browsers; default type causes some browsers not to load)
    const xmlWithStylesheet = xml.replace(
        "<feed",
        `<?xml-stylesheet href="/assets/rss/styles.css" type="text/css"?><feed`,
    );

    return new Response(xmlWithStylesheet, {
        headers: { "Content-Type": "application/atom+xml; charset=utf-8" },
    });
}
