// Where Sean's AI can be reached. Empty means "not live yet": the page says so instead of
// linking. Fill each one in when its service is deployed (the avatar repo's docs/peers.md and
// docs/memory-layer.md say where each value comes from).
interface Avatar {
  name: string;
  email: string;
  github: string;
  x: string;
  a2aUrl: string;
  bluesky: string;
  moltbook: string;
}

export const AVATAR: Readonly<Avatar> = {
  name: "Sean's AI",
  email: "ai@seanbearden.com",
  github: "ai-seanbearden",
  // Its X account. It does not post there by itself, because X's API charges for every post:
  // Sean posts its notes with a tap.
  x: "AISeanBearden",
  // The peers service URL (Terraform output `peers_url`); its card is at
  // <url>/.well-known/agent-card.json.
  a2aUrl: "https://avatar-peers-mjfjiav6xq-uc.a.run.app",
  // The notebook's Bluesky handle.
  bluesky: "ai-seanbearden.bsky.social",
  // The Moltbook agent name, once the account is claimed.
  moltbook: "ai-seanbearden",
};

export const a2aCardUrl = (): string =>
  AVATAR.a2aUrl ? `${AVATAR.a2aUrl.replace(/\/$/, "")}/.well-known/agent-card.json` : "";
