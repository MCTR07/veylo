import { broadcastResponseToMainFrame } from "@azure/msal-browser/redirect-bridge";
broadcastResponseToMainFrame().catch(() => {
  document.querySelector("main")!.textContent =
    "Could not finish sign-in. Close this window and try again from Veylo.";
});
