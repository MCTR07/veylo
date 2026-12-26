import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  reviewTaskWrite,
  taskEdits,
  taskScope,
  unchangedLink,
  type Review,
  type Field,
  type TaskService,
} from "./taskWrite";
import { showChange } from "./taskRefresh";

type Row = Record<string, any>;
type Props = {
  service: TaskService;
  items: Row[];
  today: string;
  ready: boolean;
  busy: boolean;
  onBusy: (value: boolean) => void;
  authorize: (scopes: string[]) => Promise<string>;
  clear: () => void;
  update: (change: (board: { items: Row[] }) => void) => void;
};
const labels = {
  title: "Title",
  date: "Scheduled date",
  deadline: "Deadline",
  status: "Completion",
};
export default function TaskPublish({
  service,
  items,
  today,
  ready,
  busy,
  onBusy,
  authorize,
  clear,
  update,
}: Props) {
  const [id, pick] = useState(0);
  const [review, setReview] = useState<Review | null>(null);
  const [fields, choose] = useState<Field[]>([]);
  const [phase, setPhase] = useState<"idle" | "reading" | "review" | "sending">(
    "idle",
  );
  const [message, say] = useState("");
  const active = useRef<AbortController | null>(null);
  const snapshot = useRef<Row | null>(null);
  const sending = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const candidates = items.filter((r) => taskEdits(service, r).length);
  const selected = candidates.find((r) => r.id === id);
  const permission = taskScope(service);
  const idle = phase === "idle";
  const latestItems = useRef(items);
  useLayoutEffect(() => {
    latestItems.current = ready ? items : [];
  }, [ready, items]);
  function finish(text: string) {
    active.current?.abort();
    active.current = null;
    snapshot.current = null;
    sending.current = false;
    clearTimeout(timer.current);
    setReview(null);
    choose([]);
    setPhase("idle");
    onBusy(false);
    clear();
    say(text);
  }
  useEffect(
    () => () => {
      active.current?.abort();
      clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (!active.current || !snapshot.current) return;
    if (!ready || !unchangedLink(service, snapshot.current, items))
      finish(
        sending.current
          ? "The workspace changed. Check the provider before another attempt."
          : "Review cancelled because the task or access changed.",
      );
  }, [ready, items, service]);
  async function start() {
    if (!ready || busy || active.current || !selected) return;
    const ctl = new AbortController();
    active.current = ctl;
    const local = structuredClone(selected);
    snapshot.current = local;
    onBusy(true);
    setPhase("reading");
    say("");
    try {
      const token = await authorize([permission]);
      ctl.signal.throwIfAborted();
      const fresh = await reviewTaskWrite(
        service,
        local,
        items,
        token,
        ctl.signal,
        today,
      );
      ctl.signal.throwIfAborted();
      setReview(fresh);
      setPhase("review");
      timer.current = window.setTimeout(
        () => finish("Review expired. Start a new review."),
        Math.max(0, fresh.expires - Date.now()),
      );
    } catch {
      if (!ctl.signal.aborted)
        finish(
          "Unable to verify the linked task. Refresh the read-only import and check permissions or list limits before trying again.",
        );
    }
  }
  async function send() {
    const ctl = active.current,
      current = snapshot.current;
    if (
      !ready ||
      !current ||
      !ctl ||
      sending.current ||
      !review ||
      !fields.length ||
      !unchangedLink(service, current, items)
    )
      return;
    if (
      !window.confirm(
        "Update " +
          fields.map((f) => labels[f]).join(", ") +
          " on this " +
          service +
          " task? Other people with access to the task may see these changes.",
      )
    )
      return;
    sending.current = true;
    clearTimeout(timer.current);
    setPhase("sending");
    try {
      const result = await review.send(fields, () => latestItems.current);
      ctl.signal.throwIfAborted();
      update((n) => {
        if (unchangedLink(service, current, n.items))
          n.items.find((r) => r.id === current.id)!.sourceTask = result;
      });
      pick(0);
      finish(
        "The provider confirmed the selected changes. Check that the workspace saves before leaving.",
      );
    } catch {
      if (!ctl.signal.aborted)
        finish(
          "Update unconfirmed. Check the provider and refresh the import before trying again. No automatic retry.",
        );
    }
  }
  return (
    <section>
      <h2>Update a linked task</h2>
      <p>
        The optional {permission} permission allows task changes. Use the same
        account as the import. Veylo checks the current task and asks you to
        confirm each update. No automatic writes.
      </p>
      <p>
        Update titles and completion
        {service === "Google Tasks"
          ? " or set an existing schedule and a deadline"
          : ""}
        . Reopening sets the task to its initial open state. Other fields stay
        in Veylo.
      </p>
      {candidates.length > 0 || !idle ? (
        <div className="actions">
          <label>
            Task to update
            <select
              disabled={!idle || busy || !ready}
              value={selected ? id : 0}
              onChange={(e) => {
                pick(Number(e.target.value));
                say("");
              }}
            >
              <option value={0}>Select a linked task</option>
              {candidates.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {r.title}
                </option>
              ))}
            </select>
          </label>
          {idle && (
            <button disabled={!ready || busy || !selected} onClick={start}>
              Authorize task review
            </button>
          )}
          {phase === "reading" && (
            <span role="status">Checking the provider…</span>
          )}
          {phase === "sending" && (
            <span role="status">Waiting for confirmation…</span>
          )}
        </div>
      ) : (
        <p>
          No supported local changes to send. Import a task and edit it in Veylo
          first.
        </p>
      )}
      {review && (
        <fieldset disabled={phase !== "review"}>
          <legend>
            {service} · {review.collection} · Choose changes to send
          </legend>
          <p>Current provider title · {snapshot.current?.sourceTask.title}</p>
          {review.edits.map((edit) => (
            <label className="choice" key={edit.field}>
              <input
                type="checkbox"
                aria-label={"Send " + labels[edit.field]}
                checked={fields.includes(edit.field)}
                onChange={(e) =>
                  choose(
                    e.target.checked
                      ? [...fields, edit.field]
                      : fields.filter((f) => f !== edit.field),
                  )
                }
              />
              {labels[edit.field]} · {showChange(edit.field, edit.before)} →{" "}
              {showChange(edit.field, edit.after)}
            </label>
          ))}
          <button disabled={!fields.length || !ready} onClick={send}>
            Confirm task update
          </button>
        </fieldset>
      )}
      {(phase === "reading" || phase === "review") && (
        <button
          onClick={() => finish("Task review cancelled. No update sent.")}
        >
          Cancel task review
        </button>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
