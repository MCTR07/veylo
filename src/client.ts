import type { SupabaseClient } from "@supabase/supabase-js";
import { expired, forgetIdleAccount } from "./limits";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured =
  /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) &&
  key?.startsWith("sb_publishable_");
export async function hasGoogle() {
  if (!configured) return false;
  const response = await fetch(url + "/auth/v1/settings", {
    headers: { apikey: key },
    cache: "no-store",
  });
  return response.ok && (await response.json()).external?.google === true;
}
const authKey = configured
  ? "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token"
  : "";
export function lockIdleAccount(owner: string) {
  forgetIdleAccount([sessionStorage, localStorage], authKey, owner);
}

const store = () =>
  localStorage.veyloRemember === "yes" ? localStorage : sessionStorage;
const storage = {
  getItem: (k: string) => {
    if (k.endsWith("code-verifier")) return localStorage.getItem(k);
    const raw = store().getItem(k);
    if (raw && k.endsWith("-auth-token")) {
      try {
        const id = JSON.parse(raw)?.user?.id;
        if (
          id &&
          expired(localStorage.getItem("veylo.active." + id), Date.now())
        ) {
          lockIdleAccount(id);
          return null;
        }
      } catch {
        return null;
      }
    }
    return raw;
  },
  setItem: (k: string, v: string) => {
    (k.endsWith("code-verifier") ? localStorage : store()).setItem(k, v);
  },
  removeItem: (k: string) => {
    if (k.endsWith("-auth-token")) {
      try {
        const id = JSON.parse(store().getItem(k) || "{}")?.user?.id;
        if (id) localStorage.removeItem("veylo.active." + id);
      } catch {}
    }
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
  },
};
export let db: SupabaseClient | null = null;
let pending: Promise<SupabaseClient> | undefined;
export const warmClient = () => import("@supabase/supabase-js");
export function loadClient() {
  if (!configured) throw Error("Database unavailable");
  return (pending ??= warmClient()
    .then(({ createClient }) => {
      db = createClient(url, key, {
        auth: {
          storage,
          flowType: "pkce",
          persistSession: true,
          detectSessionInUrl: true,
          autoRefreshToken: true,
        },
      });
      return db;
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}
export const resumeAuth =
  !!configured &&
  (location.pathname === "/reset" ||
    !!location.search ||
    !!location.hash ||
    !!store().getItem(authKey) ||
    sessionStorage.veyloReset === "1");

export async function readBoard(owner: string, space = "") {
  let query = db!
    .from(space ? "veylo_spaces" : "veylo_workspaces")
    .select("board,revision")
    .eq("owner", owner);
  if (space) query = query.eq("id", space);
  const { data, error } = await query.maybeSingle();
  if (space && !data) throw Error("Workspace unavailable");
  if (error) throw error;
  return { board: data?.board, version: data?.revision || 0 };
}
export async function writeBoard(
  owner: string,
  board: unknown,
  revision: number,
  space = "",
) {
  if (space && !revision) throw Error("Workspace unavailable");
  const table = db!.from(space ? "veylo_spaces" : "veylo_workspaces");
  const request = revision
    ? table
        .update({ board, revision: revision + 1 })
        .eq("owner", owner)
        .eq("revision", revision)
    : table.insert({ board });
  if (space) request.eq("id", space);
  const { data, error } = await request.select("owner,revision").single();
  if (error || data.owner !== owner || data.revision !== revision + 1)
    throw error || Error("Write conflict");
}
