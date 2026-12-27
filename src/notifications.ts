type Board = Record<string, any>;
type Notice = { id: string };
type Kind = "ticket" | "meeting" | "task" | "deadline";
export const leadTimes = [0, 5, 10, 15, 30, 60] as const;

export function quiet(start: string, end: string, current: string) {
  if (!start || !end || start === end) return false;
  return start < end
    ? current >= start && current < end
    : current >= start || current < end;
}

// Floating times use the same local clock as the planner. Preserve the
// original id for the first reminder per day so read/snooze state survives.
export function noticesDue(board: Board, now: Date) {
  const prefs = board.alerts || {};
  const cutoff =
    +now + (leadTimes.includes(prefs.lead) ? prefs.lead : 0) * 60000;
  return (board.items as Board[]).flatMap((r) => {
    if (r.archived || r.status === 3) return [];
    const events = new Map<
      string,
      {
        kind: Kind;
        label: string;
        time: string;
        date: string;
        instant?: number;
      }
    >();
    const kind = r.meeting
      ? "meeting"
      : r.type === "Ticket"
        ? "ticket"
        : "task";
    const add = (
      date: string,
      time: string,
      kind: Kind,
      label: string,
      instant?: number,
      absolute = false,
    ) => {
      if (!date || prefs[kind] === false) return;
      const exact = time || "";
      const dayKey = r.id + "@" + date;
      const first = events.get(dayKey);
      // Prefer a timed event to an all-day reminder for the same day.
      // A distinct timed SLA gets its own key even if the task is read.
      if (first && !exact) return;
      // New SLAs are absolute. A change of time zone must not replay an
      // alert, and a repeated local minute can represent two different times.
      if (absolute && instant !== undefined) {
        if (
          first &&
          (!first.time || Date.parse(date + "T" + first.time) === instant)
        )
          events.delete(dayKey);
        events.set(r.id + "@" + new Date(instant).toISOString(), {
          date,
          time: exact,
          kind,
          label,
          instant,
        });
        return;
      }
      const key =
        first?.time && first.time !== exact ? dayKey + "T" + exact : dayKey;
      events.set(key, { date, time: exact, kind, label, instant });
    };
    add(
      r.date,
      r.time,
      kind,
      kind === "meeting" ? "Meeting" : kind === "ticket" ? "Ticket" : "Task",
    );
    add(
      r.deadline,
      r.deadline === r.date ? r.time : "",
      "deadline",
      "Deadline",
    );
    if (
      r.type === "Ticket" &&
      typeof r.sla === "string" &&
      Number.isFinite(Date.parse(r.sla))
    ) {
      const sla = new Date(r.sla);
      const date = [
        sla.getFullYear(),
        String(sla.getMonth() + 1).padStart(2, "0"),
        String(sla.getDate()).padStart(2, "0"),
      ].join("-");
      add(
        date,
        sla.toTimeString().slice(0, 5),
        "ticket",
        "Ticket SLA",
        +sla,
        /(?:Z|[+-]\d\d:\d\d)$/.test(r.sla),
      );
    }
    return Array.from(events, ([id, event]) => {
      const { date, time, kind, label } = event;
      const due = event.instant ?? Date.parse(date + "T" + (time || "00:00"));
      return {
        id,
        title:
          label + " · " + date + (time ? " " + time : "") + " · " + r.title,
        kind,
        r,
        due,
      };
    }).filter((n) => n.due <= cutoff && !(board.snooze?.[n.id] > +now));
  });
}

export function markRead(board: Board, notices: Notice[], read: boolean) {
  const seen = new Set<string>(board.seen || []);
  for (const { id } of notices)
    if (read) seen.add(id);
    else seen.delete(id);
  board.seen = Array.from(seen);
}

export function snoozeUntil(board: Board, notice: Notice, epoch: number) {
  markRead(board, [notice], false);
  board.snooze = { ...board.snooze, [notice.id]: epoch };
}

export function desktopBatch(board: Board, now: Date, sent: string[]) {
  const p = board.alerts;
  if (!p?.desktop || quiet(p.start, p.end, now.toTimeString().slice(0, 5)))
    return [];
  const prior = new Set(sent),
    seen = new Set(board.seen || []);
  return noticesDue(board, now).flatMap(({ id, due }) => {
    const snooze = board.snooze?.[id] || 0;
    const stamp = snooze ? id + "#" + snooze : id;
    return seen.has(id) ||
      prior.has(stamp) ||
      Math.max(due, snooze) <= +now - 86400000
      ? []
      : [stamp];
  });
}

const pending = new Set<string>();
// If the tab reaches its quota after display, keep only receipt IDs in
// memory for this workspace until the next successful write or reload.
const unsaved = new Map<string, string[]>();
export async function deliverBatch({
  board,
  storage,
  legacyStorage,
  key,
  now,
  active,
  show,
}: {
  board: Board;
  storage: Pick<Storage, "getItem" | "setItem">;
  legacyStorage?: Pick<Storage, "getItem" | "removeItem">;
  key: string;
  now: Date;
  active: () => boolean;
  show: (title: string, options: NotificationOptions) => Promise<void>;
}) {
  if (pending.has(key) || !active()) return;
  pending.add(key);
  try {
    function read(raw: string | null): string[] {
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list)
        ? list.filter((v) => typeof v === "string") : [];
    }
    const shared = read(storage.getItem(key));
    const legacy = legacyStorage?.getItem(key) ?? null;
    // Merge a prior tab's receipts on upgrade and do not lose a receipt
    // written by another tab if this tab had a previous quota failure.
    const prior = [...new Set([...shared, ...read(legacy), ...(unsaved.get(key) ?? [])])];
    const fresh = desktopBatch(board, now, prior);
    if (!active()) return;
    // Retain receipts through the delivery window, including after a read
    // or preference toggle. Prune expired receipts even with nothing due.
    const keep = prior.filter((id) => {
      const [base, snooze] = id.split("#");
      const stamp = base.split("@")[1] || "";
      const expiresFrom = stamp.endsWith("Z")
        ? Date.parse(stamp)
        : Date.parse(stamp.slice(0, 10) + "T23:59:59");
      return Math.max(Number(snooze) || 0, expiresFrom) > +now - 86400000;
    });
    if (fresh.length) {
      const title =
        "Veylo · " + fresh.length +
        (fresh.length === 1 ? " reminder" : " reminders");
      await show(title, {
        body: "Open Insights to review your schedule.",
        tag: "veylo-due",
      });
    } else if (legacy === null && keep.length === shared.length &&
               keep.every((id, i) => id === shared[i])) {
      return;
    }
    const receipts = [...keep, ...fresh];
    unsaved.set(key, receipts);
    storage.setItem(key, JSON.stringify(receipts));
    unsaved.delete(key);
    if (legacy !== null) legacyStorage?.removeItem(key);
  } catch {
    // A failed display has no receipt and can retry on a later tick.
  } finally {
    pending.delete(key);
  }
}
