import {datePage, daySize} from "./windowing";
import {usePrinting} from "./usePrinting";
import {PriorityMatrix,Timeline} from "./PlanningViews";
import Ambience from "./Ambience"
import CalendarTools from "./CalendarTools"
import BreakClock from "./BreakClock"
import { workspace } from "./workspace";
import { budgetFor } from "./dailyModel";
import { usePrioritySwap } from "./usePrioritySwap";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  SlidersHorizontal,
  Ellipsis,
  Check,
  CalendarDays,
  PanelTop,
  Grid2X2,
  Timer,
  ListOrdered,
  ChartNoAxesColumn,
  Share2,
  BookOpen,
} from "lucide-react";
type Row = Record<string, any>;
const guidebook = [
  [
    "Hello, welcome to Veylo.",
    "Home shows your priorities, notes and weekly progress. Choose New task, or use Alt + N. Use Profile to personalize your schedule and widgets.",
  ],
  [
    "Plan a day or a range",
    "Choose a date, then Range and an end date. Each day keeps its own list and notes. Use the arrows to move between periods or Today to return.",
  ],
  [
    "Swap exact positions",
    "Choose or drag a number in the # column, or press Alt + ↑ or Alt + ↓. On cards, hold a handle or press Enter, then choose the other task. Only those two tasks change positions.",
  ],
  [
    "Edit your table",
    "Click text to change it. Use a column heading to rename, resize or move it. Add columns for numbers, dates, links or checkboxes. Layout hides fields and adjusts spacing. Paste task names from a spreadsheet into Add task.",
  ],
  [
    "Organize your work",
    "Use the row menu for details, repeats, notes, inserting, copying or archiving. All work offers search, filters, bulk edits, categories, a board and CSV export. Restore hidden rows from Archive.",
  ],
  [
    "See the bigger picture",
    "Matrix tracks matching titles across days. Calendar jumps to any day. Agenda orders tasks by time and shows subtasks. Insights shows completion and workload. Focus starts a timer. Tools has blank templates, carry-forward and sharing.",
  ],
  [
    "Stay in control",
    "Focus records finished timers. Tools opens sharing drafts and calendar links without synchronizing accounts. Use Profile to change theme, edit settings or replay this tour.",
  ],
];
const presets: Record<string, string[]> = {
  Student: ["Subject", "Module", "Exam date", "Marks", "Revision"],
  Work: ["Sprint", "Ticket ID", "Blocker", "Review", "Hours"],
  Freelance: ["Client", "Invoice", "Amount", "Paid"],
  Professional: ["Project", "Contact", "Follow-up", "Hours"],
  Personal: ["Habit", "Goal", "Progress"],
};
const status = ["To do", "In progress", "Review", "Done"],
  priority = ["Critical", "High", "Medium", "Low"];
