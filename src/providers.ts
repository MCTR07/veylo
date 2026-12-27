import { localDay, validDay } from "./calendarDate.ts";
import type { Draft } from "./exchange.ts";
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
export type Collection = { id: string; name: string; primary: boolean };
export type SelectCollections = (items: Collection[]) => Promise<string[]>;
export const selectable: Partial<Record<Service, string>> = {
  "Google Calendar": "calendar/v3/users/me/calendarList",
  "Outlook Calendar": "calendars?$select=id,name,isDefaultCalendar",
  "Google Tasks": "tasks/v1/users/@me/lists",
  "Microsoft To Do": "todo/lists",
};
export function readScopes(service: Service, many: boolean) {
  const base = services[service][0];
  return many && service === "Google Calendar"
    ? [base, "calendar.calendarlist.readonly"]
    : [base];
}
function identifier(value: unknown) {
  if (
    typeof value !== "string" ||
    !value ||
    value.length > 1024 ||
    value === "." ||
    value === ".." ||
    /[\u0000-\u001f\u007f]/.test(value)
  )
    throw Error("Invalid provider identifier.");
  return encodeURIComponent(value);
}
export async function pull(
  s: Service,
  token: string,
  signal: AbortSignal,
  today: string,
  select?: SelectCollections,
  options: {
    published?: ReadonlySet<string>;
    days?: number;
    changedSince?: string;
    inspectTask?: (row: Record<string, any>) => void;
  } = {},
): Promise<Draft[]> {
  const google = isGoogle(s),
    base = google
      ? "https://www.googleapis.com/"
      : "https://graph.microsoft.com/v1.0/me/";
  const days = options.days ?? 30;
  if (![7, 14, 30, 60, 90].includes(days))
    throw Error("Invalid calendar range.");
  const ignored = new Set<string>();
  for (const key of options.published || [])
    ignored.add(google ? key.replaceAll("-", "") : key);
  const headers = {
    Authorization: "Bearer " + token,
    ...(s === "Outlook Calendar" ? { Prefer: 'outlook.timezone="UTC"' } : {}),
  };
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
        throw Error(
          res.status === 401 || res.status === 403
            ? "Authorization expired or denied. Review consent again."
            : "Import unavailable. Try again later.",
        );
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
  end.setDate(end.getDate() + days);
  const range = [start, end].map((d) => encodeURIComponent(d.toISOString()));
  let path: string = services[s][1];
  const taskSource =
    s === "Google Tasks" || s === "Microsoft To Do" || s === "Planner";
  if (
    options.changedSince &&
    (s !== "Google Tasks" ||
      !validDay(options.changedSince) ||
      options.changedSince > today)
  )
    throw Error("Invalid modification date.");
  if (s === "Google Tasks") {
    const query = new URLSearchParams({
      showDeleted: "true",
      showCompleted: "true",
      showHidden: "true",
      maxResults: "100",
    });
    if (options.changedSince)
      query.set("updatedMin", options.changedSince + "T00:00:00.000Z");
    path += "?" + query;
  }
  if (s === "Outlook Calendar")
    path +=
      "?startDateTime=" + range[0] + "&endDateTime=" + range[1] + "&$top=100";
  if (s === "Google Calendar")
    path +=
      "?singleEvents=true&showDeleted=true&orderBy=startTime&timeMin=" +
      range[0] +
      "&timeMax=" +
      range[1];
  if (s === "Google Drive")
    path +=
      "?fields=nextPageToken,files(id,name,webViewLink)&q=trashed%3Dfalse";
  if (s === "Gmail") path += "?maxResults=25";
  if (s === "Outlook Mail") path += "?$select=id,subject&$top=50";
  const listPath = selectable[s];
  let rows: any[] = [];
  if (select && listPath) {
    const available: Collection[] = (await pages(listPath))
      .filter((x) => !x.deleted && x.accessRole !== "freeBusyReader")
      .map((x) => {
        identifier(x.id);
        return {
          id: x.id,
          name: String(
            x.name || x.summaryOverride || x.summary || x.title || "Untitled",
          ).slice(0, 180),
          primary: !!(x.primary || x.isDefaultCalendar),
        };
      });
    if (!available.length) return [];
    const picks = new Set(await select(available));
    signal.throwIfAborted();
    if (
      !picks.size ||
      picks.size > 20 ||
      [...picks].some((id) => !available.some((x) => x.id === id))
    )
      throw Error("Invalid collection selection.");
    for (const choice of available.filter((x) => picks.has(x.id))) {
      const id = identifier(choice.id);
      const resource =
        s === "Google Calendar"
          ? path.replace("/primary/", "/" + id + "/")
          : s === "Outlook Calendar"
            ? "calendars/" + id + "/" + path
            : s === "Google Tasks"
              ? path.replace("/@default/", "/" + id + "/")
              : "todo/lists/" + id + "/tasks";
      const batch = await pages(resource);
      if (rows.length + batch.length > 1000)
        throw Error("Narrow the selection to 1,000 items.");
      for (const row of batch) rows.push({ ...row, collection: choice });
    }
  } else rows = await pages(path);

  if (s === "Gmail") {
    // Read only subject headers. Keep the request budget bounded.
    const messages = [];
    for (const r of rows.slice(0, 50)) {
      const email = await get(
        new URL(
          base +
            "gmail/v1/users/me/messages/" +
            identifier(r.id) +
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
  if (s === "Microsoft To Do" && !select) {
    const tasks = [];
    for (const r of rows) {
      const batch = await pages("todo/lists/" + identifier(r.id) + "/tasks");
      if (tasks.length + batch.length > 1000)
        throw Error("Narrow the selection to 1,000 items.");
      tasks.push(...batch);
    }
    rows = tasks;
  }
  const stamp = (t: string, zone?: string) => {
    const offset = /(?:Z|[+-]\d\d:\d\d)$/i.test(t);
    const d = new Date(offset ? t : t + "Z");
    if (
      !Number.isFinite(d.getTime()) ||
      (!offset && (google || (zone && zone !== "UTC")))
    )
      throw Error(
        "Check time zone and date in the source calendar before importing.",
      );
    return d;
  };
  return rows
    .filter(
      (r) =>
        r.id &&
        !(
          s.endsWith("Calendar") && ignored.has(google ? r.id : r.transactionId)
        ),
    )
    .map((r) => {
      identifier(r.id);
      if (taskSource) {
        if (options.inspectTask) options.inspectTask(r);
        return taskDraft(s, r, today);
      }
      const raw = r.start?.dateTime;
      const date = raw && !r.isAllDay ? stamp(raw, r.start?.timeZone) : null;
      const minutes =
        date && r.end?.dateTime
          ? Math.round(
              (stamp(r.end.dateTime, r.end.timeZone).valueOf() -
                date.valueOf()) /
                60000,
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
        sourceKey:
          s +
          ":" +
          (s.endsWith("Calendar") && r.collection && !r.collection.primary
            ? "calendar/" + identifier(r.collection.id) + "/" + identifier(r.id)
            : r.id),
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
              calendar: r.collection ? s + " · " + r.collection.name : s,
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

// The write review uses the same mapping as the import baseline.
export function taskDraft(
  s: Service,
  r: Record<string, any>,
  today: string,
): Draft {
  const scheduled =
    s === "Google Tasks"
      ? r.due?.slice(0, 10)
      : (r.dueDateTime?.dateTime || r.dueDateTime)?.slice(0, 10);
  const deadlineDate = r.deadline?.date;
  const limit =
    s === "Google Tasks"
      ? deadlineDate
        ? [deadlineDate.year, deadlineDate.month, deadlineDate.day]
            .map((n, i) => String(n).padStart(i ? 2 : 4, "0"))
            .join("-")
        : ""
      : scheduled || "";
  if ((scheduled && !validDay(scheduled)) || (limit && !validDay(limit)))
    throw Error("Invalid task date.");
  const title = String(r.title || "Untitled");
  const status: 0 | 3 =
    r.completedDateTime || r.status === "completed" || r.percentComplete === 100
      ? 3
      : 0;
  return {
    sourceKey: s + ":" + r.id,
    title,
    notes:
      typeof r.webUrl === "string" && r.webUrl.startsWith("https://")
        ? r.webUrl
        : "",
    date: scheduled || limit || today,
    deadline: limit,
    status,
    cancelled: r.deleted === true,
    sourceTask: { title, date: scheduled || "", deadline: limit, status },
  };
}
