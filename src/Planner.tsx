import { recoverFocusTimer, remainingFocusSeconds, focusTaskLocked, hasFocusSession } from "./focusClock";
import {inputTime,manualDeadline,ticketRule} from "./ticketSla";
import { trackEditorViewport } from "./editorViewport";
import { storedSize } from "./storedSize";
import { WorkRows, WorkSearch } from "./WorkRows";
import {SessionAlert} from "./SessionAlert"
import {inkFor,rememberFilter,recordInsights,recentBoards,type RecentBoard} from "./premium"
import {Reminders} from "./Reminders"
import {ModuleFields} from "./ModuleDetails"
import {recordTransitions} from "./modules"
import { combination, ticketMatches, queues, type Queue } from "./workspace";
import { GraduationCap, BriefcaseBusiness } from "lucide-react";
import { defaults, initBoard as prepare } from "./dailyModel";
import { publicId } from "./teamSettings";
import { PageLoad } from "./PageLoad";
import { UsersRound } from "lucide-react";
import { Home } from "./Personal";
import { House, UserRound, Timer } from "lucide-react";
import { Redo2, BookOpen } from "lucide-react";
import { DraftReview } from "./DraftReview"
import { DraftStorage } from "./draftStorage"
import { download } from "./download";
import { db, readBoard, writeBoard } from "./client";
import { useState, useEffect, useRef, lazy } from "react";
import { ShieldCheck } from "lucide-react";
import { useControl } from "./control";
import Command from "./Command";
import {Plug} from "lucide-react";
import { Sparkles } from "lucide-react";
const Profile = lazy(() => import("./Profile"));
const Teams = lazy(() => import("./Teams"));
const Daily = lazy(() => import("./Daily"));
const Tour = lazy(() => import("./Daily").then(m => ({default: m.Tour})));
const Intelligence=lazy(()=>import("./Intelligence"));
import { Layers2 } from "lucide-react";
const Modules=lazy(()=>import("./Modules"));
import { Shield } from "lucide-react";
const Security=lazy(()=>import("./Security"));
import { ChartColumn } from "lucide-react";
const Insights=lazy(()=>import("./Insights"));
const Connections=lazy(()=>import("./Connections"));
const OwnerCenter=lazy(()=>import("./OwnerCenter"));
import {
  ChevronLeft,
  CalendarDays,
  CalendarRange,
  LayoutList,
  Columns3Cog,
  Minimize2,
  Maximize2,
  Repeat2,
  Tickets,
  SquareCheckBig,
  Star,
  Archive,
  Plus,
  Search,
  TableProperties,
  Columns3,
  Settings2,
  Undo2,
  Download,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Calendar,
  SlidersHorizontal,
  X,
  Check,
  Ellipsis,
  Menu,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Tag,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock3,
  Moon,
  Sun,
  Layers3,
  PanelLeft,
  CloudCheck,
  Pencil,
  Folder,
  Inbox,
} from "lucide-react";
const periods = ["All dates", "Daily", "Weekly", "Monthly"];
function dayKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function offset(date: string, amount: number, month = false) {
  let d = new Date(date + "T12:00");
  if (month) {
    const original = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + amount);
    d.setDate(
      Math.min(
        original,
        new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      ),
    );
  } else d.setDate(d.getDate() + amount);
  return dayKey(d);
}
function span(day: string, i: number) {
  const d = new Date(day + "T12:00");
  const start =
    i === 3
      ? day.slice(0, 7) + "-01"
      : i === 2
        ? offset(day, -((d.getDay() + 6) % 7))
        : day;
  return [
    start,
    i === 3 ? offset(start, 1, true) : offset(start, i === 2 ? 7 : 1),
  ];
}
const fmt = (d: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", opts);
const stages = ["To do", "In progress", "Review", "Done"],
  levels = ["Critical", "High", "Medium", "Low"],
  tones = ["#9dbeb7", "#e73213", "#ad9270", "#345651", "#968e86"];
const split = (s = "") =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
function badge(i: number) {
  const Icon = [CircleDashed, Clock3, CircleDot, CheckCircle2][i];
  return (
    <span className={"pill s" + i}>
      <Icon />
      {stages[i]}
    </span>
  );
}
function initials(s: string) {
  return s
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
type Identity={owner:string;email:string}
export default function Planner(props:Identity){
 const [space,switchSpace]=useState("")
 const [recent,remember]=useState<RecentBoard[]>([])
 return <Board key={space} {...props} space={space} switchSpace={switchSpace} recent={recent} remember={remember}/>
}
function Board({owner,email,space,switchSpace,recent,remember}:Identity&{space:string;switchSpace:(id:string)=>void;recent:RecentBoard[];remember:(fn:(list:RecentBoard[])=>RecentBoard[])=>void}) {
  const storageId=space?owner+"."+space:owner
  const draftKey = "veylo.draft." + storageId;
  const [drafts] = useState(() => new DraftStorage(draftKey, localStorage, sessionStorage));
  const {control,available,reload}=useControl();
  async function logout() {
    for (const key of ["veylo.timer.", "veylo.break."]) {
      try { sessionStorage.removeItem(key + storageId); }
      catch { /* Storage restrictions must not prevent sign-out. */ }
    }
    await tail.current;
    const { error } = await db!.auth.signOut({ scope: "local" });
    if (error) alert("Could not sign out. Check your connection and retry.");
  }
  const [b, set] = useState<any>(defaults),
    [sync, report] = useState("Connecting…"),
    [page, go] = useState(() => {
      const url = new URL(window.location.href);
      const views = url.searchParams.getAll("view");
      return url.pathname === "/" && views.length === 1 && views[0] === "insights"
        ? "Insights" : "Home";
    }),
    [board, mode] = useState(false),
    [q, search] = useState(""),
    [filter, F] = useState<any>({}),
    [dialog, open] = useState<any>(),
    [fold, collapse] = useState<string[]>([]),
    [picked, pick] = useState<number[]>([]),
    [night, dark] = useState(false),
    [mobile, menu] = useState(false),
    [past, history] = useState<any[]>([]),
    [sizes, resize] = useState<any>({});
  // Consume the fixed reminder destination once, after authenticated Board
  // mounting. Preserve other query parameters and authentication fragments.
  useEffect(() => {
    const url = new URL(window.location.href);
    const views = url.searchParams.getAll("view");
    if (url.pathname === "/" && views.length === 1 && views[0] === "insights") {
      url.searchParams.delete("view");
      window.history.replaceState(window.history.state, "", url);
    }
  }, []);
  // During maintenance, covering Home must still work without a database write.
  const [localPrivacy, setLocalPrivacy] = useState<boolean>();
  const covered = page === "Home" && (localPrivacy ?? b.profile?.private);
  function setPrivacy(hidden: boolean) {
    if (control.maintenance && !control.elevated) {
      setLocalPrivacy(hidden);
      return;
    }
    setLocalPrivacy(undefined);
    update((n) => (n.profile.private = hidden));
  }
  const [period, periodSet] = useState(0),
    [anchor, anchorSet] = useState(() => dayKey(new Date())),
    [heights, stretch] = useState<any>({});
  const [future, redo] = useState<any[]>([]),
    [tour, guide] = useState(-1);
  const [visit, renew] = useState(0);
  const [entry, view] = useState("Plan"),
    [clock, refresh] = useState(0);
  const resumeKey = "veylo.last." + storageId;
  const [resume, resumeSet] = useState(sessionStorage.getItem(resumeKey));
  function plan(d: string, v = "Plan") {
    renew((i) => i + 1);
    anchorSet(d);
    view(v);
    nav("Daily planner");
  }
  const role = combination(
    b.profile,
    b.items.some((r: any) => r.type === "Ticket" && !r.archived),
  );
  const it = role.visible("Tickets");
  const ticketPage = page === "Tickets";
  const [queue, setQueue] = useState<Queue>("All tickets");
  const suggested = role.categories.filter(
    ([name]) =>
      !b.groups.some(
        (g: any) =>
          g.template === name ||
          g.name.trim().toLowerCase() === name.toLowerCase(),
      ),
  );
  const pageName = page === role.space ? role.shortcut : page;
  function quick() {
    if (ticketPage) {
      edit();
      return;
    }
    edit({
      title: "",
      date: page === "Daily planner" ? anchor : today,
      type: "Task",
      priority: 2,
      status: 0,
      group: "auto",
      owner: "Me",
      space: ["Personal", "Work", "College"].includes(page) ? page : role.space,
    });
  }
  useEffect(() => {
    if (page === "Daily planner") {
      resumeSet(anchor);
      sessionStorage.setItem(resumeKey, anchor);
    }
  }, [page, anchor]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      dark(
        b.profile?.theme === "dark" ||
          ((b.profile?.theme || "system") === "system" && media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [b.profile?.theme]);
  useEffect(() => {
    const t = setInterval(() => refresh((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (!b.profile || covered || dialog || tour >= 0 || !e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === "n") {
        e.preventDefault();
        quick();
      }
      if (e.key === "h") nav("Home");
      if (e.key === "t") plan(today);
    }
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  });
  const today = dayKey(new Date());
  const timerKey="veylo.timer."+storageId;
  const [initialTimer]=useState(()=>{
    try { return recoverFocusTimer(sessionStorage.getItem(timerKey), Date.now()); }
    catch { return recoverFocusTimer(null, Date.now()); }
  })
  const [duration, setDuration] = useState(initialTimer.duration),
    [focus, setFocus] = useState(initialTimer.focus),
    [left, tick] = useState(initialTimer.left),
    [stop, run] = useState(initialTimer.stop),
    [timerRecoverable, timerStored] = useState(true);
  useEffect(()=>{
    try {
      if(stop||left!==duration*60)sessionStorage.setItem(timerKey,JSON.stringify({duration,focus,left,stop}))
      else sessionStorage.removeItem(timerKey)
      timerStored(true);
    } catch {
      timerStored(false);
    }
  },[duration,focus,stop,left]);
  const readyForSwitch=["Cloud ready","Saved"].includes(sync)&&!stop&&!control.maintenance&&!control.suspended
  useEffect(()=>{
    if(readyForSwitch && b.profile)remember(list=>recentBoards(list,space,b.name))
  },[readyForSwitch,space,b.name,!!b.profile])
  const recentSpaces=recent.filter(s=>s.id!==space)
  const visitSpace=(id:string)=>{if(readyForSwitch&&recentSpaces.some(x=>x.id===id))switchSpace(id)}
  const lockedTask = focusTaskLocked({ duration, focus, left, stop });
  function pin(task: number) {
    if (!lockedTask) setFocus(task);
  }
  function toggleFocus() {
    if (stop) {
      // The last rendered second can be stale after a throttled background tab.
      const seconds = remainingFocusSeconds(stop, duration, Date.now());
      tick(seconds);
      if (seconds) run(0);
      // A timer already due must finish through the guarded completion path.
    } else if (left > 0) run(Date.now() + left * 1000);
  }
  const timer = { duration, setDuration, focus, pin, left, tick, stop, run,
    toggleFocus, lockedTask, recoverable: timerRecoverable, breakKey: "veylo.break."+storageId };
  useEffect(() => {
    if (!stop || sync==="Connecting…" || sync==="Draft needs recovery" || !b.profile) return;
    const finish = () => {
      const seconds = remainingFocusSeconds(stop, duration, Date.now());
      tick(seconds);
      if (seconds || control.suspended || (control.maintenance&&!control.elevated)) return;
      if (!hasFocusSession(current.current.sessions, { stop, focus, duration })) {
        update((n) => (n.sessions = [
          ...(n.sessions || []),
          { date: dayKey(new Date(stop)), minutes: duration, task: focus, at: stop },
        ]));
      }
      // A completed session may be in memory while a cloud write is pending.
      // Keep its timer receipt until the board has a durable copy.
      if (drafts.location === "memory") return;
      clearInterval(t);
      run(0);
    };
    const t = setInterval(finish, 500);
    finish();
    return () => clearInterval(t);
  }, [stop,duration,focus,sync,control.maintenance,control.elevated,control.suspended,!!b.profile]);
  const [start, end] = span(anchor, period);
  function periodGo(i: number, day = anchor) {
    periodSet(i);
    anchorSet(day);
    pick([]);
    collapse([]);
  }
  const shift = (n: number) =>
    periodGo(period, offset(anchor, n * (period === 2 ? 7 : 1), period === 3));
  const short = { month: "short", day: "numeric" } as const;
  const rangeText =
    period === 3
      ? fmt(anchor, { month: "long", year: "numeric" })
      : period === 2
        ? fmt(start, short) +
          " – " +
          fmt(offset(end, -1), { ...short, year: "numeric" })
        : fmt(anchor, { weekday: "short", ...short, year: "numeric" });
  const cloudBase=useRef<any>(null);
  const version = useRef(0),
    connected = useRef(false),
    tail = useRef(Promise.resolve()),
    drag = useRef<any>(null),
    current = useRef<any>(defaults),
    box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    async function load() {
      if(sessionStorage.getItem("veylo.terms.retry")===owner){
        void db!.rpc("veylo_terms",{policy_version:"2026-12"}).then(({error})=>{
          if(!error)sessionStorage.removeItem("veylo.terms.retry")
        })
      }
      let obj;
      try {
        obj = await readBoard(owner,space);
        version.current = obj.version;
        cloudBase.current=obj.board||null;
      } catch {
        connected.current = false;
      }
      try {
        const pending = drafts.load();
        if (pending) {
          cloudBase.current = pending.base;
          current.current = prepare(pending.board);
          set(current.current);
          connected.current = false;
          report(drafts.location === "tab" ? "Tab draft" : "Device draft");
          return;
        }
      } catch {
        report("Draft needs recovery");
        return;
      }
      if (!obj) {
        report("This device only");
        return;
      }
      try {
        const clean = prepare(obj.board);
        current.current = clean;
        set(clean);
        connected.current = true;
        report("Cloud ready");
      } catch {
        report("This device only");
      }
    }
    load();
  }, []);
  useEffect(() => {
    const editor = box.current;
    if (!editor) return;
    if (!dialog) {
      editor.close();
      return;
    }
    if (!editor.open) {
      editor.showModal();
      editor.scrollTop = 0;
    }
    return trackEditorViewport(editor);
  }, [dialog?.kind]);
  function save(next: any, undo = false) {
    if(control.suspended || (control.maintenance && !control.elevated)){report("Read-only maintenance");return;}
    const before = current.current;
    const preserve =
      before.profile !== undefined &&
      JSON.stringify(before.profile) === JSON.stringify(next.profile) &&
      before.example === next.example &&
      before.sessions?.length === next.sessions?.length;
    if (!preserve) history([]);
    if (!undo) redo([]);
    if (!undo && preserve)
      history((h) => [
        ...h.slice(-24),
        { ...before, v4: before.v4 || next.v4 },
      ]);
    set(next);
    current.current = next;
    drafts.write(next, cloudBase.current);
    if (!connected.current) {
      report(draftStatus());
      return;
    }
    report("Saving…");
    tail.current = tail.current.then(async () => {
      if (!connected.current) return;
      try {
        await writeBoard(owner, next, version.current,space);
        version.current++;
        cloudBase.current=next;
        if (current.current === next) {
          drafts.acknowledge(next);
          report("Saved");
        }
      } catch {
        connected.current = false;
        report(draftStatus());
      }
    });
  }
  function draftStatus() {
    return drafts.location === "memory" ? "Draft storage full" :
      drafts.location === "tab" ? "Tab draft" : "Device draft";
  }
  const reviewing = useRef(false);
  async function saveReviewed(snapshot: any, revision: number, merged: any) {
    if (connected.current || reviewing.current || snapshot !== current.current ||
        control.suspended || (control.maintenance && !control.elevated))
      throw Error("Review unavailable");
    // Keep the original draft and base until a conditional write succeeds.
    // Another tab or the focus timer may still change the local copy.
    reviewing.current = true;
    report("Saving…");
    try {
      const write = writeBoard(owner, merged, revision, space);
      tail.current = write.catch(() => {});
      await write;
      version.current = revision + 1;
      if (snapshot !== current.current) throw Error("Newer changes on this device");
      cloudBase.current = merged;
      connected.current = true;
      current.current = merged;
      set(merged);
      history([]);
      redo([]);
      drafts.acknowledge(snapshot);
      report("Saved");
      open(null);
    } catch {
      report(draftStatus());
      throw Error("Refresh the reviewed revision");
    } finally {
      reviewing.current = false;
    }
  }
  function update(fn: (x: any) => void, checkCapacity = false) {
    let n = structuredClone(current.current);
    fn(n);
    for (const r of [...n.items]) {
      if (
        !r.repeat ||
        !r.date ||
        r.status !== 3 ||
        r.nextId ||
        current.current.items.find((x: any) => x.id === r.id)?.status === 3
      )
        continue;
      const id = n.counter++;
      n.items.unshift({
        ...r,
        steps: r.steps?.map((x: any) => ({ ...x, done: false })),
        id,
        status: 0,
        date: offset(
          r.date,
          r.repeat === "Weekly" ? 7 : 1,
          r.repeat === "Monthly",
        ),
        archived: false,
      });
      r.nextId = id;
    }
    recordTransitions(current.current.items,n.items,Date.now(),n)
    recordInsights(current.current,n,new Date())
    if (checkCapacity && storedSize(n) > 2_000_000) {
      alert("This change would exceed the workspace limit. Free space and try again.");
      return;
    }
    save(n);
  }
  function change(id: number, v: any) {
    update((n) =>
      Object.assign(
        n.items.find((r: any) => r.id === id),
        v,
      ),
    );
  }
  const openTeams = useRef(false);
  function nav(p: string, setupTeams = false) {
    openTeams.current = setupTeams;
    go(p);
    setQueue("All tickets");
    if (p === "Tickets" || p === "Tasks") periodSet(0);
    window.scrollTo(0, 0);
    search("");
    F({});
    collapse([]);
    pick([]);
    menu(false);
  }
  const categories = new Map<string,any>(b.groups.map((g:any)=>[g.id,g]));
  const term = q.toLowerCase();
  const group = (id: string) => categories.get(id),
    tags = (r: any) =>
      Array.from(new Set([...split(r.tags), ...split(group(r.group)?.tags)])),
    automatic = (t: string) =>
      b.groups.find((g: any) =>
        split(g.keywords).some((k) =>
          t.toLowerCase().includes(k.toLowerCase()),
        ),
      ) || b.groups[0];
  const base = b.items.filter(
    (r: any) =>
      (page === "Archive" ? r.archived : !r.archived) &&
      (!["Personal", "College", "Work"].includes(page) ||
        (r.space || "Personal") === page) &&
      (page === "Starred"
        ? r.star
        : ticketPage
          ? ticketMatches(r, queue)
          : page === "Tasks"
            ? r.type === "Task"
            : page === "Assigned to me"
              ? r.owner === "Me"
              : group(page)
                ? r.group === page
                : true) &&
      (!term || [
        r.title,
        r.sub,
        r.owner,
        ...tags(r),
        group(r.group)?.name,
        b.prefix + "-" + r.id,
        r.notes,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term)) &&
      ["status", "priority", "type", "group"].every(
        (k) => !filter[k] || r[k] == filter[k],
      ),
  );
  const within = (i: number) => {
    const [a, z] = span(anchor, i);
    return base.filter((r: any) => !i || (r.date >= a && r.date < z));
  };
  const filtered = within(period);
  if (filter.sort)
    filtered.sort((a: any, z: any) =>
      filter.sort === "priority"
        ? a.priority - z.priority
        : (a.date || "z").localeCompare(z.date || "z"),
    );
  const selectedIds = new Set(picked);
  const grouped = new Map<string, any[]>();
  for (const item of filtered) {
    const key = board ? String(item.status) : item.group;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(item);
  }
  const groups = board
    ? stages.map((name, i) => ({
        name,
        id: String(i),
        color: ["#8b95a3", "#338bd3", "#a066d4", "#079876"][i],
      }))
    : b.groups.filter((g: any) => !group(page) || g.id === page);
  function edit(r?: any, g?: string) {
    open({
      kind: "item",
      value: r || {
        title: "",
        date: period || page === "Daily planner" ? anchor : today,
        space: ["Personal", "College", "Work"].includes(page)
          ? page
          : ticketPage
            ? "Work"
            : role.space,
        type: ticketPage ? "Ticket" : "Task",
        group: !board && g ? g : group(page) ? page : "auto",
        priority: 2,
        status: board && g ? +g : 0,
        owner: "Me",
        star: page === "Starred",
      },
    });
  }
  function setup(g?: any) {
    open({
      kind: "group",
      value: g || { name: "", color: tones[b.groups.length % 5] },
    });
  }
  function reorder(key: string, from: any, to: any, g?: string) {
    if (from == null || from === to) return;
    update((n) => {
      if (key === "order") n.order = sequence.slice();
      let arr = n[key],
        i = arr.findIndex((v: any) => (v.id ?? v) === from),
        j = arr.findIndex((v: any) => (v.id ?? v) === to);
      if (i < 0) return;
      let [v] = arr.splice(i, 1);
      if (g !== undefined) {
        if (board) v.status = +g;
        else v.group = g;
      }
      arr.splice(j < 0 ? arr.length : j, 0, v);
    });
    F({ ...filter, sort: "" });
  }
  const allFields = ["title", ...b.fields];
  const sequence = [
    ...(b.order || []).filter((k: string) => allFields.includes(k)),
    ...allFields.filter((k) => !b.order?.includes(k)),
  ];
  const cols = sequence.filter((k) => !b.hidden?.includes(k)),
    width = (k: string) =>
      sizes[k] ||
      b.sizes[k] ||
      (
        {
          title: 295,
          status: 142,
          priority: 108,
          owner: 138,
          date: 113,
          tags: 120,
        } as any
      )[k] ||
      140;
  const grid =
    cols
      .map((k) =>
        k === "title" && !b.sizes[k] && !sizes[k]
          ? "minmax(" + width(k) + "px,1fr)"
          : width(k) + "px",
      )
      .join(" ") + " 44px";
  function exportFile() {
    const table = [
      [
        "ID",
        "Category",
        "Subcategory",
        "Type",
        ...cols.map((k) => b.titles[k]),
        "Notes",
      ],
      ...filtered.map((r: any) => [
        b.prefix + "-" + r.id,
        group(r.group).name,
        r.sub,
        r.type,
        ...cols.map((k) =>
          k === "status"
            ? stages[r.status]
            : k === "priority"
              ? levels[r.priority]
              : k === "tags"
                ? tags(r).join(", ")
                : r[k],
        ),
        r.notes,
      ]),
    ];
    const a = document.createElement("a");
    a.download = "Veylo.csv";
    a.href = URL.createObjectURL(
      new Blob(
        [
          table
            .map((row) =>
              row
                .map(
                  (v: any) =>
                    '"' +
                    String(v ?? "")
                      .replace(/^(?=\s*[=+@-])/, "'")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.click();
  }
  const v = dialog?.value || {},
    kind = dialog?.kind,
    field = dialog?.key;
  const patch = (k: string, val: any) =>
    open({ ...dialog, value: { ...v, [k]: val } });
  const input = (name: string, k: string, type = "text", required = false) => (
    <label key={k}>
      {name}
      <input
        type={type}
        step={k==="amount"?"0.01":undefined}
        min={k === "minutes" || k==="amount" ? 0 : undefined}
        max={k === "minutes" ? 1440 : undefined}
        required={required}
        pattern={required && type === "text" ? ".*[^ ].*" : undefined}
        value={k==="sla" && /(?:Z|[+-]\d\d:\d\d)$/.test(v[k]) ? inputTime(v[k]) : v[k] ?? ""}
        onChange={(e) => patch(k, e.target.value)}
      />
    </label>
  );
  const select = (name: string, k: string, options: any[]) => (
    <label>
      {name}
      <select value={v[k] ?? ""} onChange={(e) => patch(k, e.target.value)}>
        {options.map((opt, i) => (
          <option key={i} value={Array.isArray(opt) ? opt[0] : i}>
            {Array.isArray(opt) ? opt[1] : opt}
          </option>
        ))}
      </select>
    </label>
  );
  const suggestedSla = !v.id && v.type==="Ticket" && !v.sla ? ticketRule(b,v) : null;
  const choices = b.groups.map((g: any) => [g.id, g.name]);
  function submit(e: any) {
    e.preventDefault();
    if (kind === "sync") return;
    if (kind === "item") {
      const item = {
        ...v,
        title: v.title.trim(),
        status: +v.status,
        priority: +v.priority,
        group: v.group === "auto" ? automatic(v.title).id : v.group,
      };
      if(item.module==="Grades"&&+item.points>(b.gradeScale||10)){alert("Grade points exceed the scale selected in My modules.");return}
      if(item.module==="Invoices"&&item.billingEntry&&b.items.some((x:any)=>x.id!==item.id&&x.module==="Invoices"&&!x.archived&&x.billingEntry===item.billingEntry)){
        alert("This time entry already has an invoice.");return
      }
      if(item.module==="Invoices"&&item.id&&b.items.some((x:any)=>x.module==="Payments"&&!x.archived&&x.invoiceId===item.id&&x.currency!==item.currency)){
        alert("Update the linked payments before changing the currency.");return
      }
      if(v.module==="Attendance"&&Number(v.attended)>Number(v.classes)){alert("Attended classes cannot exceed total classes.");return}
      if(item.type==="Ticket" && item.sla && item.sla!==b.items.find((row:any)=>row.id===item.id)?.sla) {
        try {
          item.sla=manualDeadline(item.sla);
        } catch (error) {
          alert((error as Error).message);
          return;
        }
      }
      if(item.module==="Payments"&&item.invoiceId&&!b.items.some((x:any)=>x.module==="Invoices"&&x.id===item.invoiceId&&x.currency===item.currency&&!x.archived)){
        alert("Choose an active invoice with the same currency.");return
      }
      if (v.id) change(v.id, item);
      else {
        update((n) => n.items.push({ ...item, id: n.counter++ }));
        if (page!=="My modules" &&
          !["Home", "Daily planner", "Personal", "College", "Work"].includes(
            page,
          )
        )
          nav(
            item.type === "Ticket"
              ? "Tickets"
              : page === "Tasks"
                ? "Tasks"
                : "All work",
          );
        if (period) periodGo(item.date ? period : 0, item.date || today);
      }
    }
    if (kind === "group")
      update((n) => {
        if (v.id) n.groups[n.groups.findIndex((g: any) => g.id === v.id)] = v;
        else n.groups.push({ ...v, id: crypto.randomUUID() });
      });
    if (kind === "layout")
      update((n) => {
        n.hidden = v.hidden;
        n.height = v.height;
        if (v.reset) {
          n.sizes = {};
          n.order = [];
          n.items.forEach((r: any) => delete r.height);
        }
      });
    if (kind === "settings") update((n) => Object.assign(n, v));
    if (kind === "column")
      update((n) => {
        let k = field || "custom" + Date.now();
        if (!field) n.fields.push(k);
        n.titles[k] = v.name;
        n.types = { ...n.types, [k]: v.format || n.types?.[k] || "text" };
        if (v.format === "dropdown")
          n.options = {
            ...n.options,
            [k]: v.choices
              .split(",")
              .map((x: string) => x.trim())
              .filter(Boolean),
          };
        if (v.width) n.sizes[k] = +v.width;
      });
    if (kind === "filter") {
      const {filterName, ...rules}=v;
      if(filterName?.trim()){
        if(b.savedFilters?.some((x:any)=>x.name===filterName.trim())&&!confirm("Replace the saved filter?"))return;
        try{
          const saved=rememberFilter(b.savedFilters||[],filterName,rules)
          update(n=>n.savedFilters=saved);
        }catch(error){alert((error as Error).message);return;}
      }
      F(rules);
      pick([]);
    }
    if (kind === "bulk") {
      update((n) => {
        for (let item of n.items)
          if (selectedIds.has(item.id))
            for (let k of ["status", "priority", "group"])
              if (v[k]) item[k] = k === "group" ? v[k] : +v[k];
      });
      pick([]);
    }
    open(null);
  }
  function move(key: string, seq: any[], id: any, d: number) {
    let target = seq[seq.indexOf(id) + d];
    if (target != null) reorder(key, id, target);
    open(null);
  }
  const arrows = (key: string, seq: any[], id: any) => (
    <div className="pair">
      {[-1, 1].map((d) => (
        <button
          type="button"
          key={d}
          disabled={seq[seq.indexOf(id) + d] == null}
          onClick={() => move(key, seq, id, d)}
        >
          {key === "items" ? (
            d < 0 ? (
              <ArrowUp />
            ) : (
              <ArrowDown />
            )
          ) : d < 0 ? (
            <ArrowLeft />
          ) : (
            <ArrowRight />
          )}
          Move{" "}
          {key === "items" ? (d < 0 ? "up" : "down") : d < 0 ? "left" : "right"}
        </button>
      ))}
    </div>
  );
  function toggle(id: number) {
    pick(
      selectedIds.has(id) ? picked.filter((i) => i !== id) : [...picked, id],
    );
  }
  const layout = () =>
    open({
      kind: "layout",
      value: { hidden: b.hidden || [], height: b.height },
    });
  if(sync==="Draft needs recovery")return <section role="alert"><p>Unable to read your device draft. Download it before recovery.</p><button onClick={()=>download("veylo-draft.json",drafts.raw() || "")}>Download draft</button><button onClick={logout}>Sign out</button></section>
  if(control.suspended) return <section className="ownerBlocked" role="alert"><h1>Workspace access suspended</h1><p>Your saved cloud workspace is unavailable. Your records have not been deleted.</p><button onClick={()=>location.reload()}>Retry</button><button onClick={logout}>Sign out</button></section>;
  if (sync === "Connecting…") return <p role="status">Opening workspace…</p>;
  if (!b.profile && sync === "This device only")
    return (
      <section role="alert">
        Could not load your workspace.
        {space&&<button onClick={()=>switchSpace("")}>Open primary workspace</button>}
        <button onClick={() => location.reload()}>Retry</button>
        <button onClick={logout}>Sign out</button>
      </section>
    );
  const profile = (
    <PageLoad key="Profile" name="Profile" saved={readyForSwitch}>
    <Profile
      {...{ b, owner, update, logout, openTeams }}
      account={() => open({ kind: "sync" })}
      replay={() => {
        nav("Home");
        guide(0);
      }}
      finish={(first: boolean) => {
        nav("Home");
        if (first) guide(0);
      }}
    />
    </PageLoad>
  );
  if (!b.profile)
    return (
      <div className={"shell onboarding " + (night ? "night" : "")}>
        {profile}
      </div>
    );
  const darkMode = b.appearance
    ? ["Charcoal", "AMOLED", "Contrast"].includes(b.appearance)
    : night;
  if (covered)
    return (
      <div
        className={"shell privacyCover" + (darkMode ? " night" : "")}
        data-tone={b.appearance}
        style={{fontSize:Math.min(22,Math.max(14,+b.fontSize||14))+"px"}}
      >
        <section className="personal" aria-labelledby="privacyTitle">
          <img src="/favicon.svg" width="40" height="40" alt="Veylo" />
          <h1 id="privacyTitle">Privacy mode</h1>
          <p>Home is hidden. Your account is still signed in.</p>
          <div className="strip">
            <button className="solid" onClick={() => setPrivacy(false)}>Reveal Home</button>
            <button onClick={() => plan(today)}>Open planner</button>
            <button onClick={logout}>Sign out</button>
          </div>
          <p role="status">{localPrivacy !== undefined ? "Privacy setting applies to this tab during maintenance." : sync}</p>
        </section>
      </div>
    );
  const done = filtered.filter((r: any) => r.status === 3).length;
  return (
    <div
      style={{"--editorWidth":Math.min(900,Math.max(455,+b.editorWidth||455))+"px","--accent":b.accent||undefined,"--accent-ink":b.accent?inkFor(b.accent):undefined,"--sideWidth":Math.min(340,Math.max(215,+b.sidebarWidth||231))+"px",fontSize:Math.min(22,Math.max(14,+b.fontSize||14))+"px"} as React.CSSProperties}
      data-custom={b.accent?"yes":undefined}
      data-tone={b.appearance} className={"shell "+(b.calm?"calm ":"")+(b.compact?"compact ":"")+ (darkMode ? "night " : "") + (mobile ? "toggle" : "")}
    >
      <Reminders {...{b,storageId,clock}} blocked={control.suspended||!available}/>
      <aside inert={sync === "Connecting…"}>
        <div className="word">
          <img src="/favicon.svg" alt="" width="35" />
          Veylo
          <button
            aria-label="Close menu"
            className="phone"
            onClick={() => menu(false)}
          >
            <X />
          </button>
        </div>
        <small>{role.heading}</small>
        {[
          ["Home", House],
          ...(it ? [["Tickets", Tickets]] : []),
          ["Daily planner", LayoutList],
          ["College", GraduationCap],
          ["Work", BriefcaseBusiness],
          ["Personal", Folder],
          ["Calendar", CalendarDays],
          ["Focus", Timer],
          ["All work", Layers3],
          ["Assigned to me", Inbox],
          ["Tasks", SquareCheckBig],
          ["Microsoft Teams", UsersRound],
          ["Starred", Star],
          ["Archive", Archive],
        ]
          .filter(
            ([key]) =>
              (key !== "Microsoft Teams" || control.flags.teams) && ([
                "Home",
                "Daily planner",
                "Tasks",
                "All work",
                "Archive",
              ].includes(String(key)) || role.visible(String(key))),
          )
          .sort(([a],[c])=>{
            const rank=(name:string)=>b.profile.sidebar?.includes(name)?b.profile.sidebar.indexOf(name):99
            return rank(String(a))-rank(String(c))
          })
          .map(([label, Icon]: any) => (
            <button
              key={label}
              className={page === label ? "on" : ""}
              onClick={() =>
                label === "Calendar" || label === "Focus"
                  ? plan(today, label)
                  : label === "Daily planner"
                    ? plan(today)
                    : nav(label)
              }
            >
              <Icon />
              {b.profile.labels?.[String(label)]||(label === role.space ? role.shortcut : label)}
              {label === "Tickets" && (
                <b aria-hidden="true" title="Open tickets">
                  {b.items.filter((r: any) => ticketMatches(r, "Open")).length}
                </b>
              )}
              {label === "All work" && (
                <b>{b.items.filter((r: any) => !r.archived).length}</b>
              )}
            </button>
          ))}
        <button className={page==="Integrations"?"on":""} onClick={()=>nav("Integrations")}><Plug/>Integrations</button>
        <button className={page==="Intelligence"?"on":""} onClick={()=>nav("Intelligence")}><Sparkles/>Intelligence</button>
        <button className={page==="My modules"?"on":""} onClick={()=>nav("My modules")}><Layers2/>My modules</button>
        <button className={page==="Security Center"?"on":""} onClick={()=>nav("Security Center")}><Shield/>Security Center</button>
        <button className={page==="Insights"?"on":""} onClick={()=>nav("Insights")}><ChartColumn/>Insights</button>
        <small>
          Categories
          <button aria-label="Add category" onClick={() => setup()}>
            <Plus />
          </button>
        </small>
        {b.groups
          .filter((g: any) => b.profile.controls?.["group:" + g.id] !== false)
          .map((g: any) => (
            <div className="side" key={g.id}>
              <button
                className={page === g.id ? "on" : ""}
                onClick={() => nav(g.id)}
              >
                <i style={{ background: g.color }} />
                {g.name}
              </button>
              <button aria-label={"Edit " + g.name} onClick={() => setup(g)}>
                <Ellipsis />
              </button>
            </div>
          ))}
        {control.flags.category_suggestions && suggested.length > 0 && (
          <details
            className="suggestions"
            key={role.heading}
            open={b.groups.length < 5 || undefined}
          >
            <summary>Suggested categories</summary>
            {suggested.map(([name, keywords], i) => (
              <button
                key={name}
                onClick={() =>
                  setup({
                    template: name,
                    name,
                    keywords,
                    color: tones[(i + 1) % tones.length],
                    tags: "",
                  })
                }
              >
                <Plus />
                {name}
              </button>
            ))}
          </details>
        )}
        <div className="bottom">
          {control.owner && <button className={page==="Owner Control Center"?"on":""} onClick={()=>nav("Owner Control Center")}><ShieldCheck/>Owner Control Center</button>}
          <button
            onClick={() => {
              nav("Home");
              guide(0);
            }}
          >
            <BookOpen />
            Quick tour
          </button>
          <button
            onClick={() => {
              update((n) => (n.profile.theme = night ? "light" : "dark"));
              localStorage.veyloTheme = night ? "day" : "night";
            }}
          >
            {night ? <Sun /> : <Moon />}
            {night ? "Light" : "Dark"} mode
          </button>
          <button
            onClick={() =>
              open({
                kind: "settings",
                value: { name: b.name, height: b.height, prefix: b.prefix },
              })
            }
          >
            <Settings2 />
            Workspace settings
          </button>
          <button className="profile" onClick={() => nav("Profile")}>
            {b.profile.photo ? (
              <img width="32" alt="" src={b.profile.photo} />
            ) : (
              <span>{b.profile.name[0].toUpperCase()}</span>
            )}
            <div>
              {b.profile.private ? "Profile" : b.profile.name}
              <p>Profile &amp; sign out</p>
            </div>
          </button>
        </div>
      </aside>
      {tour >= 0 && <PageLoad key="Tour" name="tour" saved={readyForSwitch}><Tour {...{ tour, guide, update }} /></PageLoad>}
      <nav className="dock" aria-label="Primary">
        <button onClick={() => nav("Home")}>
          <House />
          Home
        </button>
        <button onClick={() => plan(today)}>
          <LayoutList />
          Tasks
        </button>
        <button onClick={quick}>
          <Plus />
          Quick Add
        </button>
        <button onClick={() => plan(today, "Calendar")}>
          <CalendarDays />
          Calendar
        </button>
        <button onClick={() => nav("Profile")}>
          <UserRound />
          Profile
        </button>
      </nav>
      <main>
        <header>
          <Command {...{b,nav,plan,edit,today,quick,update,recentSpaces,visitSpace,readyForSwitch}} startFocus={()=>{plan(today,"Focus");if(!stop&&left>0)toggleFocus()}} blocked={!!dialog||tour>=0}/>
          <button aria-label="Toggle menu" onClick={() => menu(!mobile)}>
            <PanelLeft />
          </button>
          <span>{b.name}</span>
          <ChevronRight />
          <strong>{group(page)?.name || pageName}</strong>
          <div className="push" />
          <button
            title="Storage details"
            onClick={() => open({ kind: "sync" })}
          >
            <CloudCheck />
            {sync}
          </button>
          <button
            title="Undo"
            disabled={!past.length}
            onClick={() => {
              redo([...future, b]);
              save(past.at(-1), true);
              history(past.slice(0, -1));
            }}
          >
            <Undo2 />
          </button>
          <button
            title="Redo"
            disabled={!future.length}
            onClick={() => {
              history([...past, b]);
              save(future.at(-1), true);
              redo(future.slice(0, -1));
            }}
          >
            <Redo2 />
          </button>
          {!["Daily planner", "Home", "Profile", "Microsoft Teams", "Intelligence", "My modules", "Security Center", "Insights", "Integrations", "Owner Control Center"].includes(
            page,
          ) && (
            <button title="Download CSV" onClick={exportFile}>
              <Download />
            </button>
          )}
        </header>
        {!connected.current && drafts.location !== "device" && (
          <section className="ownerNotice" role="alert">
            {drafts.location === "tab" ? "This draft is only in this tab." : "Storage full. Your latest edits are only in memory."}
            <button onClick={() => download("veylo-device.json", JSON.stringify(b))}>Back up changes</button>
          </section>
        )}
        {page!=="Security Center"&&<SessionAlert open={()=>nav("Security Center")}/>}
        {(control.maintenance || control.announcements.length>0) && <section className="ownerNotice" aria-label="Service notices">{control.maintenance&&<p><strong>Maintenance:</strong> cloud workspace is read-only for regular users.</p>}{control.announcements.map(a=><p key={a.id}>{a.body}</p>)}</section>}
        {page==="Intelligence"?<PageLoad key="Intelligence" name="Intelligence" saved={readyForSwitch}><Intelligence {...{b,today,edit,update,plan,nav,owner,control}}/></PageLoad>:page==="My modules"?<PageLoad key="Modules" name="My modules" saved={readyForSwitch}><Modules {...{b,today,edit,update,plan,nav,owner,control,space,switchSpace}} ready={["Cloud ready","Saved"].includes(sync)&&!stop&&!control.maintenance}/></PageLoad>:page==="Security Center"?<PageLoad key="Security" name="Security Center" saved={readyForSwitch}><Security ready={["Cloud ready","Saved"].includes(sync)&&!stop&&!control.maintenance} {...{b,today,edit,update,plan,nav,owner,control,reload}}/></PageLoad>:page==="Insights"?<PageLoad key="Insights" name="Insights" saved={readyForSwitch}><Insights {...{b,today,edit,update,plan,nav,owner,control}}/></PageLoad>:page==="Integrations"?<PageLoad key="Connections" name="Integrations" saved={readyForSwitch}><Connections space={space} replace={save} enabled={["Saved","Cloud ready"].includes(sync)&&!control.maintenance&&!stop} {...{b,nav,update,today}} teams={control.flags.teams}/></PageLoad>:page === "Owner Control Center" ? <PageLoad key="OwnerCenter" name="Owner Control Center" saved={readyForSwitch}><OwnerCenter {...{control,available,reload}}/></PageLoad> : page === "Microsoft Teams" && !control.flags.teams ? <article><p>Microsoft Teams is temporarily hidden.</p></article> : page === "Microsoft Teams" ? (
          <PageLoad key="Teams" name="Microsoft Teams" saved={readyForSwitch}>
          <Teams
            key={b.profile.teamsId || publicId}
            id={b.profile.teamsId || publicId}
            settings={() => nav("Profile", true)}
          />
          </PageLoad>
        ) : page === "Home" ? (
          <Home
            hideHome={() => setPrivacy(true)}
            {...{ b, today, plan, edit, change, update, nav, quick, resume, recentSpaces, visitSpace, readyForSwitch }}
          />
        ) : page === "Profile" ? (
          profile
        ) : page === "Daily planner" ? (
          <PageLoad key="Daily" name="planner" saved={readyForSwitch}><Daily
            key={visit}
            timer={timer}
            entry={entry}
            see={view}
            {...{
              b,
              update,
              change,
              open,
              anchor,
              anchorSet,
              layout,
              setup,
              nav,
              today,
              tour,
              guide,
              edit,
            }}
          />
          </PageLoad>
        ) : (
          <article>
            <section className="hero">
              <svg
                className="waves"
                viewBox="0 0 760 160"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {Array.from({ length: 32 }, (_, i) => (
                  <path
                    key={i}
                    d={
                      "M 0 " +
                      (190 + i * 3) +
                      " Q 166 " +
                      (194 - i * 6) +
                      " 310 " +
                      (118 - i * 3) +
                      " T 570 " +
                      (80 + i * 3) +
                      " T 830 " +
                      (-110 + i * 5)
                    }
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                ))}
              </svg>
              <div className="info">
                <h1>
                  {page === "All work"
                    ? "Task planner"
                    : group(page)?.name || pageName}
                </h1>
                <div className="datebar">
                  {period > 0 && (
                    <button title="Previous period" onClick={() => shift(-1)}>
                      <ChevronLeft />
                    </button>
                  )}
                  <label className="datepick">
                    <CalendarDays />
                    {rangeText}
                    <input
                      type="date"
                      aria-label="Jump to date"
                      value={anchor}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) =>
                        e.target.value && periodGo(period || 1, e.target.value)
                      }
                    />
                  </label>
                  {period > 0 && (
                    <>
                      <button title="Next period" onClick={() => shift(1)}>
                        <ChevronRight />
                      </button>
                      <button
                        className="now"
                        onClick={() => periodGo(period, today)}
                      >
                        Today
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="meter">
                <div
                  className="ring"
                  style={{
                    background:
                      "conic-gradient(#191c22 " +
                      (done / (filtered.length || 1)) * 360 +
                      "deg,#ffffff38 0deg)",
                  }}
                >
                  <strong>
                    {Math.round((100 * done) / (filtered.length || 1))}%
                  </strong>
                </div>
                <div>
                  <b>
                    {done} / {filtered.length}
                  </b>
                  <span>Completed</span>
                </div>
              </div>
            </section>
            <div className="periods">
              {periods.map((p, i) => {
                const Icon = [
                  LayoutList,
                  Calendar,
                  CalendarRange,
                  CalendarDays,
                ][i];
                return (
                  <button
                    key={p}
                    className={period === i ? "chosen" : ""}
                    aria-pressed={period === i}
                    onClick={() => periodGo(i)}
                  >
                    <Icon />
                    {p}
                    <em>{within(i).length}</em>
                  </button>
                );
              })}
              <div className="push" />
              <button
                className="primary"
                disabled={sync === "Connecting…"}
                onClick={() => edit()}
              >
                <Plus />
                {ticketPage ? "New ticket" : "New task"}
              </button>
            </div>
            {ticketPage && (
              <div
                className="ticketQueues"
                role="group"
                aria-label="Ticket queues"
              >
                {queues.map((key) => (
                  <button
                    key={key}
                    aria-pressed={queue === key}
                    onClick={() => {
                      setQueue(key);
                      pick([]);
                      collapse([]);
                    }}
                  >
                    {key}
                  </button>
                ))}
              </div>
            )}
            <div className="tools line">
              <button
                className="border layout"
                title="Adjust rows and columns"
                onClick={layout}
              >
                <Columns3Cog />
                Layout
              </button>
              <button
                className={!board ? "active" : ""}
                onClick={() => mode(false)}
              >
                <TableProperties />
                List
              </button>
              <button
                className={board ? "active" : ""}
                onClick={() => mode(true)}
              >
                <Columns3 />
                Board
              </button>
              <div className="push" />
              <label className="search">
                <Search />
                <WorkSearch key={page} ticketPage={ticketPage} value={q}
                  apply={(next)=>{search(next);pick([])}} />
              </label>
              <button
                className="border"
                onClick={() => open({ kind: "filter", value: filter })}
              >
                <SlidersHorizontal />
                Filter{Object.values(filter).some(Boolean) ? " •" : ""}
              </button>
              <button
                className="border"
                onClick={() =>
                  F({
                    ...filter,
                    sort: !filter.sort
                      ? "priority"
                      : filter.sort === "priority"
                        ? "date"
                        : "",
                  })
                }
              >
                <ArrowUpDown />
                {filter.sort === "priority"
                  ? "Priority"
                  : filter.sort
                    ? "Due date"
                    : "Sort"}
              </button>
            </div>
            {picked.length > 0 && (
              <div className="line bulk">
                {picked.length} selected
                <button onClick={() => open({ kind: "bulk" })}>
                  Edit selected
                </button>
                <button
                  onClick={() => {
                    update((n) =>
                      n.items.forEach((r: any) => {
                        if (selectedIds.has(r.id))
                          r.archived = page !== "Archive";
                      }),
                    );
                    pick([]);
                  }}
                >
                  {page === "Archive" ? "Restore" : "Archive"}
                </button>
                <button onClick={() => pick([])}>
                  <X />
                </button>
              </div>
            )}
            {ticketPage && !filtered.length && (
              <p className="ticketEmpty" role="status">
                {b.items.some((r: any) => ticketMatches(r, "All tickets"))
                  ? "No tickets match this view."
                  : "No tickets yet. Choose New ticket to log your first request."}
              </p>
            )}
            <div className={board ? "kanban" : "list"}>
              {groups.map((g: any) => {
                const rows = grouped.get(g.id) || [],
                  rowIds = new Set(rows.map((r) => r.id)),
                  closed = fold.includes(g.id);
                if (
                  !rows.length &&
                  !board &&
                  (period !== 0 ||
                    (page !== "All work" && !group(page)) ||
                    q ||
                    Object.values(filter).some(Boolean))
                )
                  return null;
                return (
                  <section
                    key={g.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      if (drag.current?.row)
                        reorder("items", drag.current.row, undefined, g.id);
                      drag.current = null;
                    }}
                  >
                    <div className="line group">
                      <button
                        onClick={() =>
                          collapse(
                            closed
                              ? fold.filter((x) => x !== g.id)
                              : [...fold, g.id],
                          )
                        }
                      >
                        {closed ? <ChevronRight /> : <ChevronDown />}
                        <i style={{ background: g.color }} />
                        {g.name}
                        <em>{rows.length}</em>
                      </button>
                      <div className="push" />
                      <button title="Add here" onClick={() => edit(null, g.id)}>
                        <Plus />
                      </button>
                      {!board && (
                        <button title="Edit category" onClick={() => setup(g)}>
                          <Ellipsis />
                        </button>
                      )}
                    </div>
                    {!closed && (
                      <WorkRows key={JSON.stringify([page,q,queue,period,anchor,filter])}
                        rows={rows} board={board} name={g.name}
                        heights={heights} defaultHeight={b.height}
                        header={!board && (
                          <div
                            className="row head"
                            style={{ gridTemplateColumns: grid }}
                          >
                            {cols.map((k) => (
                              <div
                                key={k}
                                className={k === "title" ? "titleHead" : ""}
                                draggable={true}
                                onDragStart={() => (drag.current = { col: k })}
                                onDragEnd={() => (drag.current = null)}
                                onDrop={(e) => {
                                  e.stopPropagation();
                                  if (drag.current?.col)
                                    reorder("order", drag.current.col, k);
                                  drag.current = null;
                                }}
                              >
                                {k === "title" && (
                                  <input
                                    type="checkbox"
                                    aria-label="Select category"
                                    checked={
                                      !!rows.length &&
                                      rows.every((r: any) =>
                                        selectedIds.has(r.id),
                                      )
                                    }
                                    onChange={(e) =>
                                      pick(
                                        e.target.checked
                                          ? Array.from(
                                              new Set([
                                                ...picked,
                                                ...rows.map((r: any) => r.id),
                                              ]),
                                            )
                                          : picked.filter(
                                              (i) => !rowIds.has(i),
                                            ),
                                      )
                                    }
                                  />
                                )}
                                <button
                                  onClick={() =>
                                    open({
                                      kind: "column",
                                      key: k,
                                      value: {
                                        name: b.titles[k],
                                        width: width(k),
                                      },
                                    })
                                  }
                                >
                                  {ticketPage &&
                                  k === "title" &&
                                  b.titles[k] === "Task"
                                    ? "Ticket"
                                    : b.titles[k]}
                                </button>
                                <span
                                  className="size"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    let x = e.clientX,
                                      w = Math.round(
                                        e.currentTarget.parentElement!.getBoundingClientRect()
                                          .width,
                                      ),
                                      wide = w;
                                    document.onpointermove = (m) => {
                                      wide = Math.min(
                                        900,
                                        Math.max(
                                          k === "title" ? 210 : 85,
                                          w + m.clientX - x,
                                        ),
                                      );
                                      resize({ [k]: wide });
                                    };
                                    document.onpointerup = () => {
                                      document.onpointermove =
                                        document.onpointerup = null;
                                      update((n) => (n.sizes[k] = wide));
                                      resize({});
                                    };
                                  }}
                                />
                              </div>
                            ))}
                            <button
                              title="Add column"
                              onClick={() => open({ kind: "column" })}
                            >
                              <Plus />
                            </button>
                          </div>
                        )}>
                        {(r: any, index:number) => (
                          <div
                            key={r.id}
                            data-row-id={r.id}
                            role={!board && rows.length>100 ? "listitem" : undefined}
                            aria-posinset={!board && rows.length>100 ? index+1 : undefined}
                            aria-setsize={!board && rows.length>100 ? rows.length : undefined}
                            className={board ? "card" : "row"}
                            style={
                              board
                                ? {}
                                : {
                                    gridTemplateColumns: grid,
                                    height: +(
                                      heights[r.id] ||
                                      r.height ||
                                      b.height
                                    ),
                                  }
                            }
                            draggable
                            onDragStart={() => (drag.current = { row: r.id })}
                            onDragEnd={() => (drag.current = null)}
                            onDrop={(e) => {
                              e.stopPropagation();
                              if (drag.current?.row)
                                reorder("items", drag.current.row, r.id, g.id);
                              drag.current = null;
                            }}
                          >
                            {board ? (
                              <button onClick={() => edit(r)}>
                                <small>
                                  {b.prefix}-{r.id} · {group(r.group).name}
                                </small>
                                <strong>{r.title}</strong>
                                <span>
                                  {levels[r.priority]} ·{" "}
                                  {r.owner || "Unassigned"}
                                </span>
                              </button>
                            ) : (
                              <>
                                {cols.map((k: string) =>
                                  k === "title" ? (
                                    <div key={k} className="name">
                                      <GripVertical />
                                      <input
                                        aria-label={"Select " + r.title}
                                        type="checkbox"
                                        checked={selectedIds.has(r.id)}
                                        onChange={() => toggle(r.id)}
                                      />
                                      <button onClick={() => edit(r)}>
                                        {b.prefix}-{r.id}
                                      </button>
                                      <input
                                        key={r.title}
                                        aria-label="Edit name"
                                        defaultValue={r.title}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter")
                                            e.currentTarget.blur();
                                        }}
                                        onBlur={(e) => {
                                          let title = e.target.value.trim();
                                          if (title && title !== r.title)
                                            change(r.id, { title });
                                          else e.target.value = r.title;
                                        }}
                                      />
                                      {r.repeat && <Repeat2 />}
                                      {r.star && "★"}
                                    </div>
                                  ) : (
                                    <div key={k} className="cell">
                                      {k === "status" || k === "priority" ? (
                                        <>
                                          {k === "status" ? (
                                            badge(r.status)
                                          ) : (
                                            <span
                                              className={"level l" + r.priority}
                                            >
                                              <b /> {levels[r.priority]}
                                            </span>
                                          )}
                                          <select
                                            aria-label={b.titles[k]}
                                            value={r[k]}
                                            onChange={(e) =>
                                              change(r.id, {
                                                [k]: +e.target.value,
                                              })
                                            }
                                          >
                                            {(k === "status"
                                              ? stages
                                              : levels
                                            ).map((s, i) => (
                                              <option key={s} value={i}>
                                                {s}
                                              </option>
                                            ))}
                                          </select>
                                        </>
                                      ) : (
                                        <button onClick={() => edit(r)}>
                                          {k === "owner" && r.owner ? (
                                            <>
                                              <span
                                                className={
                                                  "avatar a" +
                                                  (r.owner.charCodeAt(0) % 4)
                                                }
                                              >
                                                {initials(r.owner)}
                                              </span>
                                              {r.owner}
                                            </>
                                          ) : k === "date" && r.date ? (
                                            <>
                                              <Calendar />
                                              {fmt(r.date, short)}
                                            </>
                                          ) : k === "tags" && tags(r).length ? (
                                            tags(r).map((t) => (
                                              <span
                                                key={t}
                                                className={
                                                  "tag a" + (t.length % 4)
                                                }
                                              >
                                                {t}
                                              </span>
                                            ))
                                          ) : (
                                            r[k] || "—"
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  ),
                                )}
                                <span
                                  className="rowGrip"
                                  title="Drag to resize this row"
                                  onPointerDown={(e) => {
                                    e.preventDefault();
                                    let y = e.clientY,
                                      h = +(r.height || b.height),
                                      height = h;
                                    document.onpointermove = (m) => {
                                      height = Math.min(
                                        250,
                                        Math.max(40, h + m.clientY - y),
                                      );
                                      stretch({ [r.id]: height });
                                    };
                                    document.onpointerup = () => {
                                      document.onpointermove =
                                        document.onpointerup = null;
                                      change(r.id, { height });
                                      stretch({});
                                    };
                                  }}
                                />
                                <button
                                  title="Open details"
                                  onClick={() => edit(r)}
                                >
                                  <Ellipsis />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </WorkRows>
                    )}
                  </section>
                );
              })}
            </div>
            {!filtered.length && (
              <div className="empty">
                <CalendarDays />
                <h3>
                  {period
                    ? "No work due this " + ["", "day", "week", "month"][period]
                    : "No matching work"}
                </h3>
                <button
                  className="border"
                  onClick={() => {
                    nav("All work");
                    periodGo(0, today);
                  }}
                >
                  Show all work
                </button>
              </div>
            )}
            {!board && (
              <button className="add" onClick={() => setup()}>
                <Plus />
                Add category
              </button>
            )}
          </article>
        )}
      </main>
      <dialog className="editor" aria-labelledby="editor-title" ref={box} onCancel={() => open(null)}>
        {dialog && (
          <form onSubmit={submit}>
            <div className="line">
              <h2 id="editor-title">
                {kind === "item"
                  ? v.id
                    ? b.prefix + "-" + v.id
                    : v.type === "Ticket"
                      ? "New ticket"
                      : "New task"
                  : kind === "group"
                    ? v.id
                      ? "Edit category"
                      : "New category"
                    : kind === "column"
                      ? field
                        ? "Edit column"
                        : "New column"
                      : kind === "layout"
                        ? "Rows & columns"
                        : kind === "filter"
                          ? "Filter work"
                          : kind === "settings"
                            ? "Workspace settings"
                            : kind === "sync"
                              ? sync
                              : "Edit selection"}
              </h2>
              <div className="push" />
              <button
                className="editorWidth"
                type="button"
                aria-label={b.editorWidth > 455 ? "Restore editor width" : "Expand editor"}
                title={b.editorWidth > 455 ? "Restore editor width" : "Expand editor"}
                onClick={() => update((n) => {
                  n.editorWidth = n.editorWidth > 455 ? 455 : 760;
                }, true)}
              >
                {b.editorWidth > 455 ? <Minimize2 /> : <Maximize2 />}
              </button>
              <button
                aria-label="Close"
                type="button"
                onClick={() => open(null)}
              >
                <X />
              </button>
            </div>
            {kind === "item" && (
              <>
                {input("Name", "title", "text", true)}
                <details><summary>Scheduling and dependencies</summary>
                  {input("Finish by","deadline","date")}
                  <label><input type="checkbox" checked={!!v.locked} onChange={e=>patch("locked",e.target.checked)}/> Lock schedule</label>
                  <label>Prerequisites<select multiple value={(v.dependencies||[]).map(String)} onChange={e=>patch("dependencies",Array.from(e.target.selectedOptions,o=>Number(o.value)))}>
                   {b.items.filter((t:any)=>!t.archived&&t.id!==v.id).map((t:any)=><option key={t.id} value={t.id}>{t.title}</option>)}
                  </select></label>
                  <button type="button" onClick={()=>patch("dependencies",[])}>Clear prerequisites</button>
                </details>
                {v.type==="Ticket"&&<details><summary>Service details</summary>
                  {input("Ticket reference","reference")}
                  {input("Reporter","reporter")}
                  {select("Severity","severity",["Unspecified","Minor","Major","Critical"])}
                  {input("SLA deadline","sla","datetime-local")}
                  {suggestedSla && <small>Automatic SLA · {suggestedSla.minutes} minutes after creation</small>}
                  <small>Enter the deadline in your device’s time zone. Changing the deadline overrides automatic rules.</small>
                  {input("Linked tasks and dependencies","links")}
                  {input("Resolution","resolution")}
                </details>}
                <ModuleFields {...{v,b,patch}}/>
                {v.module==="Grades"&&<><label>Credits<input required type="number" min="0.01" step="any" value={v.credits||""} onChange={e=>patch("credits",e.target.value)}/></label><label>Grade points<input required type="number" min="0" step="any" value={v.points||""} onChange={e=>patch("points",e.target.value)}/></label></>}
                {v.module==="Attendance"&&["attended","classes"].map(k=><label key={k}>{k==="classes"?"Total classes":"Classes attended"}<input required type="number" min={k==="classes"?1:0} value={v[k]||""} onChange={e=>patch(k,e.target.value)}/></label>)}
                {["Expenses","Payments","Budgets","Invoices","Revenue"].includes(v.module)&&input("Amount (same currency per module)","amount","number",true)}
                {select(
                  "Space",
                  "space",
                  ["Personal", "College", "Work"].map((x) => [x, x]),
                )}
                <div className="pair">
                  {select("Type", "type", [
                    ["Ticket", "Ticket"],
                    ["Task", "Task"],
                  ])}
                  {select("Category", "group", [
                    ["auto", "Auto by keyword"],
                    ...choices,
                  ])}
                </div>
                {v.group === "auto" && (
                  <small>
                    Destination · {automatic(v.title).name} (first category if
                    unmatched)
                  </small>
                )}
                <div className="pair">
                  {input("Subcategory", "sub")}
                  {input("Labels, comma separated", "tags")}
                </div>
                <div className="pair">
                  {select("Status", "status", stages)}
                  {select("Priority", "priority", levels)}
                </div>
                <div className="pair">
                  {input("Assignee", "owner")}
                  {input("Due date", "date", "date", !!v.repeat)}
                </div>
                <div className="pair">
                  {input("Start time", "time", "time")}
                  {input("Minutes", "minutes", "number")}
                </div>
                <div className="pair">
                  {select("Repeat", "repeat", [
                    ["", "Never"],
                    ...periods.slice(1).map((p) => [p, p]),
                  ])}
                  <label>
                    Row height · {v.height || b.height}px
                    <input
                      type="range"
                      min="40"
                      max="250"
                      value={v.height || b.height}
                      onChange={(e) => patch("height", +e.target.value)}
                    />
                  </label>
                </div>
                {v.repeat && (
                  <small>
                    Mark this item done to create the next occurrence from its
                    due date.
                  </small>
                )}
                {b.fields
                  .filter((x: string) => x.startsWith("custom"))
                  .map((k: string) =>
                    b.types?.[k] === "dropdown" ? (
                      <div key={k}>
                        {select(
                          b.titles[k],
                          k,
                          ["", ...(b.options?.[k] || [])].map((x) => [x, x]),
                        )}
                      </div>
                    ) : b.types?.[k] === "checkbox" ? (
                      <label key={k}>
                        <input
                          type="checkbox"
                          checked={v[k] === "yes"}
                          onChange={(e) =>
                            patch(k, e.target.checked ? "yes" : "")
                          }
                        />
                        {b.titles[k]}
                      </label>
                    ) : (
                      input(b.titles[k], k, b.types?.[k] || "text")
                    ),
                  )}
                <label>
                  Notes
                  <textarea
                    value={v.notes || ""}
                    onChange={(e) => patch("notes", e.target.value)}
                  />
                </label>
                <div className="pair">
                  <button type="button" onClick={() => patch("star", !v.star)}>
                    <Star />
                    {v.star ? "Unstar" : "Star"}
                  </button>
                  {v.id && (
                    <button
                      type="button"
                      onClick={() => {
                        change(v.id, { archived: !v.archived });
                        open(null);
                      }}
                    >
                      <Archive />
                      {v.archived ? "Restore" : "Archive"}
                    </button>
                  )}
                </div>
                {v.id &&
                  arrows(
                    "items",
                    filtered
                      .filter((r: any) => r.group === v.group)
                      .map((r: any) => r.id),
                    v.id,
                  )}
              </>
            )}
            {kind === "group" && (
              <>
                {input("Category name", "name", "text", true)}
                {input("Auto-file keywords, comma separated", "keywords")}
                {input("Labels inherited by every item", "tags")}
                {input("Color", "color", "color")}
                {v.id &&
                  b.groups.length > 1 &&
                  !b.items.some((r: any) => r.group === v.id) && (
                    <button
                      type="button"
                      onClick={() => {
                        update(
                          (n) =>
                            (n.groups = n.groups.filter(
                              (g: any) => g.id !== v.id,
                            )),
                        );
                        nav("All work");
                        open(null);
                      }}
                    >
                      Remove empty category
                    </button>
                  )}
              </>
            )}
            {kind === "layout" && (
              <>
                <label>
                  Default row height · {v.height}px
                  <input
                    type="range"
                    min="40"
                    max="160"
                    value={v.height}
                    onChange={(e) => patch("height", +e.target.value)}
                  />
                </label>
                <strong>Visible columns</strong>
                <div className="options">
                  {sequence.map((k) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        disabled={k === "title"}
                        checked={!v.hidden.includes(k)}
                        onChange={(e) =>
                          patch(
                            "hidden",
                            e.target.checked
                              ? v.hidden.filter((s: string) => s !== k)
                              : [...v.hidden, k],
                          )
                        }
                      />
                      {b.titles[k]}
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  className="border"
                  onClick={() => open({ kind: "column" })}
                >
                  <Plus />
                  New column
                </button>
                <button
                  type="button"
                  onClick={() =>
                    open({
                      kind: "layout",
                      value: { hidden: [], height: 54, reset: true },
                    })
                  }
                >
                  {v.reset ? "Save to apply reset" : "Reset order and sizes"}
                </button>
              </>
            )}
            {kind === "settings" && (
              <>
                {input("Workspace name", "name", "text", true)}
                {input("Ticket prefix", "prefix", "text", true)}
                {select("Row spacing", "height", [
                  [42, "Compact"],
                  [54, "Standard"],
                  [70, "Spacious"],
                ])}
                <p>
                  Drag rows and columns to reorder them. Drag column edges to
                  resize. On mobile, open a ticket ID or column heading to move
                  it.
                </p>
                {!!b.recovered?.length && (
                  <button
                    type="button"
                    onClick={() => {
                      update((n) => {
                        for (const g of n.legacyGroups)
                          if (!n.groups.some((x: any) => x.id === g.id))
                            n.groups.push(g);
                        n.items.push(...n.recovered);
                        n.recovered = [];
                      });
                      open(null);
                    }}
                  >
                    Restore hidden starter rows ({b.recovered.length})
                  </button>
                )}
              </>
            )}
            {kind === "column" && (
              <>
                {input("Column title", "name", "text", true)}
                {(!field || field.startsWith("custom")) &&
                  select(
                    "Daily format",
                    "format",
                    [
                      "text",
                      "number",
                      "checkbox",
                      "time",
                      "date",
                      "url",
                      "progress",
                      "dropdown",
                    ].map((x) => [x, x]),
                  )}
                <div>
                  {v.format === "dropdown" &&
                    input("Choices, comma separated", "choices", "text", true)}
                </div>
                <label>
                  Width · {v.width || 140}px
                  <input
                    type="range"
                    min={field === "title" ? 210 : 85}
                    max={900}
                    value={v.width || 140}
                    onChange={(e) => patch("width", +e.target.value)}
                  />
                </label>
                {field && arrows("order", sequence, field)}
                {field?.startsWith("custom") && (
                  <button
                    type="button"
                    onClick={() => {
                      update(
                        (n) =>
                          (n.fields = n.fields.filter(
                            (k: string) => k !== field,
                          )),
                      );
                      open(null);
                    }}
                  >
                    Remove column
                  </button>
                )}
              </>
            )}
            {(kind === "filter" || kind === "bulk") && (
              <>
                {select("Status", "status", [
                  ["", kind === "bulk" ? "Keep" : "Any"],
                  ...stages.map((s, i) => [i, s]),
                ])}
                {select("Priority", "priority", [
                  ["", kind === "bulk" ? "Keep" : "Any"],
                  ...levels.map((s, i) => [i, s]),
                ])}
                {kind === "bulk" ? (
                  select("Category", "group", [["", "Keep"], ...choices])
                ) : (
                  <>
                    {select("Category","group",[["","Any"],...choices])}
                    {input("Save filter as (optional)","filterName")}
                    {b.savedFilters?.map((x:any)=><div key={x.name} className="line">
                      <button type="button" onClick={()=>open({kind:"filter",value:{...x.rules}})}>Load {x.name}</button>
                      <button type="button" onClick={()=>update(n=>n.savedFilters=n.savedFilters.filter((f:any)=>f.name!==x.name))}>Remove {x.name}</button>
                    </div>)}
                    {select("Type", "type", [
                      ["", "Any"],
                      ["Ticket", "Ticket"],
                      ["Task", "Task"],
                    ])}
                    <button
                      type="button"
                      onClick={() => {
                        F({});
                        open(null);
                      }}
                    >
                      Clear filters
                    </button>
                  </>
                )}
              </>
            )}
            {kind === "sync" ? (
              <>
                <p>
                  {connected.current
                    ? "Your private workspace saves to its own database."
                    : drafts.location === "memory"
                      ? "Storage is full. Download the draft now, before leaving or refreshing this page."
                      : drafts.location === "tab"
                        ? "Another draft or a storage limit prevents saving on this device. Download this tab’s copy before closing it."
                        : "Changes are waiting on this device. Download the full draft before switching devices."}
                </p>
                {!connected.current && (
                  <DraftReview
                    owner={owner}
                    space={space}
                    device={b}
                    base={cloudBase.current}
                    hasCloudHistory={version.current > 0}
                    readOnly={control.maintenance && !control.elevated}
                    save={saveReviewed}
                  />
                )}
                <button type="button" onClick={logout}>
                  Sign out
                </button>
              </>
            ) : (
              <button className="primary">
                <Check />
                {kind === "item" && !v.id ? "Create" : "Save"}
              </button>
            )}
          </form>
        )}
      </dialog>
    </div>
  );
}
