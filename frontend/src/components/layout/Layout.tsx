import { Outlet } from "react-router";
import { MotionConfig } from "framer-motion";
import { Header } from "./Header";
import { Footer } from "./Footer";

// The site-wide PortfolioChatbot (PR #186 and follow-ups) is not rendered:
// its /api/chat backend was never deployed, so the widget could only fail.
// The components stay in the tree until the Guide replaces them in the
// overhaul. Until then the hero links to the working resume chatbot.

export function Layout() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-svh flex-col">
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
