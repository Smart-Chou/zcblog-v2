import { formatDateToYYYYMMDD } from "./date-utils";

export interface SeriesDatedPost {
    data: {
        pubDate: Date;
        upDate?: Date;
    };
}

export interface SeriesDateRange {
    published: string | null;
    modified: string | null;
}

export function seriesDateRange(posts: SeriesDatedPost[]): SeriesDateRange {
    if (posts.length === 0) return { published: null, modified: null };
    let earliest = posts[0].data.pubDate;
    let latest = posts[0].data.upDate ?? posts[0].data.pubDate;
    for (const post of posts) {
        if (post.data.pubDate.getTime() < earliest.getTime()) earliest = post.data.pubDate;
        const updated = post.data.upDate ?? post.data.pubDate;
        if (updated.getTime() > latest.getTime()) latest = updated;
    }
    return {
        published: formatDateToYYYYMMDD(earliest),
        modified: formatDateToYYYYMMDD(latest),
    };
}
