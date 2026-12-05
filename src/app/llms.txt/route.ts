import { getSitemapData } from "../../lib/server/firestore-read";

const baseUrl = process.env.BASE_URL ?? "https://devtyp.i.ng";

function humanize(slug: string): string {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Rebuild at most once a day. Content writes refresh it sooner.
export const revalidate = 86400;

export async function GET() {
  const topics = await getSitemapData();

  const topicLinks = topics
    .map(
      (topic) => `- [${humanize(topic.slug)}](${baseUrl}/${topic.slug}): ${
        topic.exerciseSlugs.length
      } typing exercise${topic.exerciseSlugs.length === 1 ? "" : "s"}`,
    )
    .join("\n");

  const body = `# DevTyp.i.ng

> Touch typing practice built from real, licence-clean code samples instead of generic prose. Pick a language or tool, type the sample, get instant accuracy and words-per-minute feedback.

## Topics

${topicLinks}

## Reference

- [Full sitemap](${baseUrl}/sitemap.xml): every topic and exercise URL
- [About](${baseUrl}/about): what this project is and why it exists
- [Attribution](${baseUrl}/attribution): licence and provenance for every non-original exercise
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
}
