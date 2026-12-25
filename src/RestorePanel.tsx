import { useState } from "react";
import { restore } from "./restore";
export function download(name: string, body: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([body], {
      type: name.endsWith("json")
        ? "application/json"
        : name.endsWith("ics")
          ? "text/calendar;charset=utf-8"
          : "text/csv;charset=utf-8",
    }),
  );
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
export function RestorePanel({
  b,
  replace,
  enabled,
}: {
  b: any;
  replace: (v: any) => void;
  enabled: boolean;
}) {
  const [candidate, review] = useState<any>(),
    [name, confirmName] = useState(""),
    [message, say] = useState("");
  return (
    <section>
      <details>
        <summary>Restore a complete workspace</summary>
        <p>
          Choose a V4.9 backup you trust. Review before replacing the open
          workspace. Your account and Microsoft registration stay unchanged.
          Store both backups privately.
        </p>
        <label>
          Workspace backup
          <input
            type="file"
            accept=".json"
            disabled={!enabled}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              review(null);
              confirmName("");
              say("");
              if (!file) return;
              try {
                if (file.size > 2000000) throw Error();
                review(restore(await file.text(), b));
              } catch {
                say(
                  "Check backup format, linked categories and size. No changes were made.",
                );
              }
            }}
          />
        </label>
        {!enabled && (
          <p>Wait until cloud changes have saved before restoring.</p>
        )}
        {candidate && (
          <>
            <p>
              {candidate.name} · {candidate.items.length} items ·{" "}
              {candidate.groups.length} categories. Replaces {b.items.length}{" "}
              current items, settings and notes.
            </p>
            <label>
              Type RESTORE to replace this workspace
              <input
                autoComplete="off"
                value={name}
                onChange={(e) => confirmName(e.target.value)}
              />
            </label>
            <button
              disabled={!enabled || name !== "RESTORE"}
              onClick={() => {
                if (
                  !confirm(
                    "Download your current backup and restore the selected file?",
                  )
                )
                  return;
                download("veylo-before-restore.json", JSON.stringify(b));
                replace(restore(JSON.stringify(candidate), b));
                review(null);
                say("Restored locally. Check the cloud save status.");
              }}
            >
              Back up and restore
            </button>
            <button onClick={() => review(null)}>Cancel</button>
          </>
        )}
        <p role="status">{message}</p>
      </details>
    </section>
  );
}
