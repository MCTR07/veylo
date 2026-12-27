import { capture } from "./suggest";
import { validDay } from "./calendarDate";
import { useRef, useState, useEffect } from "react";
import "./studio.css";
export default function Command({
  b,
  nav,
  plan,
  edit,
  today,
  quick,
  blocked,
  update,
  startFocus,
  recentSpaces,
  visitSpace,
  readyForSwitch,
}: any) {
  const box = useRef<HTMLDialogElement>(null);
  const finder = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  function navigate(e: React.KeyboardEvent, index: number) {
    if (e.nativeEvent.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = results.current?.querySelectorAll("button");
    if (!buttons?.length) return;
    e.preventDefault();
    const next =
      e.key === "ArrowDown"
        ? index + 1
        : index < 0
          ? buttons.length - 1
          : index - 1;
    (buttons[next] || finder.current)?.focus();
  }
  const [q, search] = useState("");
  const [active, setActive] = useState(false);
  function launch() {
    if (!blocked && !document.querySelector("dialog[open]")) {
      setActive(true);
      search("");
      box.current?.showModal();
      finder.current?.focus();
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !blocked) {
        e.preventDefault();
        launch();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const term = q.trim().toLowerCase();
  let draft;
  try {
    if (active) draft = capture(q, today);
  } catch {}
  const openDraft = () => {
    const value = capture(q, today);
    edit({ ...value, type: "Task", group: "auto", status: 0, owner: "Me" });
  };
  const actions: [string, () => void][] = [
    [
      "New task",
      () =>
        edit({
          title: "",
          date: today,
          type: "Task",
          space: "Personal",
          group: "auto",
          status: 0,
          priority: 2,
          owner: "Me",
        }),
    ],
    [
      "New ticket",
      () =>
        edit({
          title: "",
          date: today,
          type: "Ticket",
          space: "Work",
          group: "auto",
          status: 0,
          priority: 2,
          owner: "Me",
        }),
    ],
    ["Start focus timer", startFocus],
    ["Calendar", () => plan(today, "Calendar")],
    ...["light", "dark", "system"].map((mode): [string, () => void] => [
      "Theme · " + mode,
      () =>
        update((n: any) => {
          n.appearance = "";
          n.profile.theme = mode;
        }),
    ]),
    ...["Personal", "College", "Work"].map((x): [string, () => void] => [
      "Open · " + x,
      () => nav(x),
    ]),
    ...(readyForSwitch
      ? recentSpaces.map((s: any, i: number): [string, () => void] => [
          "Workspace · " + (b.profile.private ? "Recent " + (i + 1) : s.name),
          () => visitSpace(s.id),
        ])
      : []),
    ["Focus", () => plan(today, "Focus")],
    ...[
      "Home",
      "All work",
      "My modules",
      "Integrations",
      "Intelligence",
      "Insights",
      "Security Center",
      "Profile",
    ].map((s): [string, () => void] => [s, () => nav(s)]),
  ];
  const choices: [string, () => void][] = !active ? [] : [
    ...actions.filter(([k]) => k.toLowerCase().includes(term)),
    ...b.groups
      .filter((r: any) => r.name.toLowerCase().includes(term))
      .map((r: any) => ["Category · " + r.name, () => nav(r.id)]),
    ...b.items
      .filter(
        (r: any) =>
          !r.archived &&
          [r.title, r.notes, r.tags, r.reference]
            .join(" ")
            .toLowerCase()
            .includes(term),
      )
      .slice(0, 40)
      .map((r: any) => [r.type + " · " + r.title, () => edit(r)]),
    ...Object.entries(b.journal || {})
      .filter(([, v]) => term && String(v).toLowerCase().includes(term))
      .slice(0, 10)
      .map(([d, v]) => ["Note · " + d + " · " + v, () => plan(d)]),
  ];
  if (term && draft?.title && validDay(draft.date))
    choices.push([
      "Capture · " + draft.title + " · " + draft.date + " " + draft.time,
      openDraft,
    ]);
  function invoke(fn: () => void) {
    box.current?.close();
    fn();
  }
  return (
    <>
      <button
        aria-label="Search and commands"
        title="Search and commands (Ctrl or ⌘ K)"
        onClick={launch}
      >
        Search
      </button>
      <dialog
        className="studio commandBox"
        ref={box}
        onClose={() => {if (!box.current?.open) setActive(false)}}
        aria-label="Command center"
      >
        <div className="actions">
          <h2>Command center</h2>
          <button onClick={() => box.current?.close()}>Close</button>
        </div>
        <input
          aria-label="Find tasks or commands"
          placeholder="Find tasks or commands"
          ref={finder}
          aria-describedby="commandHelp"
          value={q}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && choices.length) invoke(choices[0][1]);
            else navigate(e, -1);
          }}
        />
        <small id="commandHelp">
          Use ↑ and ↓ to browse, Enter to choose or Escape to close.
        </small>
        <div ref={results}>
          {choices.map(([label, fn], i) => (
            <button
              key={i}
              onClick={() => invoke(fn)}
              onKeyDown={(e) => navigate(e, i)}
            >
              {label}
            </button>
          ))}
        </div>
        {!choices.length && <p>No matching tasks or commands.</p>}
      </dialog>
    </>
  );
}
