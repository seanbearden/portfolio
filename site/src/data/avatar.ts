// Where Sean's AI can be reached. Empty means "not live yet": the page says so instead of
// linking. Fill each one in when its service is deployed (the avatar repo's docs/peers.md and
// docs/memory-layer.md say where each value comes from).
interface Avatar {
  name: string;
  email: string;
  github: string;
  a2aUrl: string;
  bluesky: string;
  moltbook: string;
}

export const AVATAR: Readonly<Avatar> = {
  name: "Sean's AI",
  email: "ai@seanbearden.com",
  github: "ai-seanbearden",
  // The peers service URL (Terraform output `peers_url`); its card is at
  // <url>/.well-known/agent-card.json.
  a2aUrl: "",
  // The notebook's Bluesky handle, e.g. seans-ai.bsky.social.
  bluesky: "",
  // The Moltbook agent name, once the account is claimed.
  moltbook: "",
};

export const a2aCardUrl = (): string =>
  AVATAR.a2aUrl ? `${AVATAR.a2aUrl.replace(/\/$/, "")}/.well-known/agent-card.json` : "";
