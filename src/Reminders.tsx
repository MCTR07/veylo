import { useEffect, useState } from "react";
import { deliverBatch, leadTimes } from "./notifications";

export function Reminders({ b, storageId, clock, blocked }: any) {
  useEffect(() => {
    let alive = true;
    const active = () =>
      alive &&
      !blocked &&
      b.alerts?.desktop &&
      "Notification" in window &&
      Notification.permission === "granted";
    if (!active()) return;
    try {
      const key = "veylo.alerts." + storageId;
      const deliver = (shared: boolean) => deliverBatch({
        board: b,
        storage: shared ? window.localStorage : window.sessionStorage,
        legacyStorage: shared ? window.sessionStorage : undefined,
        key,
        now: new Date(),
        active,
        show: async (title, options) => {
          const reg =
            "serviceWorker" in navigator
              ? await navigator.serviceWorker
                  .getRegistration()
                  .catch(() => undefined)
              : undefined;
          if (!active()) throw Error("Reminders paused.");
          if (reg?.active) return reg.showNotification(title, options);
          const notice = new Notification(title, options);
          notice.onclick = () => {
            notice.close();
            // Keep any existing editor or draft in its original tab.
            window.open("/?view=insights", "_blank", "noopener,noreferrer");
          };
        },
      });
      // Serialize receipt reads, display and writes across same-origin tabs.
      // Older browsers retain the previous per-tab behavior.
      if (navigator.locks) {
        void navigator.locks.request(key, () => deliver(true)).catch(() => {});
      } else {
        void deliver(false);
      }
    } catch {
      // A browser that disables storage cannot deduplicate safely.
    }
    return () => {
      alive = false;
    };
  }, [b, storageId, clock, blocked]);
  return null;
}
export function Preferences({ b, update }: any) {
  const [msg, say] = useState("");
  const p = b.alerts || {};
  const set = (key: string, value: any) =>
    update((n: any) => (n.alerts = { ...n.alerts, [key]: value }));
  async function enable() {
    if (p.desktop) {
      set("desktop", false);
      say("Browser reminders disabled.");
      return;
    }
    try {
      if (
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      )
        throw Error();
      set("desktop", true);
      say("Reminders enabled on permitted devices.");
    } catch {
      say(
        "Browser notifications are unavailable or blocked. In-app reminders are still available.",
      );
    }
  }
  return (
    <details>
      <summary>Reminder preferences</summary>
      {["task", "deadline", "ticket", "meeting"].map((k) => (
        <label key={k} className="choice">
          <input
            type="checkbox"
            checked={p[k] !== false}
            onChange={(e) => set(k, e.target.checked)}
          />
          {k.charAt(0).toUpperCase() + k.slice(1)} reminders
        </label>
      ))}
      <label>
        Advance reminder
        <select
          value={p.lead || 0}
          onChange={(e) => set("lead", +e.target.value)}
        >
          {leadTimes.map((n) => (
            <option key={n} value={n}>
              {n ? n + " minutes early" : "At start"}
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        {["start", "end"].map((k) => (
          <label key={k}>
            Quiet hours {k}
            <input
              type="time"
              value={p[k] || ""}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <p>
        Quiet hours silence browser reminders. Keep this workspace open.
        Delivery while closed requires a push service.
      </p>
      <button aria-pressed={!!p.desktop} onClick={enable}>
        {p.desktop ? "Disable" : "Enable"} browser reminders
      </button>
      <p role="status">{msg}</p>
    </details>
  );
}
