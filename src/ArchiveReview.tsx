import { useState } from "react";
import { reviewArchive, removeReviewed, retentionChoices } from "./retention";
import { download } from "./RestorePanel";

type Row = Record<string, any>;
export function ArchiveReview({
  b,
  update,
  ready,
}: {
  b: Row;
  update: (apply: (n: Row) => void) => void;
  ready: boolean;
}) {
  const [review, open] = useState<Row[]>([]);
  const [picked, pick] = useState<number[]>([]);
  const [phrase, write] = useState("");
  const [message, say] = useState("");
  const eligible = reviewArchive(b, Date.now());
  function close() {
    open([]);
    pick([]);
    write("");
  }
  function remove() {
    if (!ready || phrase !== "REMOVE" || !picked.length) return;
    const items = review.filter((x) => picked.includes(x.id));
    if (items.length !== picked.length) return;
    try {
      if (
        !confirm(
          "Remove " +
            items.length +
            " selected tasks from this workspace? Existing backups and undo history are separate.",
        )
      )
        return;
      update((n) => removeReviewed(n, items, Date.now()));
      say("Removed the selected tasks. Check the workspace save status.");
    } catch {
      say("The archive changed. Review it again.");
    }
    close();
  }
  return (
    <section>
      <h2>Archive retention</h2>
      <p>
        Choose when archived tasks become eligible for review. You decide what
        to remove. Linked tasks, imports, tickets and module records stay in the
        archive. Earlier items without an archive date stay there too.
      </p>
      <label>
        Review archived tasks
        <select
          disabled={!ready}
          value={b.retentionDays || 0}
          onChange={(e) => {
            const days = +e.target.value;
            close();
            say("");
            update((n) => {
              n.retentionDays = days;
            });
          }}
        >
          {retentionChoices.map((d) => (
            <option key={d} value={d}>
              {d ? "After " + d + " days" : "Keep indefinitely"}
            </option>
          ))}
        </select>
      </label>
      {!!b.retentionDays && !review.length && (
        <button
          disabled={!ready || !eligible.length}
          onClick={() => {
            open(eligible);
            say("");
          }}
        >
          Review eligible tasks ({eligible.length})
        </button>
      )}
      {review.length > 0 && (
        <>
          <fieldset>
            <legend>Tasks to remove</legend>
            {review.map((r) => (
              <label className="choice" key={r.id}>
                <input
                  type="checkbox"
                  checked={picked.includes(r.id)}
                  onChange={(e) => {
                    write("");
                    pick(
                      e.target.checked
                        ? [...picked, r.id]
                        : picked.filter((id) => id !== r.id),
                    );
                  }}
                />
                {r.title} · Archived{" "}
                {new Date(r.archivedAt).toLocaleDateString()}
              </label>
            ))}
          </fieldset>
          <p>
            Store your backup privately. You can restore individual tasks from
            Archive before removing them.
          </p>
          <button
            onClick={() =>
              download("veylo-before-cleanup.json", JSON.stringify(b))
            }
          >
            Download workspace backup
          </button>
          <label>
            Type REMOVE to confirm
            <input
              value={phrase}
              autoComplete="off"
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            disabled={!picked.length || !ready || phrase !== "REMOVE"}
            onClick={remove}
          >
            Remove selected ({picked.length})
          </button>
          <button onClick={close}>Cancel review</button>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
