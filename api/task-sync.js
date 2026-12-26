import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { backend, taskSyncEnabled } from "../lib/environment.js";
import { readJSON, taskFeed } from "../lib/taskFeed.js";
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const services = ["Google Tasks", "Microsoft To Do", "Planner"];
const actions = {
  start: [],
  finish: ["state", "code"],
  status: [],
  read: [],
  automatic: [],
  schedule: ["frequency"],
  remove: ["revoke"],
};
function valid(body) {
  if (
    !body ||
    !services.includes(body.service) ||
    (body.space !== null &&
      (typeof body.space !== "string" || !uuid.test(body.space))) ||
    typeof body.action !== "string" ||
    !Object.hasOwn(actions, body.action)
  )
    return false;
  const keys = ["action", "service", "space", ...actions[body.action]];
  if (
    Object.keys(body).length !== keys.length ||
    keys.some((k) => !Object.hasOwn(body, k))
  )
    return false;
  if (body.action === "schedule")
    return [0, 15, 30, 60].includes(body.frequency);
  if (body.action === "remove")
    return (
      typeof body.revoke === "boolean" &&
      (!body.revoke || body.service === "Google Tasks")
    );
  if (body.action === "finish")
    return (
      typeof body.state === "string" &&
      /^[\w-]{43}$/.test(body.state) &&
      typeof body.code === "string" &&
      /^[\x21-\x7e]{1,8192}$/.test(body.code)
    );
  return true;
}
function protector(key, context) {
  const aad = Buffer.from(JSON.stringify(context));
  return {
    seal(value) {
      const nonce = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key, nonce);
      cipher.setAAD(aad);
      const body = Buffer.concat([
        cipher.update(JSON.stringify(value), "utf8"),
        cipher.final(),
      ]);
      return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString(
        "base64url",
      );
    },
    open(value) {
      const raw = Buffer.from(value, "base64url");
      const cipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
      cipher.setAAD(aad);
      cipher.setAuthTag(raw.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([
          cipher.update(raw.subarray(28)),
          cipher.final(),
        ]).toString("utf8"),
      );
    },
  };
}

