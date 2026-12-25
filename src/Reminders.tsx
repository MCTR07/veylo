import { useEffect, useState } from "react";
import { noticesDue, quiet } from "./premium";
export function Reminders({ b, storageId, clock, blocked }: any) {
  useEffect(() => {
    const prefs = b.alerts;
    if (
      !prefs?.desktop ||
      blocked ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    const now = new Date();
    if (quiet(prefs.start, prefs.end, now.toTimeString().slice(0, 5))) return;
    const list = noticesDue(b, now).filter(
      (a) => !b.seen?.includes(a.id) && a.due > now.valueOf() - 86400000,
    );
    const key = "veylo.alerts." + storageId;
    try {
      const sent: string[] = JSON.parse(sessionStorage.getItem(key) || "[]");
      const fresh = list.filter((x) => !sent.includes(x.id));
      if (!fresh.length) return;
      const title =
        "Veylo · " +
        fresh.length +
        (fresh.length === 1 ? " reminder" : " reminders");
      const options = {
        body: "Open Insights to review your schedule.",
        tag: "veylo-due",
      };
      const mark = () =>
        sessionStorage.setItem(
          key,
          JSON.stringify([...sent, ...fresh.map((x) => x.id)].slice(-1000)),
        );
      if ("serviceWorker" in navigator)
        void navigator.serviceWorker
          .getRegistration()
          .then((reg) => {
            if (reg?.active) return reg.showNotification(title, options);
            new Notification(title, options);
          })
          .then(mark)
          .catch(() => {});
      else {
        new Notification(title, options);
        mark();
      }
    } catch {}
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
          {[0, 5, 10, 15, 30, 60].map((n) => (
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
