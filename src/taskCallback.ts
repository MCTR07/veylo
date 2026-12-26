const values = new URLSearchParams(location.search);
const state = values.get("state"),
  code = values.get("code");
const callback = location.pathname;
history.replaceState(null, "", callback);
const message = document.querySelector("main")!;
message.textContent =
  "Return to the original Veylo tab to check task access. You can close this window.";
if (state && /^[\w-]{43}$/.test(state) && "BroadcastChannel" in window) {
  const channel = new BroadcastChannel("veylo-tasks-" + state);
  channel.postMessage({
    state,
    callback,
    code: values.has("error") ? null : code,
  });
  channel.close();
  window.close();
}
export {};
