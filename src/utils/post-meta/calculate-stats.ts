import getReadingTime from "reading-time";

export function calculateStats(content: string) {
    if (!content) {
        return {
            wordCount: 0,
            readTime: "N/A",
        };
    }

    const readingTimeResult = getReadingTime(content);

    return {
        wordCount: readingTimeResult.words,
        readTime: readingTimeResult.text,
    };
}
