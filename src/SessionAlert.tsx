import { useState, useEffect } from "react";
import { db } from "./client";
export type Device = {
  id: string;
  started: string;
  current: boolean;
  mfa: boolean;
  recognized?: boolean;
};
export function needsReview(d: Device) {
  return !d.current && d.recognized === false;
}
export function SessionAlert({ open }: { open: () => void }) {
  const [count, set] = useState(0);
  useEffect(() => {
    if (import.meta.env.VITE_WORKSPACE_MFA !== "enabled") return;
    let active = true,
      latest = 0;
    async function check() {
      const current = ++latest;
      const { data, error } = await db!.rpc("veylo_devices");
      if (active && current === latest)
        set(
          !error && Array.isArray(data) ? data.filter(needsReview).length : 0,
        );
    }
    void check();
    const timer = setInterval(check, 120000);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);
  if (!count) return null;
  return (
    <section className="ownerNotice" aria-label="Sign-in alert">
      <p role="status">
        {count} other active {count === 1 ? "session needs" : "sessions need"}{" "}
        review. Check the start time if you did not sign in elsewhere.
      </p>
      <button onClick={open}>Review sign-ins</button>
    </section>
  );
}
