type Profile = Record<string, any>;
type Period = { start: number; end: number };
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const asMinutes = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string) {
  if (!formatters.has(zone)) {
    const value = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    if (formatters.size >= 12) formatters.clear();
    formatters.set(zone, value);
  }
  return formatters.get(zone)!;
}
export function validateHours(p: Profile) {
  const start = p.start || "09:00",
    end = p.end || "17:00";
  if (
    typeof start !== "string" ||
    typeof end !== "string" ||
    !time.test(start) ||
    !time.test(end) ||
    start === end
  )
    return "Choose different start and end times in Profile.";
  if (p.planningZone !== undefined) {
    if (typeof p.planningZone !== "string" || p.planningZone.length > 96)
      return "Choose a valid work time zone.";
    if (p.planningZone)
      try {
        formatter(p.planningZone);
      } catch {
        return "Choose a valid work time zone.";
      }
  }
  if (p.balanceWork !== undefined && typeof p.balanceWork !== "boolean")
    return "Check workload preferences.";
  if (p.workPause !== undefined) {
    const offset = (s: string) =>
      (asMinutes(s) - asMinutes(start) + 1440) % 1440;
    const a = p.workPause?.start,
      b = p.workPause?.end;
    if (
      typeof a !== "string" ||
      typeof b !== "string" ||
      !time.test(a) ||
      !time.test(b) ||
      !(offset(a) > 0 && offset(a) < offset(b) && offset(b) < offset(end))
    )
      return "Place the whole break inside your Profile hours.";
  }
  return "";
}
// Derive possible offsets on both sides of a clock change. A missing wall time
// or two possible instants requires an explicit change of hours for that day.
function minuteAt(wall: number, zone: string) {
  const fmt = formatter(zone);
  function asWall(at: number) {
    const parts: Record<string, number> = {};
    for (const part of fmt.formatToParts(at * 60000))
      if (part.type !== "literal") parts[part.type] = +part.value;
    return (
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
      ) / 60000
    );
  }
  const offsets = new Set(
    [wall - 1440, wall, wall + 1440].map((at) => asWall(at) - at),
  );
  const matches = [...offsets]
    .map((o) => wall - o)
    .filter((at) => asWall(at) === wall);
  return matches.length === 1 ? matches[0] : NaN;
}
export function workHours(day: string, p: Profile) {
  const empty = (issue = "") => ({
    windows: [] as Period[],
    capacity: 0,
    issue,
  });
  const issue = validateHours(p);
  if (issue) return empty(issue);
  const dayStart = Date.parse(day + "T00:00:00Z") / 60000;
  if (!Number.isFinite(dayStart)) return empty("Choose a valid date.");
  if (
    !(p.days || [1, 2, 3, 4, 5]).includes(
      new Date(dayStart * 60000).getUTCDay(),
    )
  )
    return empty();
  const zone =
    p.planningZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const from = p.start || "09:00",
    until = p.end || "17:00";
  const bounds = p.workPause
    ? [from, p.workPause.start, p.workPause.end, until]
    : [from, until];
  const points = bounds.map((s) =>
    minuteAt(dayStart + asMinutes(s) + (s < from ? 1440 : 0), zone),
  );
  if (
    points.some((x, i) => !Number.isFinite(x) || (i > 0 && x <= points[i - 1]))
  )
    return empty(
      "A clock change makes the work hours ambiguous or unavailable. Review this date manually.",
    );
  const windows: Period[] = [];
  for (let i = 0; i < points.length; i += 2)
    windows.push({ start: points[i], end: points[i + 1] });
  return {
    windows,
    capacity: windows.reduce((sum, w) => sum + w.end - w.start, 0),
    issue: "",
  };
}
