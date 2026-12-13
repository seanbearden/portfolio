import { useEffect } from "react";

export const SITE_NAME = "Sean Bearden, Ph.D.";
export const DEFAULT_TITLE = `${SITE_NAME} — Director of Data Science & Strategy`;
export const DEFAULT_DESCRIPTION =
  "Sean Bearden, Ph.D. — Director of Data Science & Strategy at Bayview Solutions and Cash Lane. Decision models for lending, AI agents in production on Google Cloud, and a physics background in memcomputing.";

/** "About" → "About — Sean Bearden, Ph.D."; no title → the site default. */
export function formatTitle(title?: string): string {
  return title ? `${title} — ${SITE_NAME}` : DEFAULT_TITLE;
}

/**
 * Sets document.title and the meta description for the current route.
 * The site is client-rendered, so crawlers that run JS (Google) see these;
 * index.html carries the defaults for those that don't.
 */
export function usePageMeta({ title, description }: { title?: string; description?: string } = {}) {
  useEffect(() => {
    document.title = formatTitle(title);
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description ?? DEFAULT_DESCRIPTION;
  }, [title, description]);
}
