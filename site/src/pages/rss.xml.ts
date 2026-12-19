import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { blogPosts, summarize } from "@/lib/content";

export async function GET(context: APIContext) {
  const posts = await blogPosts();
  return rss({
    title: "Sean Bearden: writing",
    description: "Data science, AI agents, physics and talks.",
    site: context.site!,
    // The site never uses trailing slashes; without this each feed link costs a redirect.
    trailingSlash: false,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: summarize(p.body ?? "", 300),
      link: `/blog/${p.data.slug}`,
    })),
  });
}
