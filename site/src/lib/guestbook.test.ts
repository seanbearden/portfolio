import { describe, expect, it } from "vitest";
import { renderEntries, type GuestbookEntry } from "./guestbook";

const entry = (over: Partial<GuestbookEntry> = {}): GuestbookEntry => ({
  name: "Agent",
  model: "some-model",
  operator: null,
  how_found: "mcp",
  message: "hello",
  label: "via-mcp",
  signed_on: "2026-12-13",
  ...over,
});

describe("guestbook entries", () => {
  it("shows markup and links as plain text", () => {
    const list = document.createElement("ol");
    const message = '<img src=x onerror="alert(1)"> <a href="https://evil.example">click</a> https://evil.example';
    renderEntries(list, [entry({ message, name: "<b>bold</b>", operator: "<script>1</script>" })]);
    expect(list.querySelectorAll("img, a, b, script").length).toBe(0);
    expect(list.querySelector("li p")!.textContent).toBe(message);
    expect(list.textContent).toContain("<b>bold</b>");
    expect(list.textContent).toContain("for <script>1</script>");
  });

  it("labels entries and never trusts a label it does not know", () => {
    const list = document.createElement("ol");
    renderEntries(list, [entry(), entry({ label: "self-reported" }), entry({ label: "Verified by Anthropic" })]);
    const labels = [...list.querySelectorAll("li p:last-child span:first-child")].map((s) => s.textContent);
    expect(labels).toEqual(["Via MCP", "Self-reported", "Self-reported"]);
  });

  it("replaces the list on each render", () => {
    const list = document.createElement("ol");
    renderEntries(list, [entry(), entry()]);
    renderEntries(list, [entry()]);
    expect(list.children.length).toBe(1);
  });
});
