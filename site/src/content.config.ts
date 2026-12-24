import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Content lives in the repo-level content/ folder. The schemas reject a malformed post at build.
const blog = defineCollection({
  loader: glob({ base: "../content/blog", pattern: "*.md", generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    title: z.string(),
    // Shorter title for the <title> tag and search results, when the title runs past 65 characters.
    seoTitle: z.string().max(65).optional(),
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
    seoTitle: z.string().max(65).optional(),
    subtitle: z.string().optional(),
    slug: z.string(),
    order: z.number().default(0),
    skills: z.array(z.string()).default([]),
    link: z.string().optional(),
    cta: z.string().optional(),
    image: z.string().optional(),
  }),
});

// The GAIA Scrum framework document, shown at /gaia-scrum/framework.
const gaiaScrum = defineCollection({
  loader: glob({ base: "../content/gaia-scrum", pattern: "*.md", generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    title: z.string(),
    version: z.string(),
    status: z.string().optional(),
    date: z.coerce.date(),
    slug: z.string(),
  }),
});

export const collections = { blog, portfolio, gaiaScrum };
