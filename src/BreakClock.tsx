import { useEffect, useState } from "react";
import { breakSeconds, recoverBreakClock, settleBreakClock, toggleBreakClock } from "./breakClock";

export default function BreakClock({ storageKey }: { storageKey: string }) {
  const [state, set] = useState(() => {
    try { return recoverBreakClock(sessionStorage.getItem(storageKey), Date.now()); }
    catch { return recoverBreakClock(null, Date.now()); }
  });
  const [clock, time] = useState(Date.now);
  const [recoverable, stored] = useState(true);
  const { limit, started } = state;

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(state));
      stored(true);
    } catch { stored(false); }
  }, [storageKey, state]);

  useEffect(() => {
    if (!started) return;
    const refresh = () => {
      const now = Date.now();
      time(now);
      set(s => settleBreakClock(s, now));
    };
    const id = setInterval(refresh, 250);
    refresh();
    return () => clearInterval(id);
  }, [started]);

  const seconds = breakSeconds(state, clock);
  function reset(next: number) {
    time(Date.now());
    set({ limit: next, elapsed: 0, started: 0 });
  }

  return <details>
    <summary>Break timer &amp; stopwatch</summary>
    <p>{recoverable
      ? "Separate from focus statistics. Recover this clock in the same tab after switching views or refreshing."
      : "Separate from focus statistics. Clock storage is unavailable, so keep this view open."}</p>
    <div className="strip">{[0,300,900].map(n =>
      <button key={n} aria-pressed={n===limit} onClick={()=>reset(n)}>{n?n/60+" min break":"Stopwatch"}</button>
    )}</div>
    <p role="timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</p>
    <div className="strip">
      <button disabled={!!limit&&!seconds} onClick={()=>{
        const now=Date.now();
        time(now);
        set(s=>toggleBreakClock(s,now));
      }}>{started?"Pause clock":"Start clock"}</button>
      <button onClick={()=>reset(limit)}>Reset clock</button>
    </div>
  </details>;
}
