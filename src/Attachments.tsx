import { useState } from "react";
import { db } from "./client";

type StoredFile = { name: string; id: string; bytes: number; removed: boolean };
async function imageCopy(file: File) {
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 2_000_000)
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 20_000_000) throw Error();
    const ratio = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const body = canvas.toDataURL("image/jpeg", 0.78).split(",")[1];
    if (!body || body.length > 699052) throw Error();
    return body;
  } finally {
    bitmap.close();
  }
}
export function Attachments({ r, space, update, ready }: any) {
  const [files, set] = useState<StoredFile[]>([]),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  if (import.meta.env.VITE_FILE_SERVICE !== "enabled") return null;
  const args = { board_id: space || null, ticket_id: r.attachmentKey };
  async function action(work?: () => Promise<void>) {
    wait(true);
    say("");
    try {
      await work?.();
      const { data, error } = await db!.rpc("veylo_files", args);
      if (error || !Array.isArray(data)) throw Error();
      set(data);
    } catch {
      say(
        "File operation unavailable. Check image size, workspace permissions and storage capacity.",
      );
    } finally {
      wait(false);
    }
  }
  async function transfer(f: StoredFile) {
    const { data, error } = await db!.rpc("veylo_attachment", {
      file_id: f.id,
    });
    if (error || typeof data !== "string") throw Error();
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([bytes], { type: "application/octet-stream" }),
    );
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && r.attachmentKey) void action();
      }}
    >
      <summary>Private images</summary>
      <p>
        JPEG or PNG up to 2 MB. Saved as a JPEG copy up to 512 KiB. Removed
        files count toward the 10 MiB account limit. Workspace JSON excludes
        images.
      </p>
      {!r.attachmentKey ? (
        <button
          disabled={!ready}
          onClick={() =>
            update((n: any) => {
              n.items.find((x: any) => x.id === r.id).attachmentKey =
                crypto.randomUUID();
            })
          }
        >
          Enable for this ticket
        </button>
      ) : (
        <>
          <label>
            Add image
            <input
              disabled={busy || !ready}
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (
                  file &&
                  confirm("Store a private JPEG copy with this ticket?")
                )
                  void action(async () => {
                    const name =
                      file.name
                        .replace(/\.[^.]*$/, "")
                        .replace(/[^\w-]/g, "_")
                        .slice(0, 60) || "attachment";
                    const { error } = await db!.rpc("veylo_attach", {
                      ...args,
                      file_name: name + ".jpg",
                      file_body: await imageCopy(file),
                    });
                    if (error) throw error;
                  });
              }}
            />
          </label>
          {files.map((f) => (
            <div className="actions" key={f.id}>
              {f.name} · {Math.ceil(f.bytes / 1024)} KiB
              {!f.removed && (
                <button
                  disabled={busy}
                  onClick={() => action(() => transfer(f))}
                >
                  Download
                </button>
              )}
              <button
                disabled={busy || !ready}
                onClick={() =>
                  action(async () => {
                    const { error } = await db!.rpc("veylo_remove_attachment", {
                      file_id: f.id,
                      restore: f.removed,
                    });
                    if (error) throw error;
                  })
                }
              >
                {f.removed ? "Restore" : "Move to trash"}
              </button>
            </div>
          ))}
        </>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
