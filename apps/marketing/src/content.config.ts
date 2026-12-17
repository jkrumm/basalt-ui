import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

export const collections = {
  // One MDX file per docs page (src/content/docs/docs/<slug>.mdx). `group` is its sidebar heading and `order`
  // its place in the reading order; `slug` overrides the file name in the address.
  docs: defineCollection({
    loader: glob({ pattern: "*.mdx", base: "./src/content/docs/docs" }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      group: z.string(),
      order: z.number(),
      slug: z.string().optional(),
    }),
  }),
  // One MDX file per guide (src/guides/<slug>.mdx): adding a guide is adding the file. `order` places it in
  // the series, which the sidebar, the index and the pager follow.
  guides: defineCollection({
    loader: glob({ pattern: "*.mdx", base: "./src/guides" }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      date: z.coerce.date(),
      order: z.number(),
    }),
  }),
  // The package's own doc of every part (packages/basalt-ui/docs/<stem>.md): the part reference at /docs/parts/<stem>.
  // The pattern is not recursive, so the recipes are no entries. The id is the file stem.
  parts: defineCollection({
    loader: glob({ pattern: "*.md", base: "../../packages/basalt-ui/docs" }),
    schema: z.looseObject({
      name: z.string().optional(),
      subpath: z.string().optional(),
      "use when": z.string().optional(),
      "never when": z.string().optional(),
      instead: z.array(z.string()).optional(),
    }),
  }),
  // One MDX file per article (src/articles/<slug>.mdx). `featured` puts it first on /articles; `updated` is the
  // lastmod of its sitemap entry and the feed's newest date; `cover` is the id of a picture in src/data/proof.json,
  // shown on the card (the share image stays the generated og card).
  articles: defineCollection({
    loader: glob({ pattern: "*.mdx", base: "./src/articles" }),
    schema: z.object({
      title: z.string(),
      description: z.string(),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      featured: z.boolean().default(false),
      cover: z.string(),
      tags: z.array(z.string()).default([]),
    }),
  }),
};
