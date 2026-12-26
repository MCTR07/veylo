import { useState, useEffect } from "react";
import { db } from "./client";
const provider = import.meta.env.VITE_AI_PROVIDER;
const caps = {
  daily: 100,
  monthly: 2000,
  platform_daily: 100000,
  platform_monthly: 3000000,
};
type Usage = { daily: number; monthly: number; enabled: boolean };
type Limits = Usage & {
  platform_daily: number;
  platform_monthly: number;
  used_today: number;
  used_month: number;
};
const fields = Object.keys(caps) as (keyof typeof caps)[];
const ok = (v: number) => Number.isSafeInteger(v) && v >= 0;
const valid = (l: Limits) =>
  fields.every((k) => ok(l[k]) && l[k] <= caps[k]) &&
  ok(l.used_today) &&
  ok(l.used_month) &&
  typeof l.enabled === "boolean";
const labels = {
  daily: "Daily requests per account",
  monthly: "Monthly requests per account",
  platform_daily: "Daily requests across all accounts",
  platform_monthly: "Monthly requests across all accounts",
};
export default function Assistant({ owner }: { owner: boolean }) {
  const [prompt, text] = useState(""),
    [mode, choose] = useState("breakdown"),
    [result, respond] = useState(""),
    [busy, wait] = useState(false),
    [consent, agree] = useState(false);
  const [limits, set] = useState<Limits>(),
    [usage, meter] = useState<Usage>(),
    [failed, fail] = useState(false);
  async function refreshUsage() {
    try {
      fail(false);
      const { data, error } = await db!.rpc("veylo_usage");
      if (
        error ||
        !ok(data?.monthly) ||
        !ok(data?.daily) ||
        typeof data?.enabled !== "boolean"
      )
        throw Error();
      meter(data);
    } catch {
      meter(undefined);
      fail(true);
    }
  }
  useEffect(() => {
    if (provider) void refreshUsage();
  }, []);
  useEffect(() => {
    if (!owner) set(undefined);
  }, [owner]);
  if (!provider)
    return <p>Local planning tools · AI provider not configured.</p>;
  async function ask() {
    if (busy || !consent || !usage?.enabled || !prompt.trim()) return;
    wait(true);
    respond("");
    agree(false);
    try {
      const { data, error } = await db!.auth.getSession();
      if (error || !data.session) throw Error();
      const response = await fetch("/api/assist", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + data.session.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, mode, consent: provider }),
        cache: "no-store",
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(30000),
      });
      if (response.status === 429) {
        respond(
          "Request limit reached or access disabled. Local planning is still available.",
        );
        return;
      }
      if (!response.ok) throw Error();
      const r = await response.json();
      if (typeof r?.answer !== "string") throw Error();
      respond(r.answer);
    } catch {
      respond(
        "Assistant unavailable. Check configuration, sign-in and usage limits.",
      );
    } finally {
      wait(false);
      set(undefined);
      void refreshUsage();
    }
  }
  async function settings(save = false) {
    if (!owner || busy || (save && (!limits || !valid(limits)))) return;
    wait(true);
    try {
      const { data, error } = await db!.rpc(
        "veylo_ai_settings",
        save && limits
          ? {
              active: limits.enabled,
              daily_limit: limits.daily,
              monthly_limit: limits.monthly,
              shared_daily: limits.platform_daily,
              shared_monthly: limits.platform_monthly,
            }
          : {},
      );
      if (error || !data || !valid(data)) throw Error();
      void refreshUsage();
      set(data);
      respond(save ? "Limits saved." : "Limits loaded.");
    } catch {
      set(undefined);
      respond(
        "Could not access limits. Check migration and owner verification.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Ask {provider}</h2>
      <p>
        Only the text below is shared. Responses are suggestions. No tasks will
        be changed.
      </p>
      {usage ? (
        <p>
          UTC usage · {usage.daily} requests today · {usage.monthly} this month
          · {usage.enabled ? "Enabled" : "Disabled by owner"}
        </p>
      ) : failed ? (
        <p>
          Usage unavailable. <button onClick={refreshUsage}>Retry usage</button>
        </p>
      ) : (
        <p>Checking availability…</p>
      )}
      <label>
        Request
        <select
          value={mode}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value);
            agree(false);
            respond("");
          }}
        >
          {[
            "breakdown",
            "briefing",
            "priorities",
            "meeting summary",
            "weekly plan",
            "monthly plan",
            "evening review",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Text to send
        <textarea
          rows={4}
          value={prompt}
          maxLength={2500}
          disabled={busy}
          onChange={(e) => {
            text(e.target.value);
            agree(false);
            respond("");
          }}
        />
      </label>
      <label className="choice">
        <input
          type="checkbox"
          checked={consent}
          disabled={busy || !usage?.enabled}
          onChange={(e) => agree(e.target.checked)}
        />
        Allow this request to {provider}
      </label>
      <button
        disabled={!consent || !usage?.enabled || busy || !prompt.trim()}
        onClick={ask}
      >
        {busy ? "Waiting…" : "Send request"}
      </button>
      <p role="status" style={{ whiteSpace: "pre-wrap" }}>
        {result}
      </p>
      {owner && (
        <details>
          <summary>Owner usage settings</summary>
          <button disabled={busy} onClick={() => settings()}>
            Load limits
          </button>
          {limits && (
            <>
              <p>
                All accounts · {limits.used_today} requests today ·{" "}
                {limits.used_month} this month (UTC). Each accepted request
                counts even if the provider fails. Use zero to block requests.
              </p>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={limits.enabled}
                  disabled={busy}
                  onChange={(e) =>
                    set({ ...limits, enabled: e.target.checked })
                  }
                />
                Enable AI requests
              </label>
              {fields.map((k) => (
                <label key={k}>
                  {labels[k]}
                  <input
                    type="number"
                    disabled={busy}
                    required
                    min={0}
                    max={caps[k]}
                    step={1}
                    value={Number.isFinite(limits[k]) ? limits[k] : ""}
                    onChange={(e) =>
                      set({ ...limits, [k]: e.target.valueAsNumber })
                    }
                  />
                </label>
              ))}
              <button
                disabled={busy || !valid(limits)}
                onClick={() => {
                  if (confirm("Apply these limits to all accounts?"))
                    void settings(true);
                }}
              >
                Save limits
              </button>
            </>
          )}
        </details>
      )}
    </section>
  );
}