export default async function sync(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const fail = (code) =>
    res.status(code).json({ error: "Task connection unavailable" });
  const ok = (data) => res.status(200).json(data);
  if (req.method !== "POST") return fail(405);
  const env = process.env,
    h = req.headers,
    origin = env.VEYLO_SYNC_ORIGIN;
  const auth = h.authorization;
  if (
    !taskSyncEnabled(env) ||
    !/^https:\/\/[\w-]+(?:\.[\w-]+)+$/.test(origin || "") ||
    !env.VEYLO_SYNC_DB_SECRET?.startsWith("sb_secret_") ||
    !/^[\w-]{43}$/.test(env.VEYLO_SYNC_KEY || "")
  )
    return fail(503);
  if (
    h.origin !== origin ||
    h.host !== new URL(origin).host ||
    (h["sec-fetch-site"] && h["sec-fetch-site"] !== "same-origin")
  )
    return fail(403);
  if (typeof auth !== "string" || !/^Bearer [^\s,]{1,16384}$/.test(auth))
    return fail(401);
  if (
    !/^application\/json(?:;|$)/i.test(h["content-type"] || "") ||
    Number(h["content-length"]) > 16384 ||
    !valid(req.body)
  )
    return fail(400);
  const { service, space, action } = req.body,
    google = service === "Google Tasks";
  const client_id = google
    ? env.VEYLO_GOOGLE_SYNC_ID
    : env.VEYLO_MICROSOFT_SYNC_ID;
  const client_secret = google
    ? env.VEYLO_GOOGLE_SYNC_SECRET
    : env.VEYLO_MICROSOFT_SYNC_SECRET;
  if (!client_id || !client_secret) return fail(503);
  const { url, key } = backend(env);
  const ms = "https://login.microsoftonline.com/organizations/oauth2/v2.0/";
  const redirect_uri =
    origin +
    (google ? "/google-task-callback.html" : "/microsoft-task-callback.html");
  const scope = google
    ? "https://www.googleapis.com/auth/tasks.readonly"
    : "https://graph.microsoft.com/Tasks.Read offline_access";
  async function rpc(name, body, headers) {
    const response = await fetch(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify(body),
    });
    if (!response.ok) throw Error("Denied");
    return readJSON(response);
  }
  const context = () =>
    rpc(
      "veylo_sync_context",
      { board_id: space },
      { Authorization: auth, apikey: key },
    );
  try {
    const { uid, sid } = await context();
    if (!uuid.test(uid) || !uuid.test(sid)) return fail(403);
    const vault = (
      operation,
      expected = null,
      envelope = null,
      cadence = null,
    ) =>
      rpc(
        "veylo_task_grant",
        {
          person: uid,
          board_id: space,
          service,
          operation,
          expected,
          envelope,
          cadence,
        },
        { apikey: env.VEYLO_SYNC_DB_SECRET },
      );
    const box = protector(Buffer.from(env.VEYLO_SYNC_KEY, "base64url"), [
      url,
      origin,
      client_id,
      uid,
      space,
      service,
    ]);
    const summary = (g) =>
      g?.phase === "active"
        ? {
            connected: true,
            frequency: g.frequency,
            checkedAt: g.checked_at,
            expiresAt: g.expires_at,
          }
        : { connected: false };
    if (action === "start") {
      const verifier = randomBytes(48).toString("base64url"),
        state = randomBytes(32).toString("base64url");
      await vault("begin", null, box.seal({ sid, verifier, state }));
      const endpoint = new URL(
        google
          ? "https://accounts.google.com/o/oauth2/v2/auth"
          : ms + "authorize",
      );
      endpoint.search = new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: "code",
        state,
        scope,
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        code_challenge_method: "S256",
        ...(google
          ? {
              access_type: "offline",
              include_granted_scopes: "false",
              prompt: "select_account consent",
            }
          : { prompt: "select_account" }),
      }).toString();
      return ok({ url: endpoint.href });
    }
    let g = await vault("get");
    if (action === "status") return ok(summary(g));
    if (!g) return action === "remove" ? ok({ connected: false }) : fail(409);
    if (action === "schedule")
      return ok(
        summary(await vault("schedule", g.version, null, req.body.frequency)),
      );
    if (action === "remove") {
      // Remove local authority first. Even a failed provider revocation must not restore a grant.
      await vault("remove", g.version);
      let revoked = false;
      if (req.body.revoke && google && g.phase === "active") {
        try {
          const token = box.open(g.sealed).refresh;
          revoked = (
            await fetch("https://oauth2.googleapis.com/revoke", {
              method: "POST",
              redirect: "error",
              signal: AbortSignal.timeout(7000),
              body: new URLSearchParams({ token }),
            })
          ).ok;
        } catch {}
      }
      return ok({ connected: false, revoked });
    }
    const finish = action === "finish";
    const stored = box.open(g.sealed);
    if (finish) {
      if (
        g.phase !== "pending" ||
        stored.sid !== sid ||
        stored.state !== req.body.state ||
        !stored.verifier
      )
        return fail(403);
    } else {
      if (g.phase !== "active" || !stored.refresh) return fail(409);
      g = await vault(action, g.version);
    }
    const data = finish
      ? {
          grant_type: "authorization_code",
          code: req.body.code,
          code_verifier: stored.verifier,
          redirect_uri,
        }
      : {
          grant_type: "refresh_token",
          refresh_token: stored.refresh,
          ...(google ? {} : { scope }),
        };
    const response = await fetch(
      google ? "https://oauth2.googleapis.com/token" : ms + "token",
      {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ client_id, client_secret, ...data }),
      },
    );
    const token = await readJSON(response);
    if (!response.ok) {
      if (token.error === "invalid_grant") await vault("remove", g.version);
      return fail(409);
    }
    const granted = String(token.scope || "")
      .split(/\s+/)
      .filter(Boolean)
      .map((s) => s.replace(/^https:\/\/graph\.microsoft\.com\//, ""));
    const allowed = google ? [scope] : ["Tasks.Read", "offline_access"];
    const refresh = token.refresh_token || stored.refresh;
    if (
      !granted.includes(allowed[0]) ||
      granted.some((s) => !allowed.includes(s)) ||
      typeof refresh !== "string" ||
      !refresh ||
      refresh.length > 13000 ||
      typeof token.access_token !== "string" ||
      !/^\S+$/.test(token.access_token)
    )
      return fail(403);
    const current = await context();
    if (current.uid !== uid || current.sid !== sid) return fail(403);
    g = await vault(
      finish ? "activate" : "rotate",
      g.version,
      box.seal({ refresh }),
    );
    if (finish) return ok(summary(g));
    const tasks = await taskFeed(service, token.access_token);
    const still = await context();
    if (
      still.uid !== uid ||
      still.sid !== sid ||
      (await vault("get"))?.version !== g.version
    )
      return fail(409);
    return ok({ ...summary(g), tasks });
  } catch {
    return fail(409);
  }
}
