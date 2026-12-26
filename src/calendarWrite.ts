// Every write is a new consent decision. The caller reserves the task once
// in the account's private journal before calling the provider.
export type Calendar = "Google Calendar" | "Outlook Calendar";
export type Outcome = "created" | "rejected" | "unknown";
export type Preview = {
  id: number;
  title: string;
  date: string;
  time: string;
  minutes: number;
  start: string;
  end: string;
};
export const calendarScope = (s: Calendar) =>
  s === "Google Calendar" ? "calendar.events.owned" : "Calendars.ReadWrite";

export function eventPreview(r: Record<string, any>): Preview | null {
  const { id, title, date, time } = r;
  const minutes =
    r.minutes == null || r.minutes === "" ? 30 : Number(r.minutes);
  if (
    !Number.isSafeInteger(id) ||
    id < 1 ||
    r.archived ||
    r.status === 3 ||
    r.type !== "Task" ||
    r.meeting ||
    r.sourceKey ||
    r.series ||
    r.repeat ||
    r.example ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 240 ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(title) ||
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    typeof date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 1440
  )
    return null;
  const start = new Date(date + "T" + time);
  if (!Number.isFinite(start.valueOf())) return null;
  // Reject both sides of a clock ambiguity, as well as invalid local dates.
  const same = (d: Date) =>
    d.getFullYear() === +date.slice(0, 4) &&
    d.getMonth() + 1 === +date.slice(5, 7) &&
    d.getDate() === +date.slice(8) &&
    d.toTimeString().slice(0, 5) === time;
  if (!same(start)) return null;
  for (const direction of [-1, 1]) {
    const offset =
      new Date(start.valueOf() + direction * 86400000).getTimezoneOffset() -
      start.getTimezoneOffset();
    if (offset && same(new Date(start.valueOf() + offset * 60000))) return null;
  }
  return {
    id,
    title,
    date,
    time,
    minutes,
    start: start.toISOString(),
    end: new Date(start.valueOf() + minutes * 60000).toISOString(),
  };
}

export async function publishEvent(
  service: Calendar,
  p: Preview,
  reservation: string,
  token: string,
  signal: AbortSignal,
  send = fetch,
): Promise<Outcome> {
  signal.throwIfAborted();
  if (
    !["Google Calendar", "Outlook Calendar"].includes(service) ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(reservation) ||
    !token?.trim()
  )
    throw Error("Check event authorization.");
  const google = service === "Google Calendar";
  const url = google
    ? "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=none"
    : "https://graph.microsoft.com/v1.0/me/events";
  const id = reservation.replaceAll("-", "");
  const clock = (dateTime: string) =>
    google
      ? { dateTime }
      : { dateTime: dateTime.slice(0, -1), timeZone: "UTC" };
  const body = {
    ...(google
      ? { summary: p.title, id }
      : { subject: p.title, transactionId: reservation }),
    start: clock(p.start),
    end: clock(p.end),
  };
  try {
    const r = await send(url, {
      method: "POST",
      body: JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    });
    if ([400, 401, 403, 429].includes(r.status)) return "rejected";
    if (r.status !== 201 && !(google && r.status === 200)) return "unknown";
    const data = await r.json();
    if (
      !data?.id ||
      typeof data.id !== "string" ||
      (google ? data.id !== id : data.transactionId !== reservation)
    )
      return "unknown";
    return "created";
  } catch {
    // A lost response can still mean the provider created the event.
    return "unknown";
  }
}
