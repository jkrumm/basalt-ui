import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";
import type { SitePost } from "basalt-ui/static";

import proof from "../data/proof.json";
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

const files = import.meta.glob<string>("../assets/proof/*.{avif,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

/**
 * The picture on an article's card: the desktop WebP, light and dark, of the proof capture its front matter names.
 * An id proof.json does not hold fails the build. The share image stays the generated /og card.
 */
export function articleCover(article: Article): NonNullable<SitePost["image"]> {
  const { cover } = article.data;
  const picture = proof.pictures.find((candidate) => candidate.id === cover);
  const shot = (scheme: "light" | "dark") => {
    const file = picture?.files.find(
      (candidate) =>
        candidate.scheme === scheme &&
        candidate.viewport === "desktop" &&
        candidate.format === "webp",
    );
    const url = file === undefined ? undefined : files[`../assets/proof/${file.file}`];
    if (file === undefined || url === undefined) {
      throw new Error(
        `articleCover: ${article.id}: proof.json has no ${scheme} desktop WebP "${cover}"`,
      );
    }
    return { url, width: file.width, height: file.height };
  };
  const light = shot("light");
  return { light: light.url, dark: shot("dark").url, width: light.width, height: light.height };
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
