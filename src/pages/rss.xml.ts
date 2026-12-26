import type { RSSFeedItem } from "@astrojs/rss";
import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { siteConfig } from "@/config";
import { getSortedPosts } from "@/utils/content-utils";
import { getPostUrl } from "@/utils/url-utils";
import { parseMarkdown, processImagesInContent } from "@/utils/feed-utils";

export async function GET(context: APIContext): Promise<Response> {
  if (!context.site) {
    throw Error("site not set");
  }

  const posts = (await getSortedPosts()).filter(
    (post) => !(post.data as any).encrypted && !post.data.draft,
  );

  const feed: RSSFeedItem[] = [];

  for (const post of posts) {
    const body = parseMarkdown(post.body);
    const content = await processImagesInContent(body, post, context);

    feed.push({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.published,
      link: getPostUrl(post),
      categories: post.data.category ? [post.data.category] : undefined,
      content,
    });
  }

  const selfUrl = new URL("rss.xml", context.site).href;
  return rss({
    title: siteConfig.title,
    description: siteConfig.subtitle,
    site: context.site,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
    },
    items: feed,
    customData: `<language>${siteConfig.lang.replace("_", "-")}</language><atom:link href="${selfUrl}" rel="self" type="application/rss+xml" />`,
  });
}
