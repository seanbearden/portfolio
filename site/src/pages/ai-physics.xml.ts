// The feed of the AI in physics log: one item per entry, and one per update to an entry.
import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { checkOf, isoDay, physicsLog } from "@/lib/ai-physics";
import { summarize } from "@/lib/content";

export async function GET(context: APIContext) {
  const entries = await physicsLog();
  const link = (slug: string) => new URL(`/ai-physics#${slug}`, context.site).href;
  const items = entries.flatMap(({ data, body }) => [
    {
      title: data.title,
      pubDate: data.added,
      description: `${checkOf(data.check).label}. ${summarize(body ?? "", 400)}`,
      link: link(data.slug),
    },
    // A reader app drops an item whose address it has seen, so an update carries its day in the query.
    ...data.updates.map((u) => ({
      title: `Update: ${data.title}`,
      pubDate: u.date,
      description: u.text,
      link: link(data.slug).replace("#", `?updated=${isoDay(u.date)}#`),
    })),
  ]);
  return rss({
    title: "Sean Bearden: AI in physics",
    description: "Physics results made with AI, how each was checked, and what changed since.",
    site: context.site!,
    trailingSlash: false,
    items: items.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime()),
  });
}
