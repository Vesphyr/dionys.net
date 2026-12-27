import type { RSSFeedItem } from "@astrojs/rss";
import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { profileConfig, siteConfig } from "@/config";
import { getSortedPosts } from "@/utils/content-utils";
import { getPostUrl } from "@/utils/url-utils";
import { parseMarkdown, processImagesInContent } from "@/utils/feed-utils";
import { escapeXmlAttribute, escapeXmlText } from "@/utils/xml-utils";

export async function GET(context: APIContext): Promise<Response> {
  if (!context.site) {
    throw Error("site not set");
  }

  const posts = (await getSortedPosts()).filter((post) => !post.data.draft);

  const feed: RSSFeedItem[] = [];

  for (const post of posts) {
    const body = parseMarkdown(post.body);
    const content = await processImagesInContent(body, post, context);
    const categories = Array.from(
      new Set(
        [post.data.category, ...(post.data.tags ?? [])].filter(
          (item): item is string => Boolean(item),
        ),
      ),
    );

    feed.push({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.published,
      link: getPostUrl(post),
      categories: categories.length > 0 ? categories : undefined,
      content,
      customData: `<dc:creator>${escapeXmlText(profileConfig.name)}</dc:creator>`,
    });
  }

  const latestTimestamp = posts.reduce((max, post) => {
    const candidate = (post.data.updated ?? post.data.published).getTime();
    return candidate > max ? candidate : max;
  }, 0);
  const lastBuildDate = latestTimestamp
    ? `<lastBuildDate>${new Date(latestTimestamp).toUTCString()}</lastBuildDate>`
    : "";
  const selfUrl = new URL("rss.xml", context.site).href;
  return rss({
    title: siteConfig.title,
    description: siteConfig.subtitle,
    site: context.site,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
      dc: "http://purl.org/dc/elements/1.1/",
    },
    items: feed,
    customData: `<language>${siteConfig.lang.replace("_", "-")}</language>${lastBuildDate}<atom:link href="${escapeXmlAttribute(selfUrl)}" rel="self" type="application/rss+xml" />`,
  });
}
