import rss from "@astrojs/rss";
import type { APIContext } from "astro";

import { ARTICLE_LABELS, AUTHOR, articleHref, changed, loadArticles } from "../../lib/articles";

/** The feed of the articles, newest first: title, address, day and standfirst of each. */
export async function GET(context: APIContext): Promise<Response> {
  const site = context.site ?? new URL("https://basalt-ui.com");
  const articles = (await loadArticles()).toSorted(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
  return rss({
    title: ARTICLE_LABELS.feedTitle,
    description: ARTICLE_LABELS.feedDescription,
    site,
    xmlns: { atom: "http://www.w3.org/2005/Atom", dc: "http://purl.org/dc/elements/1.1/" },
    customData: [
      "<language>en</language>",
      `<lastBuildDate>${new Date(Math.max(...articles.map((a) => changed(a).getTime()))).toUTCString()}</lastBuildDate>`,
      `<atom:link href="${new URL("/articles/rss.xml", site).href}" rel="self" type="application/rss+xml"/>`,
    ].join(""),
    items: articles.map((article) => ({
      title: article.data.title,
      description: article.data.description,
      link: articleHref(article),
      pubDate: article.data.date,
      categories: [...article.data.tags],
      customData: `<dc:creator>${AUTHOR.name}</dc:creator>`,
    })),
  });
}
