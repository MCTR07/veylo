import { useEffect, useRef, useState } from "react";
import { readBoard } from "./client";
import { download } from "./download";
import type { Choice, Overlap } from "./restore";
type Board = Record<string, any>;
type Review = {
  tools: typeof import("./restore");
  device: Board;
  cloud?: Board;
  base: Board | null;
  revision: number;
  conflicts: Overlap[];
};
type Props = {
  owner: string;
  space: string;
  device: Board;
  base: Board | null;
  hasCloudHistory: boolean;
  readOnly: boolean;
  save: (snapshot: Board, revision: number, board: Board) => Promise<void>;
};

function describe(value: unknown) {
  if (value === undefined) return "Removed";
  if (typeof value === "string") return value || "(empty text)";
  return JSON.stringify(value, null, 2);
}

export function DraftReview({
  owner,
  space,
  device,
  base,
  hasCloudHistory,
  readOnly,
  save,
}: Props) {
  const [preview, show] = useState<Review>();
  const [backup, copy] = useState<Board>();
  const [choices, pick] = useState(new Map<string, Choice>());
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const stale = preview && preview.device !== device;
  function clear() {
    request.current++;
    show(undefined);
    copy(undefined);
    pick(new Map());
    notify("");
    wait(false);
  }
  async function read() {
    if (busy || readOnly) return;
    clear();
    const turn = request.current;
    wait(true);
    try {
      // Keep local export ready offline. Validation is required before
      // review and its module stays paired with the reviewed revision.
      const [{ board: cloud, version: revision }, tools] = await Promise.all([
        readBoard(owner, space),
        import("./restore").catch(() => null),
      ]);
      if (turn !== request.current) return;
      if (!cloud && (hasCloudHistory || base || revision)) {
        notify(
          "The saved workspace could not be found. Your draft is unchanged.",
        );
        return;
      }
      if (cloud) {
        copy(cloud);
        if (!base || !Number.isSafeInteger(revision) || revision < 1) {
          notify(
            "No reliable shared revision. Keep both copies and compare the backups before restoring.",
          );
          return;
        }
      }
      if (!tools) {
        notify(
          "Could not load the comparison tool. Back up your changes before reloading. No changes were sent.",
        );
        return;
      }
      try {
        const conflicts = cloud
          ? tools.reviewConflicts(base!, device, cloud)
          : [];
        if (!cloud) tools.restore(JSON.stringify(device), device);
        show({ device, cloud, revision, base, conflicts, tools });
      } catch {
        notify(
          "These copies could not be compared safely. Download both and check the workspace format.",
        );
      }
    } catch {
      if (turn === request.current)
        notify(
          "Could not read the workspace. Check your connection and retry.",
        );
    } finally {
      if (turn === request.current) wait(false);
    }
  }
  async function apply() {
    if (
      !preview ||
      busy ||
      readOnly ||
      stale ||
      preview.conflicts.length !== choices.size
    )
      return;
    let next: Board;
    try {
      next = preview.cloud
        ? preview.tools.reconcile(
            preview.base!,
            preview.device,
            preview.cloud,
            choices,
          )
        : preview.tools.restore(JSON.stringify(preview.device), preview.device);
    } catch {
      notify(
        "This combination is invalid. Check references, task order and workspace size before saving.",
      );
      return;
    }
    wait(true);
    notify("");
    try {
      await save(preview.device, preview.revision, next);
    } catch {
      show(undefined);
      pick(new Map());
      notify(
        "Could not save this review. Check your connection and review the latest cloud changes again. Your draft was kept.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="draftReview">
      <p>Review changes before saving. Keep any downloaded copies private.</p>
      <button
        disabled={busy}
        type="button"
        onClick={() => download("veylo-device.json", JSON.stringify(device))}
      >
        Download device copy
      </button>
      {backup && (
        <button
          disabled={busy}
          type="button"
          onClick={() => download("veylo-cloud.json", JSON.stringify(backup))}
        >
          Download cloud copy
        </button>
      )}
      {preview && !stale && (
        <>
          <h3>{preview.cloud ? "Compare changes" : "First cloud save"}</h3>
          <p>
            {preview.cloud
              ? "Independent edits from both copies will be kept."
              : "No earlier workspace was found. Save the device copy to your account."}
          </p>
          <p>
            Device · {device.items.length} tasks{" "}
            {preview.cloud && (
              <> · Cloud · {preview.cloud.items.length} tasks</>
            )}
          </p>
          {preview.conflicts.length > 0 && (
            <p role="status">
              {choices.size} of {preview.conflicts.length} conflicts reviewed.
              Choose which value to keep for each change.
            </p>
          )}
          {preview.conflicts.map((entry, i) => (
            <fieldset key={entry.key} disabled={busy}>
              <legend>
                {entry.path.join(" › ")}
                {entry.order ? " · position order" : ""}
              </legend>
              {(["device", "cloud"] as const).map((source) => (
                <div key={source}>
                  <label>
                    <input
                      type="radio"
                      name={"conflict" + i}
                      checked={choices.get(entry.key) === source}
                      onChange={() => {
                        notify("");
                        pick((previous) =>
                          new Map(previous).set(entry.key, source),
                        );
                      }}
                    />
                    Keep {source}
                  </label>
                  <pre dir="auto" tabIndex={0}>
                    {describe(entry[source])}
                  </pre>
                </div>
              ))}
            </fieldset>
          ))}
          <button
            type="button"
            className="solid"
            disabled={
              busy || readOnly || choices.size !== preview.conflicts.length
            }
            onClick={apply}
          >
            Save reviewed merge
          </button>
          <button type="button" disabled={busy} onClick={clear}>
            Cancel review
          </button>
        </>
      )}
      {(!preview || stale) && (
        <button type="button" onClick={read} disabled={busy || readOnly}>
          Review cloud changes
        </button>
      )}
      <p role="status">
        {readOnly
          ? "Cloud changes are paused during maintenance."
          : busy
            ? "Checking your workspace…"
            : stale
              ? "The device draft changed. Review again before saving."
              : message}
      </p>
    </section>
  );
}
