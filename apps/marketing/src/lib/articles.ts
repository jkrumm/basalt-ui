import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import type { SitePost } from "basalt-ui/static";

import { proofFile, proofPicture } from "./proof-shot";
import { readingMinutes } from "./site";

export type Article = CollectionEntry<"articles">;

/** Who wrote the articles: the name and the page that speaks for them, in the byline and the Article data. */
export const AUTHOR = { name: "Johannes Krumm", url: "https://github.com/jkrumm" } as const;

/** The words an article page and the feed show; this site is English. */
export const ARTICLE_LABELS = {
  articles: "Articles",
  breadcrumb: "Breadcrumb",
  updated: "Updated",
  related: "Read next",
  feedTitle: "Basalt UI articles",
  feedDescription: "Measured notes on building content sites with basalt-ui.",
} as const;

/** The day an article last changed. */
export const changed = (article: Article): Date => article.data.updated ?? article.data.date;

/** Featured articles first, then the newest. */
export async function loadArticles(): Promise<Article[]> {
  return (await getCollection("articles")).toSorted(
    (a, b) =>
      Number(b.data.featured) - Number(a.data.featured) ||
      b.data.date.getTime() - a.data.date.getTime(),
  );
}

export const articleHref = (article: Article): string => `/articles/${article.id}/`;

/**
 * The picture on an article's card: the desktop WebP, light and dark, of the proof capture its front matter names.
 * An id proof.json does not hold fails the build. The share image stays the generated /og card.
 */
export function articleCover(article: Article): NonNullable<SitePost["image"]> {
  const picture = proofPicture(article.data.cover);
  const light = proofFile(picture, "light", "desktop", "webp");
  const dark = proofFile(picture, "dark", "desktop", "webp");
  return { light: light.url, dark: dark.url, width: light.width, height: light.height };
}

export function articlePost(article: Article): SitePost {
  return {
    href: articleHref(article),
    title: article.data.title,
    description: article.data.description,
    date: article.data.date,
    meta: `${readingMinutes(article.body)} min read`,
    tags: article.data.tags,
    image: articleCover(article),
  };
}
