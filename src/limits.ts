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
  return !!last && now - Number(last) >= idleLimit;
}
