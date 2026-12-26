import { useState, useEffect, useRef } from "react";
import type { OAuthGrant, PasskeyListItem } from "@supabase/supabase-js";
import { db } from "./client";
const keysOn = import.meta.env.VITE_PASSKEYS === "enabled";
const grantsOn = import.meta.env.VITE_APP_GRANTS === "enabled";
const label = (item: PasskeyListItem) =>
  item.friendly_name ||
  "Passkey added " + new Date(item.created_at).toLocaleString();
const valid = (id: string) =>
  typeof id === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
export function SignInMethods() {
  const [keys, setKeys] = useState<PasskeyListItem[] | null>();
  const [apps, setApps] = useState<OAuthGrant[] | null>();
  const [busy, wait] = useState(false),
    [msg, notify] = useState("");
  const abort = useRef<AbortController | null>(null);
  const inUse = useRef(false);
  const supported = window.isSecureContext && !!window.PublicKeyCredential;
  async function refresh(signal: AbortSignal) {
    await Promise.all([
      keysOn &&
        (async () => {
          try {
            const { data, error } = await db!.auth.passkey.list();
            if (
              error ||
              !Array.isArray(data) ||
              data.some(
                (k) =>
                  !valid(k?.id) ||
                  (k.friendly_name != null &&
                    typeof k.friendly_name !== "string"),
              )
            )
              throw Error();
            if (!signal.aborted) setKeys(data);
          } catch {
            if (!signal.aborted) setKeys(null);
          }
        })(),
      grantsOn &&
        (async () => {
          try {
            const { data, error } = await db!.auth.oauth.listGrants();
            if (
              error ||
              !Array.isArray(data) ||
              data.some(
                (x) =>
                  !valid(x?.client?.id) ||
                  typeof x?.client?.name !== "string" ||
                  !Array.isArray(x?.scopes) ||
                  x.scopes.some((s: unknown) => typeof s !== "string"),
              )
            )
              throw Error();
            if (!signal.aborted) setApps(data);
          } catch {
            if (!signal.aborted) setApps(null);
          }
        })(),
    ]);
  }
  useEffect(() => {
    const controller = new AbortController();
    abort.current = controller;
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);
  async function run(
    fn: (s: AbortSignal) => Promise<{ error: unknown }>,
    message: string,
  ) {
    const signal = abort.current?.signal;
    if (!signal || signal.aborted || inUse.current) return;
    inUse.current = true;
    wait(true);
    notify("");
    try {
      const { error } = await fn(signal);
      if (error) throw Error();
      if (!signal.aborted) notify(message);
    } catch {
      if (!signal.aborted)
        notify(
          "Request cancelled or unavailable. Check your sign-in and try again.",
        );
    } finally {
      if (!signal.aborted) await refresh(signal);
      if (!signal.aborted) wait(false);
      inUse.current = false;
    }
  }
  return (
    <section>
      {keysOn && (
        <>
          <h2>Passkeys</h2>
          <p>
            Use a device PIN, fingerprint, face scan or security key where
            supported. Device verification stays on your authenticator. Any
            required authenticator code still applies.
          </p>
          {keys === undefined ? (
            <p>Checking passkeys…</p>
          ) : keys === null ? (
            <p>Passkeys are unavailable on this account.</p>
          ) : (
            <>
              {!keys.length && <p>No passkeys registered.</p>}
              {keys.map((item) => (
                <details key={item.id}>
                  <summary>
                    <bdi>{label(item)}</bdi>
                  </summary>
                  <p>
                    Last used ·{" "}
                    {item.last_used_at
                      ? new Date(item.last_used_at).toLocaleString()
                      : "Never"}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const friendlyName = String(
                        new FormData(e.currentTarget).get("friendly") || "",
                      ).trim();
                      if (!friendlyName || friendlyName.length > 120)
                        return notify("Give your passkey a name.");
                      void run(
                        () =>
                          db!.auth.passkey.update({
                            passkeyId: item.id,
                            friendlyName,
                          }),
                        "Passkey renamed.",
                      );
                    }}
                  >
                    <label>
                      Passkey name
                      <input
                        name="friendly"
                        maxLength={120}
                        required
                        disabled={busy}
                        defaultValue={item.friendly_name}
                      />
                    </label>
                    <button disabled={busy}>Rename passkey</button>
                  </form>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        !confirm(
                          "Remove this passkey from VEYLO? Confirm you have another working sign-in method. Your device may retain a local copy.",
                        )
                      )
                        return;
                      void run(
                        () => db!.auth.passkey.delete({ passkeyId: item.id }),
                        "Passkey removed from this account.",
                      );
                    }}
                  >
                    Remove passkey
                  </button>
                </details>
              ))}
              {supported ? (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      !confirm(
                        "Add a passkey to this account? Only use an authenticator you control.",
                      )
                    )
                      return;
                    void run(
                      (signal) =>
                        db!.auth.registerPasskey({
                          options: {
                            signal: AbortSignal.any([
                              signal,
                              AbortSignal.timeout(90000),
                            ]),
                          },
                        }),
                      "Passkey added.",
                    );
                  }}
                >
                  Add passkey
                </button>
              ) : (
                <p>Register a passkey in a compatible secure browser.</p>
              )}
            </>
          )}
        </>
      )}
      {grantsOn && (
        <>
          <h2>Connected applications</h2>
          <p>
            Apps authorized through your VEYLO account appear here. Manage
            Google and Microsoft imports separately in Integrations.
          </p>
          {apps === undefined ? (
            <p>Checking access…</p>
          ) : apps === null ? (
            <p>Application grants are unavailable on this account.</p>
          ) : !apps.length ? (
            <p>No applications authorized.</p>
          ) : (
            apps.map((g) => (
              <div key={g.client.id}>
                <p>
                  <strong>
                    <bdi>{g.client.name}</bdi>
                  </strong>{" "}
                  · {new Date(g.granted_at).toLocaleDateString()}
                </p>
                <p>Permissions · {g.scopes.join(", ") || "None reported"}</p>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      !confirm(
                        "Revoke access for " +
                          g.client.name +
                          "? Previously issued tokens can remain valid until expiry.",
                      )
                    )
                      return;
                    void run(
                      () =>
                        db!.auth.oauth.revokeGrant({ clientId: g.client.id }),
                      "Application access revoked. Existing tokens may take time to expire.",
                    );
                  }}
                >
                  Revoke access for {g.client.name}
                </button>
              </div>
            ))
          )}
        </>
      )}
      <p role="status">{busy ? "Checking your request…" : msg}</p>
      <button
        disabled={busy}
        onClick={() => void run(async () => ({ error: null }), "")}
      >
        Refresh sign-in methods
      </button>
    </section>
  );
}
