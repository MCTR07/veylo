import { CalendarAccess } from "./CalendarAccess";
import { SignInMethods } from "./SignInMethods";
import { ArchiveReview } from "./ArchiveReview";
import Support, { permissionLabels } from "./Support";
import AccountAccess from "./AccountAccess";
import { useState, useEffect } from "react";
import { db } from "./client";
import { Mfa } from "./OwnerCenter";
import "./studio.css";
type Delegate = {
  id: string;
  email: string;
  analytics: boolean;
  notices: boolean;
  capabilities?: string[];
};
type SecurityState = {
  strong: boolean;
  support?: boolean;
  capabilities?: string[];
  admins?: Delegate[];
  accounts?: number;
  notices?: boolean;
  sessions: number;
  last: string;
};
export default function Security({ control, reload, b, update, ready }: any) {
  const [state, set] = useState<SecurityState>(),
    [loading, wait] = useState(true),
    [msg, say] = useState("");
  const [target, pick] = useState<Delegate>(),
    [email, type] = useState(""),
    [note, write] = useState("");
  async function refresh() {
    const { data, error } = await db!.rpc("veylo_security");
    wait(false);
    if (error) {
      set(undefined);
      return null;
    }
    set(data);
    return data;
  }
  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, []);
  async function lookup() {
    pick(undefined);
    say("");
    const { data, error } = await db!.rpc("veylo_owner_users", {
      term: email.trim(),
      page_offset: 0,
    });
    const match =
      !error &&
      data?.find(
        (x: any) =>
          !x.owner &&
          x.confirmed &&
          !x.suspended &&
          x.email?.toLowerCase() === email.trim().toLowerCase(),
      );
    if (!match) return say("No eligible verified account found.");
    pick(
      state?.admins?.find((d) => d.id === match.id) || {
        id: match.id,
        email: match.email,
        analytics: false,
        notices: false,
      },
    );
  }
  async function grant(d: Delegate) {
    const remove = !d.analytics && !d.notices && !d.capabilities?.length;
    if (
      !confirm(
        (remove
          ? "Revoke all delegated permissions for "
          : "Save the selected permissions for ") +
          d.email +
          "?",
      )
    )
      return;
    const { error } = await db!.rpc("veylo_delegate", {
      target: d.id,
      verified_email: d.email,
      analytics: d.analytics,
      notices: d.notices,
      ...(state?.support ? { capabilities: d.capabilities || [] } : {}),
    });
    say(
      error
        ? "Could not change access. Verify your MFA session and available seats."
        : "Permissions updated.",
    );
    pick(undefined);
    type("");
    await refresh();
  }
  return (
    <article className="studio ownerCenter">
      <h1>Security Center</h1>
      <section>
        <h2>Your account</h2>
        {state && (
          <p>
            Last sign-in ·{" "}
            {state.last ? new Date(state.last).toLocaleString() : "Unavailable"}
          </p>
        )}
        <button
          onClick={async () => {
            if (confirm("Sign out on your other devices?")) {
              const { error } = await db!.auth.signOut({ scope: "others" });
              say(
                error
                  ? "Could not sign out other sessions."
                  : "Requested sign-out. Existing tokens may remain valid until expiry.",
              );
              void refresh();
            }
          }}
        >
          Sign out other sessions
        </button>
        <p>Profile contains your data export and account deletion settings.</p>
      </section>
      <AccountAccess />
      {state &&
        (import.meta.env.VITE_PASSKEYS === "enabled" ||
          import.meta.env.VITE_APP_GRANTS === "enabled") && <SignInMethods />}
      {import.meta.env.VITE_CALENDAR_WRITE === "enabled" &&
        state?.strong &&
        control.elevated && <CalendarAccess />}
      <ArchiveReview {...{ b, update, ready }} />
      {!state ? (
        <p role="status">
          {loading
            ? "Checking security settings…"
            : "The expanded security service is not enabled on this database. Existing owner verification remains in Owner Control Center."}
        </p>
      ) : !state.strong && import.meta.env.VITE_WORKSPACE_MFA !== "enabled" ? (
        <p>Workspace MFA rollout pending.</p>
      ) : !state.strong ? (
        <Mfa
          personal
          reload={async () => {
            const result = await refresh();
            return result?.strong ? { ...control, elevated: true } : null;
          }}
        />
      ) : (
        <p>Authenticator verified for this session.</p>
      )}
      {state?.admins && control.elevated && (
        <section>
          <h2>Admin management · {state.admins.length}/3</h2>
          <p>
            Only verified accounts qualify. Access requires MFA. Leaving all
            permissions unchecked revokes an existing grant.
          </p>
          {state.admins.map((a) => (
            <button key={a.id} onClick={() => pick(a)}>
              {a.email} · Edit access
            </button>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookup();
            }}
          >
            <label>
              Verified account email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  type(e.target.value);
                  pick(undefined);
                }}
              />
            </label>
            <button type="submit">Review account</button>
          </form>
          {target && (
            <section>
              <strong>{target.email}</strong>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={target.analytics}
                  onChange={(e) =>
                    pick({ ...target, analytics: e.target.checked })
                  }
                />
                View account count
              </label>
              <label className="choice">
                <input
                  type="checkbox"
                  checked={target.notices}
                  onChange={(e) =>
                    pick({ ...target, notices: e.target.checked })
                  }
                />
                Publish announcements
              </label>
              {state.support &&
                Object.entries(permissionLabels).map(([key, label]) => (
                  <label key={key} className="choice">
                    <input
                      type="checkbox"
                      checked={target.capabilities?.includes(key) || false}
                      onChange={(e) => {
                        const scopes = target.capabilities || [];
                        pick({
                          ...target,
                          capabilities: e.target.checked
                            ? [...scopes, key]
                            : scopes.filter((k) => k !== key),
                        });
                      }}
                    />
                    {label}
                  </label>
                ))}
              <button onClick={() => grant(target)}>Confirm permissions</button>
            </section>
          )}
        </section>
      )}
      {state?.accounts != null && <p>Registered accounts · {state.accounts}</p>}
      {state?.notices && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!confirm("Publish this notice to all users?")) return;
            const { error } = await db!.rpc("veylo_delegate_publish", {
              message: note.trim(),
            });
            say(error ? "Publishing failed." : "Published.");
            if (!error) write("");
          }}
        >
          <label>
            Announcement
            <textarea
              maxLength={1000}
              required
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button type="submit">Publish notice</button>
        </form>
      )}
      {state?.support && (
        <Support
          key={
            String(control.elevated) + ":" + JSON.stringify(state.capabilities)
          }
          capabilities={
            state.strong
              ? control.elevated
                ? ["support", "tickets"]
                : state.capabilities || []
              : []
          }
          reload={async () => {
            await reload();
            return refresh();
          }}
          suggestions={control.flags.category_suggestions}
        />
      )}
      <p role="status">{msg}</p>
    </article>
  );
}
