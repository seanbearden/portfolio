import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Content stays in the repo-level content/ folder, shared with ../frontend
// until cutover. The schemas reject a malformed post at build.
const blog = defineCollection({
  loader: glob({ base: "../content/blog", pattern: "*.md", generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    slug: z.string(),
    oldUrl: z.string().optional(),
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    image: z.string().optional(),
  }),
});

const portfolio = defineCollection({
  loader: glob({ base: "../content/portfolio", pattern: "*.md", generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    slug: z.string(),
    order: z.number().default(0),
    skills: z.array(z.string()).default([]),
    link: z.string().optional(),
    cta: z.string().optional(),
    image: z.string().optional(),
  }),
});

export const collections = { blog, portfolio };
