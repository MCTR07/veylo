import { validDay } from "./calendarDate.ts";
import { pull, taskDraft } from "./providers.ts";
import type { TaskSnapshot } from "./taskRefresh.ts";

export type TaskService = "Google Tasks" | "Microsoft To Do" | "Planner";
type Task = Record<string, any>;
export type Field = keyof TaskSnapshot;
export type Edit = {
  field: Field;
  before: string | number;
  after: string | number;
};
export function taskScope(service: TaskService) {
  if (service === "Google Tasks") return "tasks";
  if (service === "Planner" || service === "Microsoft To Do")
    return "Tasks.ReadWrite";
  throw Error("Unsupported provider");
}

function validId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_+=-]{1,1024}$/.test(id);
}
function validTitle(input: unknown) {
  return (
    typeof input === "string" &&
    input.trim() &&
    input.length <= 240 &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(input)
  );
}
function matches(a: TaskSnapshot, b: TaskSnapshot) {
  return (
    !!a &&
    !!b &&
    a.title === b.title &&
    a.date === b.date &&
    a.deadline === b.deadline &&
    a.status === b.status
  );
}

export function taskEdits(service: TaskService, r: Task): Edit[] {
  const baseline = r.sourceTask;
  if (
    !baseline ||
    typeof r.sourceKey !== "string" ||
    !r.sourceKey.startsWith(service + ":") ||
    !validId(r.sourceKey.slice(service.length + 1)) ||
    !Number.isSafeInteger(r.id) ||
    r.id < 1 ||
    r.type !== "Task" ||
    r.meeting ||
    r.archived ||
    r.series ||
    r.repeat ||
    r.locked ||
    r.example ||
    !validTitle(r.title) ||
    !validTitle(baseline.title) ||
    ![0, 1, 2, 3].includes(r.status) ||
    ![0, 3].includes(baseline.status)
  )
    return [];
  const edits: Edit[] = [];
  function add(field: Field, after: string | number) {
    const before = baseline[field];
    if (before !== after) edits.push({ field, before, after });
  }
  add("title", r.title);
  // A date assigned by the importer for undated work is never sent automatically.
  if (service === "Google Tasks") {
    if (baseline.date && validDay(r.date)) add("date", r.date);
    if (r.deadline && validDay(r.deadline)) add("deadline", r.deadline);
  }
  if (r.status === 3 || baseline.status === 3)
    add("status", r.status === 3 ? 3 : 0);
  return edits;
}
function revision(raw: Task) {
  const tag = raw["@odata.etag"] || raw.etag;
  if (typeof tag !== "string" || tag.length > 512)
    throw Error("Missing provider version");
  if (/^(?:W\/)?"[\x21\x23-\x7e]+"$/.test(tag)) return tag;
  if (/^[\w+=-]+$/.test(tag)) return '"' + tag + '"';
  throw Error("Invalid provider version");
}
function writable(service: TaskService, raw: Task) {
  return (
    !raw.deleted &&
    !raw.assignmentInfo &&
    !raw.recurrence &&
    !raw.assignor &&
    validTitle(raw.title) &&
    (service === "Planner"
      ? Number.isInteger(raw.percentComplete) &&
        raw.percentComplete >= 0 &&
        raw.percentComplete <= 100
      : service === "Google Tasks"
        ? ["needsAction", "completed"].includes(raw.status)
        : [
            "notStarted",
            "inProgress",
            "completed",
            "waitingOnOthers",
            "deferred",
          ].includes(raw.status))
  );
}
function target(service: TaskService, id: string, collection?: string) {
  if (!validId(id) || (service !== "Planner" && !validId(collection)))
    throw Error("Unknown task list");
  if (service === "Google Tasks")
    return (
      "https://tasks.googleapis.com/tasks/v1/lists/" +
      collection +
      "/tasks/" +
      id
    );
  const graph = "https://graph.microsoft.com/v1.0/";
  return (
    graph +
    (service === "Planner"
      ? "planner/tasks/"
      : "me/todo/lists/" + collection + "/tasks/") +
    id
  );
}
function makePatch(service: TaskService, edits: Edit[]) {
  const patch: Task = {};
  for (const { field, after } of edits) {
    if (field === "title") patch.title = after;
    if (field === "date") patch.due = after + "T00:00:00.000Z";
    if (field === "deadline") {
      const [year, month, day] = String(after).split("-").map(Number);
      patch.deadline = { date: { year, month, day } };
    }
    if (field === "status") {
      if (service === "Planner") patch.percentComplete = after === 3 ? 100 : 0;
      else
        patch.status =
          after === 3
            ? "completed"
            : service === "Google Tasks"
              ? "needsAction"
              : "notStarted";
    }
  }
  return patch;
}
export function unchangedLink(service: TaskService, local: Task, all: Task[]) {
  const links = all.filter((r) => r.sourceKey === local.sourceKey);
  const current = links[0];
  return (
    links.length === 1 &&
    current.id === local.id &&
    matches(current.sourceTask, local.sourceTask) &&
    JSON.stringify(taskEdits(service, current)) ===
      JSON.stringify(taskEdits(service, local))
  );
}

