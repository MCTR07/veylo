import { useEffect, useState } from "react";
import type { PublicClientApplication, AccountInfo } from "@azure/msal-browser";
import { joinedTeams, type Team } from "./teamGraph";
const scopes = ["https://graph.microsoft.com/Team.ReadBasic.All"];
export const callback = location.origin + "/teams-callback.html";
export const publicId = import.meta.env.VITE_TEAMS_CLIENT_ID || "";
export default function Teams({
  id,
  settings,
}: {
  id: string;
  settings: () => void;
}) {
  const [client, ready] = useState<PublicClientApplication>();
  const [account, setAccount] = useState<AccountInfo>();
  const [teams, setTeams] = useState<Team[]>([]);
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [abort] = useState(() => new AbortController());
  useEffect(() => {
    if (!id) return;
    let app: PublicClientApplication | undefined;
    import("@azure/msal-browser")
      .then(async ({ PublicClientApplication }) => {
        if (abort.signal.aborted) return;
        app = new PublicClientApplication({
          auth: {
            clientId: id,
            authority: "https://login.microsoftonline.com/organizations",
            redirectUri: callback,
          },
          cache: { cacheLocation: "memoryStorage" },
        });
        await app.initialize();
        if (!abort.signal.aborted) ready(app);
      })
      .catch(() =>
        report(
          "Microsoft sign-in could not load. Check your app registration.",
        ),
      );
    return () => {
      abort.abort();
      void app?.clearCache().catch(() => {});
    };
  }, [id, abort]);
  async function connect() {
    if (!client || busy) return;
    wait(true);
    report("");
    try {
      const result = await (account
        ? client.acquireTokenSilent({ account, scopes })
        : client.loginPopup({ scopes, prompt: "select_account" }));
      if (abort.signal.aborted) return;
      const rows = await joinedTeams(result.accessToken, abort.signal);
      setTeams(rows);
      setAccount(result.account);
    } catch {
      setAccount(undefined);
      setTeams([]);
      report(
        "Could not connect. Use a work or school account and check popup permissions, the callback URL and organization consent.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <article className="personal settings41">
      <small>CONNECTIONS　 /　 MICROSOFT 365</small>
      <h1>Microsoft Teams</h1>
      <p>
        See the teams you belong to with a work or school account. Veylo only
        requests basic team details. Your messages and task lists stay separate.
      </p>
      {!id ? (
        <>
          <p role="status">
            Not connected. Add a Microsoft application ID in Profile to enable
            sign-in.
          </p>
          <button className="solid" onClick={settings}>
            Set up in Profile
          </button>
        </>
      ) : (
        <>
          {account && (
            <>
              <p>Connected as {account.username}</p>
              <h2>My teams</h2>
              {teams.length ? (
                <ul>
                  {teams.map((t) => (
                    <li key={t.id}>{t.displayName}</li>
                  ))}
                </ul>
              ) : (
                <p>No joined teams found.</p>
              )}
            </>
          )}
          <button
            className="solid"
            disabled={!client || busy}
            onClick={connect}
          >
            {busy
              ? "Connecting…"
              : account
                ? "Refresh teams"
                : "Connect Microsoft Teams"}
          </button>
          {account && (
            <button
              disabled={busy}
              onClick={async () => {
                await client?.clearCache();
                setAccount(undefined);
                setTeams([]);
              }}
            >
              Disconnect from Veylo
            </button>
          )}
          <p>
            Access stays in memory until you leave this page. Disconnecting does
            not revoke Microsoft consent.
          </p>
        </>
      )}
      {message && <p role="alert">{message}</p>}
      <a href="https://teams.microsoft.com/" target="_blank" rel="noreferrer">
        Open Teams
      </a>
      <p>
        To prepare a message, select dates in Daily planner → Tools → Teams.
        Review the draft before sending.
      </p>
    </article>
  );
}
