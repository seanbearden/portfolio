/**
 * Dev-only preview of the flow engine: `npm run dev`, then open /flow-preview.html.
 * Not part of the production build (vite builds index.html only).
 * ?theme=light|dark forces a theme; the buttons exercise the Guide tools.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Preview } from "./Preview";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