export type Review = Awaited<ReturnType<typeof reviewTaskWrite>>;
export async function reviewTaskWrite(
  service: TaskService,
  row: Task,
  all: Task[],
  token: string,
  signal: AbortSignal,
  today: string,
) {
  taskScope(service);
  const local = structuredClone(row);
  const edits = taskEdits(service, local);
  if (!token?.trim() || !edits.length || !unchangedLink(service, local, all))
    throw Error("Unlinked task");
  const id = local.sourceKey.slice(service.length + 1);
  const found: Task[] = [];
  // Only a result from this consent's own list can supply the remote target.
  // Reject ambiguous IDs, including collisions across separate task lists.
  await pull(
    service,
    token,
    signal,
    today,
    service === "Planner" ? undefined : async (lists) => lists.map((l) => l.id),
    {
      inspectTask: (raw) => {
        if (raw.id === id) found.push(raw);
      },
    },
  );
  signal.throwIfAborted();
  const remote = found[0];
  if (
    found.length !== 1 ||
    !writable(service, remote) ||
    !matches(local.sourceTask, taskDraft(service, remote, today).sourceTask!)
  )
    throw Error("Refresh linked task");
  const url = target(service, id, remote.collection?.id);
  const etag = revision(remote);
  const expires = Date.now() + 5 * 60_000;
  let used = false;
  async function request(method: "GET" | "PATCH", body?: Task) {
    signal.throwIfAborted();
    const headers: Record<string, string> = {
      Authorization: "Bearer " + token,
    };
    if (method === "PATCH") {
      headers["If-Match"] = etag;
      headers["Content-Type"] = "application/json";
    }
    const response = await fetch(url, {
      method,
      headers,
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw Error("Provider refused or changed the request");
    return response;
  }
  async function check() {
    const response = await request("GET");
    const data = await response.json();
    if (data.id !== id || !writable(service, data))
      throw Error("Task unavailable");
    return {
      etag: revision(data),
      snapshot: taskDraft(service, data, today).sourceTask!,
    };
  }
  async function send(fields: Field[], current: Task[] | (() => Task[])) {
    const valid = () =>
      unchangedLink(
        service,
        local,
        typeof current === "function" ? current() : current,
      );
    if (used) throw Error("Review consumed");
    used = true;
    const selected = edits.filter((e) => fields.includes(e.field));
    if (
      !fields.length ||
      selected.length !== fields.length ||
      !valid() ||
      Date.now() >= expires
    )
      throw Error("Review no longer valid");
    const latest = await check();
    if (
      !valid() ||
      latest.etag !== etag ||
      !matches(latest.snapshot, local.sourceTask) ||
      Date.now() >= expires
    )
      throw Error("Review no longer valid");
    const expected = { ...latest.snapshot };
    for (const edit of selected)
      Object.assign(expected, { [edit.field]: edit.after });
    await request("PATCH", makePatch(service, selected));
    const saved = await check();
    if (saved.etag === etag || !matches(saved.snapshot, expected))
      throw Error("Check provider before retry");
    return saved.snapshot;
  }
  return {
    collection: remote.collection?.name || "Assigned tasks",
    edits: structuredClone(edits),
    expires,
    send,
  };
}
