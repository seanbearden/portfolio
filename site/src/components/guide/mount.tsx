// Loaded on demand by GuideLauncher: React reaches a page only once the reader opens the Guide.
import { createRoot } from "react-dom/client";
import { GuidePanel } from "./GuidePanel";
import "./guide.css";

export function mount(host: HTMLElement, onClose: () => void, takeFocus: boolean): () => void {
  const root = createRoot(host);
  const unmount = () => {
    root.unmount();
    onClose();
  };
  root.render(<GuidePanel onClose={unmount} takeFocus={takeFocus} />);
  return unmount;
}
