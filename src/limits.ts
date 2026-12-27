// A UX cooldown layered on top of Supabase Auth's service-side limits.
export function attempts(raw: string | null, now: number): number[] {
  try {
    const a = JSON.parse(raw || "[]");
    return Array.isArray(a)
      ? a.filter((t) => typeof t === "number" && t > now - 900000 && t <= now)
      : [];
  } catch {
    return [];
  }
}
export const idleLimit = 7 * 24 * 3600 * 1000;
export function expired(last: string | null, now: number) {
  // A missing timestamp is initialized on first login. A malformed value
  // must not keep a previously saved session active indefinitely.
  if (last === null) return false;
  const n = Number(last);
  return (
    !Number.isSafeInteger(n) ||
    n <= 0 ||
    n > now + 60000 ||
    now - n >= idleLimit
  );
}

type Area = Pick<Storage, "getItem" | "removeItem">;

// A remembered login and this tab can belong to different accounts.
// Never clear the other user's credentials, pending PKCE flow or drafts.
export function forgetIdleAccount(areas: Area[], key: string, owner: string) {
  for (const area of areas) {
    try {
      const raw = area.getItem(key);
      if (raw && JSON.parse(raw)?.user?.id === owner) area.removeItem(key);
    } catch {
      // A storage failure in one area must not stop the other cleanup.
    }
  }
}