const day = (s: string) => new Date(s + "T12:00");
const add = (s: string, i: number) => {
  let d = day(s);
  d.setDate(d.getDate() + i);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const label = (s: string) =>
  day(s).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const views = [
  ["Plan", PanelTop],
  ["Matrix", Grid2X2],
  ["Calendar", CalendarDays],
  ["Agenda", ListOrdered],
  ["Focus", Timer],
  ["Insights", ChartNoAxesColumn],
  ["Tools", Share2],
  ["Priorities", Grid2X2],
  ["Timeline", ListOrdered],
] as const;
export function Tour({ tour, guide, update }: any) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current?.showModal();
  }, []);
  function finish() {
    guide(-1);
  }
  return (
    <dialog
      ref={el}
      className="intro"
      aria-label="Quick tour"
      onCancel={finish}
    >
      <div className="tourart">
        <img src="/favicon.svg" width="38" alt="" />
        Veylo{" "}
        <span>
          {tour + 1} / {guidebook.length}
        </span>
      </div>
      <h2>{guidebook[tour][0]}</h2>
      <p>{guidebook[tour][1]}</p>
      <div className="strip">
        {tour > 0 && <button onClick={() => guide(tour - 1)}>Back</button>}
        <button onClick={finish}>{tour ? "Skip" : "Start planning"}</button>
        <button
          className="solid"
          onClick={() =>
            tour === guidebook.length - 1 ? finish() : guide(tour + 1)
          }
        >
          {tour === 0
            ? "Quick tour"
            : tour === guidebook.length - 1
              ? "Finish"
              : "Next"}
          <ArrowRight />
        </button>
      </div>
    </dialog>
  );
}
function Field({ value, onSave, name, type = "text" }: any) {
  const [val, set] = useState(value ?? "");
  useEffect(() => set(value ?? ""), [value]);
  if (type === "checkbox")
    return (
      <input
        aria-label={name}
        type="checkbox"
        checked={value === "yes"}
        onChange={(e) => onSave(e.target.checked ? "yes" : "")}
      />
    );
  return (
    <input
      aria-label={name}
      type={type === "progress" ? "range" : type}
      value={val}
      onChange={(e) => set(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") set(value ?? "");
      }}
      onBlur={(e) => {
        if (
          (!String(val).trim() && ["Task name", "date"].includes(name)) ||
          !e.target.validity.valid
        )
          set(value ?? "");
        else if (val !== (value ?? "")) onSave(val);
      }}
    />
  );
}
export default function Daily({
  entry: view,
  see,
  timer,
  b,
  update,
  change,
  open,
  anchor,
  anchorSet,
  layout,
  nav,
  today,
  tour,
  guide,
  edit,
}: any) {
  const limit = b.budget ?? budgetFor(b.profile),
    budget = (v: number) => update((n: Row) => (n.budget = v));
  const [small, setSmall] = useState(
    () =>
      matchMedia("(max-width:820px), (max-width:1024px) and (max-height:500px)")
        .matches,
  );
  useEffect(() => {
    const media = matchMedia(
      "(max-width:820px), (max-width:1024px) and (max-height:500px)",
    );
    const resize = () => setSmall(media.matches);
    media.addEventListener("change", resize);
    resize();
    return () => media.removeEventListener("change", resize);
  }, []);
  const cards = small ? (b.phoneCards ?? true) : (b.desktopCards ?? false);
  const { duration, setDuration, focus, pin, left, tick, stop, run, toggleFocus, lockedTask, recoverable } = timer;
  const touch = useRef([0, 0]);
  const [until, end] = useState(""),
    [menu, choose] = useState(0),
    [target, to] = useState(add(today, 1)),
    [note, msg] = useState("");
  const count = until
    ? 1 + Math.round((day(until).getTime() - day(anchor).getTime()) / 86400000)
    : 1;
  const dates = Array.from({ length: count }, (_, i) => add(anchor, i));
  function jump(d: string) {
    if (!d || d.length !== 10) return;
    anchorSet(d);
    end("");
    choose(0);
    msg("");
  }
  function shift(i: number) {
    anchorSet(add(anchor, i * count));
    if (until) end(add(until, i * count));
    choose(0);
  }
  const active: Row[] = b.items.filter((r: Row) => !r.archived);
  const byDay = new Map<string, Row[]>();
  for (const r of active) {
    if (!byDay.has(r.date)) byDay.set(r.date, []);
    byDay.get(r.date)!.push(r);
  }
  const rows = (d: string) => byDay.get(d) || [],
    all = dates.flatMap(rows),
    done = all.filter((r) => r.status === 3).length;
  const fields = ["title", ...b.fields],
    order = [...new Set<string>([...(b.order || []), ...fields])].filter((k) =>
      fields.includes(k),
    ),
    cols = order.filter((k) => !b.hidden?.includes(k));
  const pinned = !small && cols.includes(b.pinnedField) ? b.pinnedField : "";
  const displayCols = pinned ? [pinned,...cols.filter(k=>k!==pinned)] : cols;
  const minutes = (d: string) =>
    rows(d).reduce((sum, r) => sum + (Number(r.minutes) || 0), 0);
  const names = [...new Set(all.map((r) => r.title))];
  // Restore focus in the same commit that replaces a paged position input.
  // Waiting for the next animation frame can leave focus on the page body.
  const moveFocusTo = useRef<number | null>(null);
  useLayoutEffect(() => {
    const id = moveFocusTo.current;
    if (id === null) return;
    moveFocusTo.current = null;
    document.querySelector<HTMLInputElement>('[data-swap-id="' + id + '"]')?.focus();
  });
  const printing = usePrinting();
  const [taskPages, setTaskPages] = useState<Record<string,number>>({});
  function showPage(date: string, page: number) {
    choose(0);
    setTaskPages((pages) => ({ ...pages, [date]: page }));
  }
  const rank = usePrioritySwap(byDay, update, [view, anchor, until, cards].join("/"));
  const { held } = rank;
  function insert(d: string, t: string, id?: number, after = 0, copy?: Row) {
    const lines = t
      .split(/\r?\n/)
      .map((x) => x.split("\t")[0].trim())
      .filter(Boolean);
    if (!lines.length) return;
    update((n: Row) => {
      const index = id
        ? n.items.findIndex((r: Row) => r.id === id) + after
        : n.items.length;
      n.items.splice(
        index,
        0,
        ...lines.map((title) => ({
          group: n.groups[0].id,
          priority: 2,
          type: "Task",
          space: workspace(b.profile?.profession).space,
          owner: "Me",
          ...copy,
          steps: copy?.steps?.map((x: Row) => ({ ...x, done: false })),
          nextId: undefined,
          title,
          status: 0,
          date: d,
          id: n.counter++,
        })),
      );
    });
    choose(0);
  }
  function column(k?: string) {
    open({
      kind: "column",
      key: k,
      value: {
        name: k ? b.titles[k] : "",
        width: k ? b.sizes[k] : 140,
        format: k ? b.types?.[k] : "text",
        choices: b.options?.[k || ""]?.join(", ") || "",
      },
    });
  }
  function cell(r: Row, k: string) {
    if (b.types?.[k] === "dropdown")
      return (
        <select
          aria-label={b.titles[k]}
          value={r[k] || ""}
          onChange={(e) => change(r.id, { [k]: e.target.value })}
        >
          {["", ...(b.options?.[k] || [])].map((x: string) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      );
    const opt = k === "status" ? status : k === "priority" ? priority : null;
    return opt ? (
      <select
        aria-label={k}
        className={k + r[k]}
        value={r[k]}
        onChange={(e) => change(r.id, { [k]: +e.target.value })}
      >
        {opt.map((s, i) => (
          <option key={s} value={i}>
            {s}
          </option>
        ))}
      </select>
    ) : (
      <Field
        name={k === "title" ? "Task name" : k}
        type={k === "date" ? "date" : b.types?.[k]}
        value={r[k]}
        onSave={(val: string) => change(r.id, { [k]: val })}
      />
    );
  }
  function table(d: string) {
    const list = rows(d);
    const { first, end, page, pages } = datePage(list.length, taskPages[d] || 0);
    const shown = printing ? list : list.slice(first, end);
    function position(r: Row, index: number) {
      const number = (printing ? 0 : first) + index + 1;
      if (printing) return <span>{number}</span>;
      const keys = rank.keys(r);
      const name = "Swap position " + number;
      if (pages === 1)
        return (
          <select
            aria-label={name}
            value={r.id}
            onChange={(e) => rank.swap(d, r.id, +e.target.value)}
            {...keys}
          >
            {list.map((item, i) => (
              <option key={item.id} value={item.id}>
                {i + 1}
              </option>
            ))}
          </select>
        );
      return (
        <input
          className="swapNumber"
          aria-label={name}
          data-swap-id={r.id}
          type="number"
          min={1}
          max={list.length}
          required
          inputMode="numeric"
          enterKeyHint="go"
          defaultValue={number}
          key={number}
          {...keys}
          title="Enter a position and press Enter, or use Alt + ↑ or Alt + ↓"
          onFocus={(e) => e.currentTarget.select()}
          onBlur={(e) => {
            e.currentTarget.value = String(number);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            const el = e.currentTarget;
            if (e.key === "Escape") el.value = String(number);
            if (e.key === "Enter") {
              e.preventDefault();
              if (!el.reportValidity()) return;
              const target = list[el.valueAsNumber - 1];
              el.value = String(number);
              if (target && target.id !== r.id) {
                moveFocusTo.current = target.id;
                rank.swap(d, r.id, target.id);
              }
              return;
            }
            keys.onKeyDown(e);
            if (
              !e.defaultPrevented ||
              !e.altKey ||
              !["ArrowUp", "ArrowDown"].includes(e.key)
            )
              return;
            const next = number - 1 + (e.key === "ArrowUp" ? -1 : 1);
            if (!list[next]) return;
            if (next < first || next >= end)
              showPage(d, Math.floor(next / daySize));
            moveFocusTo.current = r.id;
          }}
        />
      );
    }
    const showSwap = held > 0 && list.some((item) => item.id === held);
    return (
      <section className="dayblock" key={d}>
        <div className="strip daytitle">
          <strong>{label(d)}</strong>
          <span>
            {list.filter((r) => r.status === 3).length} of {list.length} done
          </span>
          <button
            onClick={() => {
              edit({
                ...{
                  title: "",
                  date: d,
                  group: b.groups[0].id,
                  type: "Task",
                  space: workspace(b.profile?.profession).space,
                  owner: "Me",
                  priority: 2,
                  status: 0,
                },
              });
            }}
          >
            <Plus />
            Details
          </button>
        </div>
        {pages>1 && !printing && (
          <div className="strip dayPages">
            <button type="button" aria-label="Previous tasks" disabled={!page}
              onClick={() => showPage(d,page-1)}><ArrowLeft /></button>
            <select aria-label={"Task page for "+d} value={page}
              onChange={e => showPage(d,Number(e.target.value))}>
              {Array.from({length:pages}, (_, i) => (
                <option key={i} value={i}>
                  {i*daySize+1}–{Math.min((i+1)*daySize,list.length)} of {list.length}
                </option>
              ))}
            </select>
            <button type="button" aria-label="Next tasks" disabled={page===pages-1}
              onClick={() => showPage(d,page+1)}><ArrowRight /></button>
            <small>Type a position and press Enter to swap across pages.</small>
          </div>
        )}
        {cards ? (
          <div className="cards41">
            {shown.map((r, i) => (
              <div
                className="card41"
                key={r.id}
                data-rank={r.id}
                onTouchStart={(e) => {
                  touch.current = [e.touches[0].clientX, e.touches[0].clientY];
                }}
                onTouchEnd={(e) => {
                  if (
                    !(e.target as HTMLElement).closest("button,select,input") &&
                    e.changedTouches[0].clientX - touch.current[0] > 85 &&
                    Math.abs(e.changedTouches[0].clientY - touch.current[1]) <
                      40
                  )
                    change(r.id, { status: 3 });
                }}
              >
                <div className="line">
                  <button
                    aria-label={"Hold to swap " + r.title}
                    className="grip"
                    aria-pressed={held === r.id}
                    {...rank.grip(r)}
                  >
                    ⠿
                  </button>
                  {position(r,i)}
                  <input
                    aria-label={"Complete " + r.title}
                    type="checkbox"
                    checked={r.status === 3}
                    onChange={() =>
                      change(r.id, { status: r.status === 3 ? 0 : 3 })
                    }
                  />
                  <strong>{r.title}</strong>
                  <button
                    aria-label={"Options for " + r.title}
                    onClick={() => choose(menu === r.id ? 0 : r.id)}
                  >
                    <Ellipsis />
                  </button>
                </div>
                {showSwap && (
                  <button onClick={() => rank.swap(d, held, r.id)}>
                    {held === r.id ? "Cancel" : "Swap here"}
                  </button>
                )}
                <div className="strip">
                  {cell(r, "priority")}
                  {cell(r, "status")} {r.time}
                </div>
                <details>
                  <summary>Task details</summary>
                  {cols
                    .filter((k) => !["priority", "status"].includes(k))
                    .map((k) => (
                      <label key={k}>
                        {b.titles[k]}
                        {cell(r, k)}
                      </label>
                    ))}
                  <button onClick={() => edit(r)}>Edit task</button>
                </details>
              </div>
            ))}
            {!list.length && <p>No tasks yet.</p>}
          </div>
        ) : (
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th title="Swap positions">#</th>
                  <th>Done</th>
                  {displayCols.map((k) => (
                    <th className={pinned===k?"pinnedField":undefined}
                      key={k}
                      style={{
                        minWidth:
                          b.sizes[k] ||
                          (k === "title" ? 235 : k === "date" ? 150 : 130),
                      }}
                    >
                      <button onClick={() => column(k)}>{b.titles[k]}</button>
                    </th>
                  ))}
                  <th>
                    <button aria-label="Add column" onClick={() => column()}>
                      <Plus />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr
                    key={r.id}
                    style={{ height: r.height || b.height }}
                    className={r.status === 3 ? "finished" : ""}
                  >
                    <td {...rank.drag(r)}>
                      {position(r,i)}
                    </td>
                    <td>
                      <input
                        aria-label={"Complete " + r.title}
                        type="checkbox"
                        checked={r.status === 3}
                        onChange={() =>
                          change(r.id, { status: r.status === 3 ? 0 : 3 })
                        }
                      />
                    </td>
                    {displayCols.map((k) => (
                      <td className={pinned===k?"pinnedField":undefined} key={k}>{cell(r, k)}</td>
                    ))}
                    <td>
                      <button
                        aria-label={"Options for " + r.title}
                        onClick={() => choose(menu === r.id ? 0 : r.id)}
                      >
                        <Ellipsis />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {shown
          .filter((r) => r.id === menu)
          .map((r) => (
            <div className="strip actions" key={r.id}>
              <strong>{r.title}</strong>
              <button
                onClick={() => {
                  edit(r);
                  choose(0);
                }}
              >
                Edit details
              </button>
              {["Above", "Below"].map((s, i) => (
                <button
                  key={s}
                  onClick={() => insert(d, prompt("Task name") || "", r.id, i)}
                >
                  Insert {s}
                </button>
              ))}
              <button onClick={() => insert(d, r.title, r.id, 1, r)}>
                Duplicate
              </button>
              <button
                onClick={() => {
                  pin(r.id);
                  see("Focus");
                }}
              >
                Focus
              </button>
              <button onClick={() => change(r.id, { archived: true })}>
                Archive
              </button>
              <button
                onClick={() => {
                  const t = prompt("New subtask")?.trim();
                  if (t)
                    change(r.id, {
                      steps: [...(r.steps || []), { title: t, done: false }],
                    });
                }}
              >
                Add subtask
              </button>
              {r.steps?.map((x: Row, i: number) => (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={x.done}
                    onChange={() =>
                      change(r.id, {
                        steps: r.steps.map((step: Row, j: number) =>
                          i === j ? { ...step, done: !step.done } : step,
                        ),
                      })
                    }
                  />{" "}
                  {x.title}
                </label>
              ))}
            </div>
          ))}
        <form
          className="quick"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem(
              "task",
            ) as HTMLInputElement;
            insert(d, input.value);
            input.value = "";
            input.focus();
          }}
        >
          <Plus />
          <input
            name="task"
            placeholder="Add a task or paste a list"
            aria-label={"Add task " + d}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text");
              if (t.includes("\n") || t.includes("\t")) {
                e.preventDefault();
                insert(d, t);
              }
            }}
          />
          <button>Add task</button>
        </form>
        <details open={!!b.journal?.[d] || undefined}>
          <summary>Daily notes</summary>
          <textarea
            key={d}
            defaultValue={b.journal?.[d]}
            placeholder="Ideas, reminders, reflections…"
            onBlur={(e) => {
              let value = e.target.value;
              if (value !== b.journal?.[d])
                update((n: Row) => (n.journal = { ...n.journal, [d]: value }));
            }}
          />
        </details>
      </section>
    );
  }
  const start = anchor.slice(0, 8) + "01",
    monthEnd = new Date(
      day(start).getFullYear(),
      day(start).getMonth() + 1,
      0,
    ).getDate();
  const agenda = all
      .map((r) => r.date + " · " + r.title + " — " + status[r.status])
      .join("\n"),
    enc = encodeURIComponent;
  function template(name: string) {
    update((n: Row) => {
      n.types ??= {};
      for (const title of presets[name]) {
        if (n.fields.some((k: string) => n.titles[k] === title)) continue;
        const k = "custom" + crypto.randomUUID();
        n.fields.push(k);
        n.titles[k] = title;
        n.types[k] = ["Hours", "Marks", "Amount"].includes(title)
          ? "number"
          : ["Paid", "Revision"].includes(title)
            ? "checkbox"
            : ["Exam date", "Follow-up"].includes(title)
              ? "date"
              : title === "Progress"
                ? "progress"
                : "text";
      }
    });
    see("Plan");
  }
  return (
    <article className="daily">
      <div className="mast">
        <div>
          <small>PERSONAL PLANNER　 /　 {anchor.slice(0, 4)}</small>
          <h1>
            {until
              ? "Your schedule"
              : anchor === today
                ? "Today"
                : label(anchor)}
          </h1>
          <span>
            {done} of {all.length} complete
          </span>
        </div>
        <div
          className="dial"
          style={{
            background:
              "conic-gradient(#e73213 " +
              (done / (all.length || 1)) * 360 +
              "deg, #fcfaf37a 0)",
          }}
        >
          <b>{Math.round((done / (all.length || 1)) * 100)}%</b>
        </div>
      </div>
      <div className="strip tabs">
        {views.map(([name, Icon]) => (
          <button
            key={name}
            className={view === name ? "active" : ""}
            onClick={() => {
              see(name);
              msg("");
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <div className="strip dates">
        <button aria-label="Previous" onClick={() => shift(-1)}>
          <ArrowLeft />
        </button>
        <button onClick={() => jump(today)}>Today</button>
        <button aria-label="Next" onClick={() => shift(1)}>
          <ArrowRight />
        </button>
        <input
          aria-label="Start date"
          type="date"
          value={anchor}
          onChange={(e) => jump(e.target.value)}
        />
        {until && (
          <>
            to
            <input
              aria-label="End date"
              type="date"
              min={anchor}
              max={add(anchor, 365)}
              value={until}
              onChange={(e) => {
                if (e.target.validity.valid && e.target.value)
                  end(e.target.value);
              }}
            />
          </>
        )}
        <button onClick={() => end(until ? "" : add(anchor, 4))}>
          {until ? "Single day" : "Range"}
        </button>
        <button
          onClick={() => {
            jump(add(anchor, -((day(anchor).getDay() + 6) % 7)));
            end(add(anchor, 6 - ((day(anchor).getDay() + 6) % 7)));
          }}
        >
          Week
        </button>
        <button
          onClick={() => {
            jump(start);
            end(add(start, monthEnd - 1));
          }}
        >
          Month
        </button>
        {view === "Plan" && (
          <button
            onClick={() => {
              update(
                (n: Row) => (n[small ? "phoneCards" : "desktopCards"] = !cards),
              );
            }}
          >
            {cards ? "Spreadsheet" : "Cards"}
          </button>
        )}
        {view==="Plan" && !cards && !small && <label>Freeze column <select value={pinned} onChange={e=>{const key=e.target.value;update((n:Row)=>n.pinnedField=key)}}>
          <option value="">Position only</option>
          {cols.map(k=><option key={k} value={k}>{b.titles[k]}</option>)}
        </select></label>}
        <button title="Rows and columns" onClick={layout}>
          <SlidersHorizontal />
          Layout
        </button>
        <button onClick={() => column()}>
          <Plus />
          Column
        </button>
      </div>
      <div className="rankFeedback" role="status">{rank.feedback}</div>
      {view === "Priorities" && <PriorityMatrix rows={all} today={today} edit={edit}/>}
      {view === "Timeline" && <Timeline rows={all} edit={edit}/>}
      {view === "Plan" && dates.map(table)}
      {view === "Calendar" && (
        <section className="dayblock">
          <CalendarTools {...{b,anchor,edit,update,jump,change}}/>
          <div className="strip">
            <button
              aria-label="Previous month"
              onClick={() => jump(add(start, -1))}
            >
              <ArrowLeft />
            </button>
            <h2>
              {day(start).toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <button
              aria-label="Next month"
              onClick={() => jump(add(start, monthEnd))}
            >
              <ArrowRight />
            </button>
          </div>
          <div className="cal">
            {"Mo Tu We Th Fr Sa Su".split(" ").map((s) => (
              <b key={s}>{s}</b>
            ))}
            {Array.from({ length: monthEnd }, (_, i) => {
              const d = add(start, i);
              return (
                <button
                  key={d}
                  style={{
                    gridColumn:
                      i === 0 ? ((day(d).getDay() + 6) % 7) + 1 : undefined,
                  }}
                  className={anchor === d ? "active" : ""}
                  onClick={() => {
                    jump(d);
                    see("Plan");
                  }}
                >
                  {i + 1}
                  <small>{rows(d).length || ""}</small>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {view === "Matrix" && (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Activity</th>
                {dates.map((d) => (
                  <th key={d}>{label(d)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {names.map((t) => (
                <tr key={t}>
                  <td>{t}</td>
                  {dates.map((d) => {
                    const matches = rows(d).filter((r) => r.title === t);
                    return (
                      <td key={d}>
                        {matches.length ? (
                          matches.map((r) => (
                            <input
                              key={r.id}
                              type="checkbox"
                              aria-label={t + d}
                              checked={r.status === 3}
                              onChange={() =>
                                change(r.id, { status: r.status === 3 ? 0 : 3 })
                              }
                            />
                          ))
                        ) : (
                          <button
                            aria-label={"Add " + t + d}
                            onClick={() => insert(d, t)}
                          >
                            <Plus />
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!names.length && <p>Add a task in Plan to start your matrix.</p>}
        </div>
      )}
      {view === "Focus" && (
        <section className="dayblock focus">
          {document.fullscreenEnabled&&<button onClick={e=>{void (document.fullscreenElement?document.exitFullscreen():e.currentTarget.parentElement!.requestFullscreen()).catch(()=>{})}}>Toggle full screen</button>}
          <select
            disabled={lockedTask}
            aria-label="Focus task"
            value={focus}
            onChange={(e) => pin(+e.target.value)}
          >
            <option value={0}>Free session</option>
            {active.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <h1>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </h1>
          <div className="strip">
            <button
              className="solid"
              disabled={!left}
              onClick={toggleFocus}
            >
              {stop ? "Pause" : "Start"}
            </button>
            {[5, 25, 50].map((m) => (
              <button
                key={m}
                disabled={!!stop&&!left}
                onClick={() => {
                  run(0);
                  setDuration(m);
                  tick(m * 60);
                }}
              >
                {m} min
              </button>
            ))}
          </div>
          <label>
            Custom minutes{" "}
            <input
              type="number"
              min={1}
              max={240}
              value={duration || ""}
              disabled={!!stop}
              onChange={(e) => {
                const m = Math.min(
                  240,
                  Math.max(0, Math.floor(+e.target.value)),
                );
                setDuration(m);
                tick(m * 60);
              }}
            />
          </label>
          <p>
            {recoverable
              ? "The timer recovers after a refresh in this tab. Keep the tab open to record your session."
              : "Timer storage is unavailable. Keep this tab open to preserve your session."}
          </p>
          {lockedTask && <p>Reset the timer to choose a different focus task.</p>}
          {stop > 0 && !left && <p role="status">Session complete. Waiting for workspace access or a recoverable save.</p>}
          <label>Daily focus goal (minutes)<input type="number" min="0" max="1440" defaultValue={b.focusGoal||""} onBlur={e=>{const value=+e.target.value;if(e.target.validity.valid&&value!==(b.focusGoal||0))update((n:Row)=>n.focusGoal=value)}}/></label>
          {b.focusGoal>0&&<p>{(b.sessions||[]).filter((x:Row)=>x.date===today).reduce((s:number,x:Row)=>s+x.minutes,0)} of {b.focusGoal} min today</p>}
          <Ambience/>
          <BreakClock storageKey={timer.breakKey}/>
          <h2>Session history</h2>
          {(b.sessions || [])
            .slice(-30)
            .reverse()
            .map((s: Row) => (
              <p key={s.at}>
                {s.date} · {s.minutes} minutes ·{" "}
                {active.find((r) => r.id === s.task)?.title || "Free session"}
              </p>
            ))}
        </section>
      )}
      {view === "Agenda" &&
        dates.map((d) => (
          <section className="dayblock toolkit" key={d}>
            <h2>{label(d)}</h2>
            {rows(d).length === 0 && <p>No tasks scheduled.</p>}
            {rows(d)
              .slice()
              .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))
              .map((r) => (
                <div key={r.id}>
                  <div className="strip">
                    <input
                      type="checkbox"
                      aria-label={"Done " + r.title}
                      checked={r.status === 3}
                      onChange={() =>
                        change(r.id, { status: r.status === 3 ? 0 : 3 })
                      }
                    />
                    <button onClick={() => edit(r)}>
                      {r.time || "Anytime"}　{r.title}
                    </button>
                    <span>{r.minutes ? r.minutes + " min" : ""}</span>
                  </div>
                  {r.steps?.map((x: Row, i: number) => (
                    <p key={i}>
                      {x.done ? "✓" : "○"} {x.title}
                    </p>
                  ))}
                </div>
              ))}
          </section>
        ))}
      {view === "Insights" && (
        <section className="dayblock">
          <h2>Workload</h2>
          <label>
            Daily budget in minutes{" "}
            <input
              type="number"
              min="0"
              max="1440"
              defaultValue={limit}
              onBlur={(e) => {
                if (e.target.validity.valid && e.target.value)
                  budget(+e.target.value);
              }}
            />
          </label>
          {dates.map((d) => (
            <div className="strip" key={d}>
              <b>{label(d)}</b>
              <progress
                value={rows(d).filter((r) => r.status === 3).length}
                max={rows(d).length || 1}
              />
              {rows(d).length} tasks · {minutes(d)} min{" "}
              {minutes(d) > limit ? " · Over budget" : ""}
            </div>
          ))}
          <p>
            {all.filter((r) => r.priority === 0 && r.status !== 3).length}{" "}
            critical remaining ·{" "}
            {all.filter((r) => r.date < today && r.status !== 3).length} overdue
          </p>
        </section>
      )}
      {view === "Tools" && (
        <section className="dayblock toolkit">
          <h2>Blank templates</h2>
          <p>Add fields to your table without adding tasks.</p>
          <div className="strip">
            {Object.keys(presets).map((s) => (
              <button key={s} onClick={() => template(s)}>
                {s}
              </button>
            ))}
          </div>
          <h2>Reschedule</h2>
          <div className="strip">
            <input
              type="date"
              aria-label="Move to"
              value={target}
              onChange={(e) => to(e.target.value)}
            />
            <button
              disabled={!target || !all.some((r) => r.status !== 3)}
              onClick={() => {
                if (
                  confirm(
                    "Move all unfinished tasks in this selection to " +
                      target +
                      "?",
                  )
                ) {
                  update((n: Row) =>
                    n.items.forEach((r: Row) => {
                      if (
                        !r.archived &&
                        r.status !== 3 &&
                        dates.includes(r.date)
                      )
                        r.date = target;
                    }),
                  );
                  jump(target);
                  see("Plan");
                }
              }}
            >
              Move unfinished
            </button>
            <button
              onClick={() => {
                if (!rows(add(anchor, -1)).length) {
                  msg("No tasks yesterday.");
                  return;
                }
                if (confirm("Copy yesterday’s tasks to the first day?"))
                  update((n: Row) =>
                    rows(add(anchor, -1)).forEach((r) =>
                      n.items.push({
                        ...r,
                        id: n.counter++,
                        date: anchor,
                        status: 0,
                        nextId: undefined,
                        steps: r.steps?.map((x: Row) => ({
                          ...x,
                          done: false,
                        })),
                      }),
                    ),
                  );
              }}
            >
              Copy yesterday
            </button>
          </div>
          <h2>Export & share</h2>
          <p>
            Share the selected dates. Review drafts in the destination app
            before sending. These shortcuts do not sync accounts.
          </p>
          <div className="strip">
            <button
              onClick={() => {
                const keys = [
                  "title",
                  "date",
                  "status",
                  "priority",
                  ...b.fields.filter((k: string) => k.startsWith("custom")),
                ];
                const csv = [
                  keys.map((k) => b.titles[k]),
                  ...all.map((r) =>
                    keys.map((k) =>
                      k === "status"
                        ? status[r.status]
                        : k === "priority"
                          ? priority[r.priority]
                          : r[k],
                    ),
                  ),
                ]
                  .map((line) =>
                    line
                      .map(
                        (v: any) =>
                          '"' +
                          String(v ?? "")
                            .replace(/^([\s]*[=+@-])/, "'$1")
                            .replaceAll('"', '""') +
                          '"',
                      )
                      .join(","),
                  )
                  .join("\r\n");
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob(["\ufeff" + csv], {
                    type: "text/csv;charset=utf-8",
                  }),
                );
                a.download = "Veylo-" + anchor + ".csv";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Excel CSV
            </button>
            <button
              onClick={() => {
                see("Agenda");
                setTimeout(() => window.print(), 200);
              }}
            >
              Print / PDF
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(agenda);
                  msg("Schedule copied");
                } catch {
                  msg("Clipboard unavailable");
                }
              }}
            >
              Copy schedule
            </button>
            {agenda &&
              [
                [
                  "Gmail",
                  "https://mail.google.com/mail/?view=cm&su=Veylo&body=",
                ],
                [
                  "Outlook",
                  "https://outlook.office.com/mail/deeplink/compose?subject=Veylo&body=",
                ],
                ["Teams", "https://teams.microsoft.com/share?msgText="],
                ["WhatsApp", "https://wa.me/?text="],
              ].map(([title, url]) => (
                <a
                  key={title}
                  rel="noreferrer"
                  target="_blank"
                  href={url + enc(agenda)}
                >
                  {title}
                </a>
              ))}
          </div>
          {note}
          <h2>Saved layouts</h2>
          <div className="strip">
            <button
              onClick={() => {
                const name = prompt("Layout name")?.trim();
                if (name)
                  update(
                    (n: Row) =>
                      (n.layouts = [
                        ...(n.layouts || []),
                        {
                          name,
                          order,
                          hidden: n.hidden,
                          sizes: n.sizes,
                          pinnedField: n.pinnedField,
                          height: n.height,
                        },
                      ]),
                  );
              }}
            >
              Save layout
            </button>
            {b.layouts?.map((l: Row, i: number) => (
              <div className="line" key={i}>
                <button
                  onClick={() => {
                    update((n: Row) =>
                      Object.assign(n, {
                        order: l.order,
                        hidden: l.hidden,
                        sizes: l.sizes,
                        pinnedField: l.pinnedField,
                        height: l.height,
                      }),
                    );
                    see("Plan");
                  }}
                >
                  {l.name}
                </button>
                <button
                  aria-label={"Remove layout " + l.name}
                  onClick={() => update((n: Row) => n.layouts.splice(i, 1))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <h2>Saved ranges</h2>
          <div className="strip">
            <button
              onClick={() => {
                const title = prompt("Name this date selection")?.trim();
                if (title)
                  update((n: Row) => {
                    n.ranges = [...(n.ranges || []), { title, anchor, until }];
                  });
              }}
            >
              Save current dates
            </button>
            {b.ranges?.map((x: Row, i: number) => (
              <div className="strip" key={i}>
                <button
                  onClick={() => {
                    anchorSet(x.anchor);
                    end(x.until);
                    see("Plan");
                  }}
                >
                  {x.title}
                </button>
                <button
                  aria-label={"Remove " + x.title}
                  onClick={() => update((n: Row) => n.ranges.splice(i, 1))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <h2>Calendar & files</h2>
          <div className="strip">
            <a
              href="https://drive.google.com/drive/my-drive"
              rel="noreferrer"
              target="_blank"
            >
              Open Google Drive
            </a>
            <button
              onClick={() =>
                open({
                  kind: "column",
                  value: { name: "Drive link", format: "url" },
                })
              }
            >
              Add Drive link field
            </button>
            <button onClick={() => guide(0)}>
              <BookOpen />
              Tour
            </button>
          </div>
          {all.map((r) => (
            <div className="strip" key={r.id}>
              <strong>{r.title}</strong>
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
                  enc(r.title) +
                  "&dates=" +
                  r.date.replaceAll("-", "") +
                  "/" +
                  add(r.date, 1).replaceAll("-", "")
                }
              >
                Google Calendar
              </a>
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://outlook.office.com/calendar/0/deeplink/compose?subject=" +
                  enc(r.title) +
                  "&startdt=" +
                  r.date +
                  "&enddt=" +
                  add(r.date, 1) +
                  "&allday=true"
                }
              >
                Outlook
              </a>
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
