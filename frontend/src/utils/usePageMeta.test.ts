// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePageMeta, formatTitle, DEFAULT_TITLE, DEFAULT_DESCRIPTION } from "./usePageMeta";

const description = () =>
  document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;

describe("usePageMeta", () => {
  it("formats titles with the site name", () => {
    expect(formatTitle("About")).toBe("About — Sean Bearden, Ph.D.");
    expect(formatTitle()).toBe(DEFAULT_TITLE);
  });

  it("sets the title and description, falling back to defaults", () => {
    type Props = { title?: string; description?: string };
    const initialProps: Props = { title: "Blog", description: "Posts" };
    const { rerender } = renderHook((p: Props) => usePageMeta(p), { initialProps });
    expect(document.title).toBe("Blog — Sean Bearden, Ph.D.");
    expect(description()).toBe("Posts");

    rerender({});
    expect(document.title).toBe(DEFAULT_TITLE);
    expect(description()).toBe(DEFAULT_DESCRIPTION);
    expect(document.querySelectorAll('meta[name="description"]').length).toBe(1);
  });
});
