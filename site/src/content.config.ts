import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { CHECK_IDS } from "./lib/ai-physics-checks";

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

// The AI in physics log, shown at /ai-physics. How to write an entry: content/ai-physics/README.md.
const aiPhysics = defineCollection({
  loader: glob({ base: "../content/ai-physics", pattern: ["*.md", "!README.md"], generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    title: z.string().max(110),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    date: z.coerce.date(),
    added: z.coerce.date(),
    check: z.enum(CHECK_IDS),
    // "gym" marks a result of Sean's own math gym, so a reader never takes it for outside work.
    origin: z.enum(["field", "gym"]).default("field"),
    checked: z.string(),
    limits: z.string(),
    sources: z.array(z.object({ title: z.string(), url: z.url({ protocol: /^https$/ }), read: z.coerce.date() })).min(1),
    updates: z.array(z.object({ date: z.coerce.date(), text: z.string() })).default([]),
  }),
});

// Sean's own view, in his words (content/ai-physics/views/*.md). Kept apart from the log so that
// nothing the AI wrote is ever read as his opinion.
const aiPhysicsViews = defineCollection({
  loader: glob({ base: "../content/ai-physics/views", pattern: "*.md", generateId: ({ data }) => String(data.slug) }),
  schema: z.object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    date: z.coerce.date(),
    title: z.string().max(80),
    reading: z.object({ title: z.string(), url: z.url({ protocol: /^https$/ }) }).optional(),
    quote: z.object({ text: z.string(), by: z.string(), source: z.string(), url: z.url({ protocol: /^https$/ }) }).optional(),
  }),
});

export const collections = { blog, portfolio, gaiaScrum, aiPhysics, aiPhysicsViews };
