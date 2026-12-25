import { useState } from "react";
import { db } from "./client";
import { defaults } from "./dailyModel";
export function Spaces({
  space,
  switchSpace,
  b,
  ready,
}: {
  space: string;
  switchSpace: (id: string) => void;
  b: any;
  ready: boolean;
}) {
  const [name, label] = useState(""),
    [waiting, busy] = useState(false);
  const [list, show] = useState<Array<{ id: string; label: string }>>(),
    [msg, say] = useState("");
  async function load() {
    busy(true);
    say("");
    const { data, error } = await db!
      .from("veylo_spaces")
      .select("id,label")
      .order("label");
    if (error || !Array.isArray(data))
      say("Additional workspaces need the optional workspace service.");
    else show(data);
    busy(false);
  }
  async function add() {
    if (!ready || !name.trim() || waiting) return;
    busy(true);
    say("");
    const board = {
      ...defaults,
      name: name.trim(),
      profile: {
        ...b.profile,
        widgets: undefined,
        layouts: undefined,
        wide: undefined,
        controls: undefined,
        modules: undefined,
      },
      v4: true,
      example: false,
    };
    const { error, data } = await db!
      .from("veylo_spaces")
      .insert({ board })
      .select("id")
      .single();
    busy(false);
    if (error || !data?.id)
      return say("Could not create a workspace. Check cloud access and retry.");
    switchSpace(data.id);
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>Personal workspaces</summary>
      <p>
        Each workspace has its own tasks, notes, timers and settings. The
        current workspace is {b.name}. Only you can open these records.
      </p>
      {!ready && (
        <p>Save cloud changes and finish the current timer before switching.</p>
      )}
      {space && (
        <button disabled={!ready || waiting} onClick={() => switchSpace("")}>
          Open primary workspace
        </button>
      )}
      {list && (
        <>
          <div className="actions">
            {list.map((x) => (
              <button
                key={x.id}
                disabled={!ready || waiting || space === x.id}
                onClick={() => switchSpace(x.id)}
              >
                {x.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <label>
              Workspace name
              <input
                value={name}
                maxLength={60}
                required
                onChange={(e) => label(e.target.value)}
              />
            </label>
            <button type="submit" disabled={!ready || waiting || !name.trim()}>
              Create private workspace
            </button>
          </form>
        </>
      )}
      <p role="status">{waiting ? "Checking workspaces…" : msg}</p>
    </details>
  );
}
