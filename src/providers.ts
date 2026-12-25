import { localDay, type Draft } from "./exchange.ts";
export const services = {
  "Outlook Calendar": ["Calendars.Read", "calendarView"],
  "Microsoft To Do": ["Tasks.Read", "todo/lists"],
  Planner: ["Tasks.Read", "planner/tasks"],
  "Outlook Mail": ["Mail.ReadBasic", "messages"],
  OneDrive: ["Files.Read", "drive/root/children"],
  "Google Calendar": [
    "calendar.events.readonly",
    "calendar/v3/calendars/primary/events",
  ],
  "Google Tasks": ["tasks.readonly", "tasks/v1/lists/@default/tasks"],
  Gmail: ["gmail.metadata", "gmail/v1/users/me/messages"],
  "Google Drive": ["drive.metadata.readonly", "drive/v3/files"],
} as const;
export type Service = keyof typeof services;
export const isGoogle = (s: Service) => s.startsWith("Google") || s === "Gmail";
export async function pull(
  s: Service,
  token: string,
  signal: AbortSignal,
  today: string,
): Promise<Draft[]> {
  const google = isGoogle(s),
    base = google
      ? "https://www.googleapis.com/"
      : "https://graph.microsoft.com/v1.0/me/";
  const headers = { Authorization: "Bearer " + token };
  let calls = 0;
  async function get(url: URL) {
    for (let i = 0; i < 3; i++) {
      if (++calls > 100) throw Error("Too many pages. Narrow the import.");
      signal.throwIfAborted();
      const res = await fetch(url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        headers,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
      });
      if (res.ok) return res.json();
      if (![429, 502, 503, 504].includes(res.status))
        throw Error("Authorization or import failed. Check consent.");
      const wait = res.headers.get("retry-after");
      const seconds = wait === null ? 2 ** i : Number(wait);
      if (!Number.isFinite(seconds) || seconds > 10 || i === 2) break;
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, seconds) * 1000),
      );
    }
    throw Error("Rate limited. Try again later.");
  }
  async function pages(path: string) {
    const initial = new URL(base + path);
    let page = initial;
    const seen = new Set<string>(),
      all: any[] = [];
    while (true) {
      if (
        page.origin !== initial.origin ||
        page.pathname !== initial.pathname ||
        page.username ||
        page.password ||
        page.hash ||
        seen.has(page.href)
      )
        throw Error("Invalid provider page");
      seen.add(page.href);
      const result = await get(page);
      const list =
        result.value || result.items || result.files || result.messages || [];
      if (!Array.isArray(list) || all.length + list.length > 1000)
        throw Error("Invalid or oversized page.");
      all.push(...list);
      if (s === "Gmail" && all.length >= 50) return all.slice(0, 50);
      if (google && result.nextPageToken) {
        page = new URL(initial);
        page.searchParams.set("pageToken", result.nextPageToken);
      } else if (!google && result["@odata.nextLink"])
        page = new URL(result["@odata.nextLink"]);
      else return all;
    }
  }
  const start = new Date(today + "T00:00"),
    end = new Date(start);
  end.setDate(end.getDate() + 30);
  const range = [start, end].map((d) => encodeURIComponent(d.toISOString()));
  let path: string = services[s][1];
  if (s === "Outlook Calendar")
    path +=
      "?startDateTime=" + range[0] + "&endDateTime=" + range[1] + "&$top=100";
  if (s === "Google Calendar")
    path +=
      "?singleEvents=true&orderBy=startTime&timeMin=" +
      range[0] +
      "&timeMax=" +
      range[1];
  if (s === "Google Drive")
    path +=
      "?fields=nextPageToken,files(id,name,webViewLink)&q=trashed%3Dfalse";
  if (s === "Gmail") path += "?maxResults=25";
  if (s === "Outlook Mail") path += "?$select=id,subject&$top=50";
  let rows = await pages(path);
  if (s === "Gmail") {
    // Read only subject headers. Keep the request budget bounded.
    const messages = [];
    for (const r of rows.slice(0, 50)) {
      const email = await get(
        new URL(
          base +
            "gmail/v1/users/me/messages/" +
            encodeURIComponent(r.id) +
            "?format=metadata&metadataHeaders=Subject",
        ),
      );
      messages.push({
        id: r.id,
        subject: email.payload?.headers?.find(
          (h: any) => h.name.toLowerCase() === "subject",
        )?.value,
      });
    }
    rows = messages;
  }
  if (s === "Microsoft To Do") {
    const tasks = [];
    for (const r of rows)
      tasks.push(
        ...(await pages("todo/lists/" + encodeURIComponent(r.id) + "/tasks")),
      );
    rows = tasks;
  }
  const stamp = (t: string) =>
    new Date(t + (!google && !/(?:Z|[+-]\d\d:\d\d)$/i.test(t) ? "Z" : ""));
  return rows
    .filter(
      (r) =>
        r.id &&
        !r.completedDateTime &&
        r.status !== "completed" &&
        r.percentComplete !== 100,
    )
    .map((r) => {
      const raw = r.start?.dateTime;
      const date = raw && !r.isAllDay ? stamp(raw) : null;
      const minutes =
        date && r.end?.dateTime
          ? Math.round(
              (stamp(r.end.dateTime).valueOf() - date.valueOf()) / 60000,
            )
          : 0;
      const join =
        r.onlineMeeting?.joinUrl ||
        r.hangoutLink ||
        r.webUrl ||
        r.webViewLink ||
        "";
      return {
        title: r.summary || r.subject || r.title || r.name || "Untitled",
        sourceKey: s + ":" + r.id,
        date: date
          ? localDay(date)
          : r.start?.date ||
            raw?.slice(0, 10) ||
            r.due?.slice(0, 10) ||
            r.dueDateTime?.dateTime?.slice(0, 10) ||
            r.dueDateTime?.slice?.(0, 10) ||
            today,
        time: date?.toTimeString().slice(0, 5),
        notes: join.startsWith("https://") ? join : "",
        cancelled: !!r.isCancelled || r.status === "cancelled",
        ...(s.endsWith("Calendar")
          ? {
              meeting: true,
              calendar: s,
              organizer:
                r.organizer?.emailAddress?.name ||
                r.organizer?.displayName ||
                "",
            }
          : {}),
        ...(minutes > 0 ? { minutes } : {}),
      };
    });
}
