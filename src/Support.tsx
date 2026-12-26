import { useState, useEffect, useRef } from "react";
import { db } from "./client";

export const permissionLabels = {
  users: "Check verified account status by exact email",
  support: "Respond to submitted support requests",
  tickets: "Respond to submitted issue reports",
  features: "Manage category suggestions",
  audit: "Read own administrative activity",
};
type RequestRow = {
  id: string;
  kind: "support" | "tickets";
  status: string;
  body: string;
  reply?: string;
  revision: number;
  updated_at: string;
  mine: boolean;
};
type Args = {
  capabilities: string[];
  reload: () => Promise<unknown>;
  suggestions: boolean;
};
type ResultRow = { action: string; at: string };

export default function Support({ capabilities, reload, suggestions }: Args) {
  const [requests, list] = useState<RequestRow[]>([]);
  const [offset, page] = useState(0);
  const [category, choose] = useState("support"),
    [message, type] = useState("");
  const [status, say] = useState(""),
    [busy, wait] = useState(false),
    [address, enter] = useState("");
  const [entries, log] = useState<ResultRow[]>();
  const sequence = useRef(0);
  async function load(at: number) {
    const seq = ++sequence.current;
    const { error, data } = await db!.rpc("veylo_requests", {
      page_offset: at,
    });
    if (seq !== sequence.current) return;
    if (error || !Array.isArray(data)) {
      list([]);
      say("Requests unavailable. Check your connection and permissions.");
      return;
    }
    page(at);
    list(data);
  }
  useEffect(() => {
    void load(0);
    return () => {
      sequence.current++;
    };
  }, []);
  async function run(
    action: string,
    args: Record<string, unknown>,
    after?: (data: any) => string,
  ) {
    if (busy) return;
    say("");
    wait(true);
    try {
      const { data, error } = await db!.rpc(action, args);
      if (error) throw error;
      say(after ? after(data) : "Change saved.");
      if (action === "veylo_set_suggestions") await reload();
      if (
        action !== "veylo_restricted_log" &&
        action !== "veylo_review_account"
      )
        await load(0);
    } catch {
      say(
        "Action unavailable. Refresh the list and check permissions, limits or recent changes.",
      );
      if (action === "veylo_resolve_request") await load(offset);
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h2>Support requests</h2>
      <p>
        Only the text you submit is shared with the owner and authorized support
        staff. Keep private task details, passwords and keys out of your
        message. You can have ten open requests.
      </p>
      <details>
        <summary>New request</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (
              !message.trim() ||
              !confirm(
                "Share the entered message with authorized support staff?",
              )
            )
              return;
            void run(
              "veylo_submit_request",
              { category, message: message.trim() },
              () => {
                type("");
                return "Request submitted.";
              },
            );
          }}
        >
          <label>
            Request category
            <select value={category} onChange={(e) => choose(e.target.value)}>
              <option value="support">Account and app support</option>
              <option value="tickets">Report an issue</option>
            </select>
          </label>
          <label>
            Message for support
            <textarea
              required
              maxLength={1500}
              value={message}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button disabled={busy || !message.trim()}>Review and submit</button>
        </form>
      </details>
      <div className="actions">
        <button
          disabled={busy}
          onClick={() => {
            say("");
            void load(offset);
          }}
        >
          Refresh requests
        </button>
        <button
          disabled={busy || !offset}
          onClick={() => void load(offset - 25)}
        >
          Previous requests
        </button>
        <button
          disabled={busy || requests.length < 25}
          onClick={() => void load(offset + 25)}
        >
          Next requests
        </button>
      </div>
      {!requests.length && <p>No requests on this page.</p>}
      {requests.map((r) => (
        <details key={r.id + "-" + r.revision}>
          <summary>
            {r.mine ? "My request" : "Shared request"} ·{" "}
            {r.kind === "support" ? "Support" : "Issue"} · {r.status} ·{" "}
            {new Date(r.updated_at).toLocaleString()}
          </summary>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>
          {r.reply && (
            <p style={{ whiteSpace: "pre-wrap" }}>Latest reply · {r.reply}</p>
          )}
          {r.mine ? (
            <button
              disabled={busy}
              onClick={() => {
                if (confirm("Permanently remove this request and its reply?"))
                  void run("veylo_withdraw_request", { request_id: r.id });
              }}
            >
              Withdraw and delete
            </button>
          ) : (
            capabilities.includes(r.kind) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = new FormData(e.currentTarget);
                  const response = String(fields.get("response")).trim();
                  if (
                    response &&
                    confirm(
                      "Send this response to the requester? The latest reply replaces the previous one.",
                    )
                  )
                    void run("veylo_resolve_request", {
                      request_id: r.id,
                      new_status: fields.get("next"),
                      response,
                      expected: r.revision,
                    });
                }}
              >
                <label>
                  Response
                  <textarea name="response" required maxLength={1500} />
                </label>
                <label>
                  New status
                  <select name="next">
                    <option value="in progress">In progress</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <button disabled={busy}>Review reply</button>
              </form>
            )
          )}
        </details>
      ))}
      {capabilities.includes("users") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              "veylo_review_account",
              { address: address.trim() },
              (data) =>
                data
                  ? data.suspended
                    ? "Verified and suspended."
                    : "Verified and active."
                  : "No eligible account found.",
            );
          }}
        >
          <label>
            Account status by exact email
            <input
              type="email"
              required
              maxLength={254}
              autoComplete="off"
              value={address}
              onChange={(e) => {
                enter(e.target.value);
                say("");
              }}
            />
          </label>
          <button disabled={busy}>Check account status</button>
        </form>
      )}
      {capabilities.includes("features") && (
        <button
          disabled={busy}
          onClick={() => {
            if (confirm("Change category suggestions for all accounts?"))
              void run("veylo_set_suggestions", { enabled: !suggestions });
          }}
        >
          {suggestions ? "Disable" : "Enable"} category suggestions
        </button>
      )}
      {capabilities.includes("audit") && (
        <>
          <button
            disabled={busy}
            onClick={() =>
              void run("veylo_restricted_log", {}, (data) => {
                log(data);
                return data.length
                  ? "Recent administrative activity."
                  : "No administrative actions recorded.";
              })
            }
          >
            My administrative activity
          </button>
          {entries?.map((x, i) => (
            <p key={i}>
              {x.action} · {new Date(x.at).toLocaleString()}
            </p>
          ))}
        </>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
