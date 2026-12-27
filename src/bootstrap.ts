import "./planner.css";
import "./auth.css";
import "./v4.css";
import "./personal.css";
import { resumeAuth, warmClient } from "./client";

// Fetch code in parallel for returning sessions. Components and workspace
// requests still wait for verified authentication and the session RPC.
if (resumeAuth) {
  void warmClient().catch(() => {});
  void import("./Planner").catch(() => {});
  if (import.meta.env.VITE_CHECK_WORKSPACE_SESSION !== "fixture")
    void import("./StepUp").catch(() => {});
}

void import("./main").catch(() => {
  const root = document.getElementById("root");
  if (!root) return;
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent =
    "Veylo could not load. Check your connection and try again.";
  const retry = document.createElement("button");
  retry.textContent = "Reload";
  retry.onclick = () => location.reload();
  root.replaceChildren(message, retry);
});
