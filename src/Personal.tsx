import { publicId, callback } from "./Teams";
import { combination, switches, workspace, professions } from "./workspace";
import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Plus,
  Settings2,
  ArrowUp,
  ArrowDown,
  Timer,
  Check,
} from "lucide-react";
import { greeting, budgetFor } from "./dailyModel";
import { db } from "./client";
type Row = Record<string, any>;
const widgets = [
  "Priorities",
  "This week",
  "Deadlines",
  "Quick notes",
  "Briefing",
  "Evening review",
  "Activity",
  "Spaces",
  "Goals","Meetings","This month","Habit progress","Imports","Recently opened",
];
function customize(p: Row, set: (x: Row) => void) {
  const chosen: string[] = p.widgets || widgets.slice(0, 4);
  return (
    <details>
      <summary>Home widgets</summary>
      <div className="strip">
        <button type="button" onClick={()=>{
          const name=prompt("Name this Home layout")?.trim().slice(0,40)
          if(!name)return
          const layouts=(p.layouts||[]).filter((l:Row)=>l.name!==name)
          if(layouts.length>=12)return alert("Remove a saved layout before adding another.")
          set({...p,layouts:[...layouts,{name,widgets:chosen,wide:p.wide||{}}]})
        }}>Save layout</button>
        <button type="button" onClick={()=>set({...p,widgets:widgets.slice(0,4),wide:{}})}>Reset layout</button>
      </div>
      {(p.layouts||[]).map((l:Row)=><div className="strip" key={l.name}>
        <button type="button" onClick={()=>set({...p,widgets:l.widgets,wide:l.wide})}>Load {l.name}</button>
        <button type="button" onClick={()=>set({...p,layouts:p.layouts.filter((v:Row)=>v.name!==l.name)})}>Remove {l.name}</button>
      </div>)}
      {[...chosen, ...widgets.filter((x) => !chosen.includes(x))].map(
        (x, i) => {
          function move(j: number) {
            let next = chosen.slice();
            next.splice(i, 1);
            next.splice(j, 0, x);
            set({ ...p, widgets: next });
          }
          return (
            <div key={x} className="line">
              <label>
                <input
                  type="checkbox"
                  checked={chosen.includes(x)}
                  onChange={() =>
                    set({
                      ...p,
                      widgets: chosen.includes(x)
                        ? chosen.filter((k) => k !== x)
                        : [...chosen, x],
                    })
                  }
                />
                {x}
              </label>
              {i < chosen.length && (
                <>
                  <button
                    type="button"
                    aria-label={"Raise " + x}
                    disabled={!i}
                    onClick={() => move(i - 1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    aria-label={"Lower " + x}
                    disabled={i === chosen.length - 1}
                    onClick={() => move(i + 1)}
                  >
                    <ArrowDown />
                  </button>
                </>
              )}
            </div>
          );
        },
      )}
    </details>
  );
}
function avatar(file: File, set: (s: string) => void) {
  if (
    file.size > 5000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    return alert("Use a JPG, PNG or WebP under 5 MB.");
  const img = new Image();
  img.src = URL.createObjectURL(file);
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const side = Math.min(img.width, img.height);
    c.getContext("2d")!.drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      128,
      128,
    );
    URL.revokeObjectURL(img.src);
    set(c.toDataURL("image/jpeg", 0.82));
  };
  img.onerror = () => {
    URL.revokeObjectURL(img.src);
    alert("Choose a valid image.");
  };
}
export function Profile({
  b,
  update,
  logout,
  replay,
  account,
  owner,
  finish,
}: any) {
  const [p, set] = useState<Row>(
    b.profile || { theme: "system", days: [1, 2, 3, 4, 5] },
  );
  const first = !b.profile;
  const sidebar:string[]=p.sidebar||["Home","Tickets","Daily planner","College","Work","Personal","Calendar","Focus","All work","Assigned to me","Tasks","Microsoft Teams","Starred","Archive"]
  function moveSidebar(i:number,by:number){
    const copy=[...sidebar]
    copy.splice(i+by,0,...copy.splice(i,1));set({...p,sidebar:copy})
  }
  const hasTickets = b.items.some(
    (r: Row) => r.type === "Ticket" && !r.archived,
  );
  const mix = combination(p, hasTickets);
  const available = mix.templates.filter(
    ([k]) =>
      !b.groups.some(
        (g: Row) =>
          g.template === k || g.name.trim().toLowerCase() === k.toLowerCase(),
      ),
  );
  function toggle(key: string, checked: boolean) {
    set({ ...p, controls: { ...p.controls, [key]: checked } });
  }
  function changeProfession(next: string) {
    set({
      ...p,
      profession: next,
      additionalRoles: (p.additionalRoles || []).filter(
        (x: string) => x !== next,
      ),
    });
  }
  function field(k: string, l: string, t: string | string[] = "text") {
    const props = {
      value: p[k] || "",
      onChange: (e: any) =>
        k === "profession"
          ? changeProfession(e.target.value)
          : set({ ...p, [k]: e.target.value }),
    };
    return (
      <label>
        {l}
        {typeof t === "string" ? (
          <input
            {...props}
            type={t}
            maxLength={50}
            required={k === "name"}
            pattern={k === "name" ? ".*[^ ].*" : undefined}
          />
        ) : (
          <select {...props}>
            {k !== "theme" && <option value="">Skip</option>}
            {t.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
      </label>
    );
  }
  async function remove() {
    if (
      prompt(
        "Permanently delete your account and all its data? Type DELETE to confirm.",
      ) !== "DELETE"
    )
      return;
    const { error } = await db!.rpc("veylo_delete_self", {
      confirmation: "DELETE",
    });
    if (error)
      return alert(
        "Deletion did not complete. Sign out and sign back in within five minutes before trying again.",
      );
    for(const store of [localStorage,sessionStorage])for(const key of Object.keys(store)){
      if(["draft","last","timer"].some(part=>key.startsWith("veylo."+part+"."+owner)))store.removeItem(key)
    }
    await logout();
  }
  return (
    <article className="personal settings41">
      <small>VEYLO　 /　 {first ? "WELCOME" : "PREFERENCES"}</small>
      <h1>{first ? "Make it yours." : "Your profile"}</h1>
      {first && <p>What should we call you? Everything else is optional.</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!p.name?.trim()) return;
          update((n: Row) => {
            n.profile = { ...p, name: p.name.trim() };
            n.v4 = true;
          });
          finish(first);
        }}
      >
        {field("name", "Preferred name")}
        {field("profession", "Profession", [...professions,...(p.customProfessions||[])])}
        {!first&&<details><summary>Profession and sidebar</summary>
        <button type="button" onClick={()=>{
          const name=prompt("Custom profession")?.trim().slice(0,50)
          if(name&&!professions.includes(name)&&!["__proto__","constructor","prototype"].includes(name))set({...p,profession:name,workspaceLabel:name,customProfessions:[...new Set([...(p.customProfessions||[]),name])]})
        }}>Add custom profession</button>
        <p>Rename and reorder the main navigation. Choose optional modules in My modules.</p>
        {sidebar.map((name,i)=><div key={name} className="strip">
          <label>{name}<input maxLength={32} value={p.labels?.[name]||""} placeholder={name} onChange={e=>set({...p,labels:{...p.labels,[name]:e.target.value}})}/></label>
          <button type="button" aria-label={"Move "+name+" up"} disabled={!i} onClick={()=>moveSidebar(i,-1)}>↑</button>
          <button type="button" aria-label={"Move "+name+" down"} disabled={i===sidebar.length-1} onClick={()=>moveSidebar(i,1)}>↓</button>
        </div>)}
        <button type="button" onClick={()=>set({...p,sidebar:undefined,labels:undefined})}>Reset sidebar</button></details>}
        <div className="mix">
          <div className="rolePreview" aria-live="polite">
            <strong>{mix.heading}</strong>
            <p>{["Tasks", ...switches.filter(mix.visible)].join(" · ")}</p>
            <small>
              New tasks default to {mix.space}. Changing shortcuts keeps your
              saved work.
            </small>
          </div>
          <details>
            <summary>Mix professions & features</summary>
            <fieldset>
              <legend>Also use features from</legend>
              <div className="mixgrid">
                {professions
                  .filter((x) => x !== p.profession)
                  .map((x) => (
                    <label key={x}>
                      <input
                        type="checkbox"
                        checked={mix.selected.includes(x)}
                        onChange={(e) =>
                          set({
                            ...p,
                            additionalRoles: e.target.checked
                              ? [...(p.additionalRoles || []), x]
                              : (p.additionalRoles || []).filter(
                                  (r: string) => r !== x,
                                ),
                          })
                        }
                      />
                      {x}
                    </label>
                  ))}
              </div>
            </fieldset>
            {field("workspaceLabel", "Custom workspace heading")}
            <fieldset>
              <legend>Sidebar shortcuts</legend>
              <div className="mixgrid">
                {switches.map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={mix.visible(k)}
                      onChange={(e) => toggle(k, e.target.checked)}
                    />
                    {k}
                  </label>
                ))}
              </div>
              <p>
                Uncheck a shortcut to hide it. Your manual choices stay in
                effect until you reset them.
              </p>
            </fieldset>
            {!!available.length && (
              <fieldset>
                <legend>Category suggestions</legend>
                <div className="mixgrid">
                  {available.map(([k]) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={p.controls?.["category:" + k] !== false}
                        onChange={(e) =>
                          toggle("category:" + k, e.target.checked)
                        }
                      />
                      {k}
                    </label>
                  ))}
                </div>
                <p>
                  Use + in the sidebar to create your own categories. You can
                  edit any suggestion before adding it.
                </p>
              </fieldset>
            )}
            <fieldset>
              <legend>Show saved categories</legend>
              <div className="mixgrid">
                {b.groups.map((g: Row) => (
                  <label key={g.id}>
                    <input
                      type="checkbox"
                      checked={p.controls?.["group:" + g.id] !== false}
                      onChange={(e) =>
                        toggle("group:" + g.id, e.target.checked)
                      }
                    />
                    {g.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              onClick={() => set({ ...p, controls: {}, workspaceLabel: "" })}
            >
              Reset shortcuts and heading
            </button>
          </details>
        </div>
        <details open={!first || undefined}>
          <summary>Personal details & schedule</summary>
          {p.photo && (
            <>
              <img width="64" src={p.photo} alt="Profile" />
              <button type="button" onClick={() => set({ ...p, photo: "" })}>
                Remove photo
              </button>
            </>
          )}
          <label>
            Profile picture
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  avatar(f, (photo) => set((prev) => ({ ...prev, photo })));
              }}
            />
          </label>
          <div className="duo">
            {field("age", "Age group", [
              "Under 18",
              "18–24",
              "25–34",
              "35–44",
              "45–54",
              "55+",
            ])}
            {field("birthday", "Birthday", "date")}

            {field("purpose", "Main purpose", [
              "Study",
              "Work",
              "Personal",
              "Everything",
            ])}
            {field("start", "Work starts", "time")}
            {field("end", "Work ends", "time")}
          </div>
          <p>Working days</p>
          <div className="days41">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
              <button
                type="button"
                key={d}
                aria-pressed={p.days.includes(i)}
                onClick={() =>
                  set({
                    ...p,
                    days: p.days.includes(i)
                      ? p.days.filter((x: number) => x !== i)
                      : [...p.days, i],
                  })
                }
              >
                {d}
              </button>
            ))}
          </div>
        </details>
        {field("theme", "Appearance", ["system", "light", "dark"])}
        <label>
          <input
            type="checkbox"
            checked={!!p.reminders}
            onChange={(e) => set({ ...p, reminders: e.target.checked })}
          />
          Show due reminders on Home
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!p.private}
            onChange={(e) => set({ ...p, private: e.target.checked })}
          />
          Hide personal details on Home
        </label>
        {mix.visible("Microsoft Teams") && (
          <details className="teamsSetup">
            <summary>Microsoft Teams setup</summary>
            <p>
              Register Veylo as a single-page app for work or school accounts in{" "}
              <a
                target="_blank"
                rel="noreferrer"
                href="https://entra.microsoft.com/"
              >
                Microsoft Entra
              </a>
              . Use the delegated Team.ReadBasic.All permission and this
              redirect URI.
            </p>
            <code>{callback}</code>
            <label>
              Application (client) ID
              <input
                placeholder={
                  publicId ? "Use default registration" : "Public ID only"
                }
                pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
                value={p.teamsId || ""}
                onChange={(e) => set({ ...p, teamsId: e.target.value.trim() })}
              />
            </label>
            <p>
              Never enter a secret. Save your profile, then open Microsoft Teams
              in the sidebar.
            </p>
          </details>
        )}
        {customize(p, set)}
        <button className="solid">
          {first ? "Continue" : "Save profile"}
          <ArrowRight />
        </button>
      </form>
      {!first && (
        <>
          <button onClick={replay}>Replay walkthrough</button>
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(b, null, 2)], {
                  type: "application/json",
                }),
              );
              a.download = "veylo-workspace.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1500);
            }}
          >
            Export my data
          </button>
          <button onClick={account}>Account & cloud storage</button>
          <button
            onClick={async () => {
              const { error } = await db!.auth.signOut({ scope: "others" });
              alert(
                error
                  ? "Please retry."
                  : "Other sessions will sign out when their access tokens expire.",
              );
            }}
          >
            Sign out other sessions
          </button>
          <details>
            <summary>Delete account</summary>
            <p>
              Sign in again first. This permanently deletes your profile, tasks
              and notes.
            </p>
            <button onClick={remove}>Delete permanently</button>
          </details>
        </>
      )}
      <button onClick={logout}>Sign out</button>
      <a href="/policies.html" target="_blank" rel="noopener">
        Privacy & terms
      </a>
    </article>
  );
}
function stamp(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function Home({
  b,
  today,
  plan,
  edit,
  change,
  update,
  nav,
  quick,
  resume, recentSpaces, visitSpace, readyForSwitch,
}: any) {
  const p = b.profile,
    now = new Date(),
    tasks: Row[] = b.items.filter((r: Row) => !r.archived);
  const list = tasks.filter((r) => r.date === today),
    pending = list.filter((r) => r.status !== 3),
    complete = list.length - pending.length;
  const prior = tasks.filter((r) => r.status !== 3 && r.date && r.date < today);
  const due = tasks
    .filter((r) => r.status !== 3 && r.date > today)
    .sort((a, z) => a.date.localeCompare(z.date));
  const focus = (b.sessions || [])
    .filter((s: Row) => s.date === today)
    .reduce((a: number, s: Row) => a + s.minutes, 0);
  const day = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
  const week = Array.from({ length: 7 }, (_, i) =>
    day(i - ((now.getDay() + 6) % 7)),
  );
  const weekly = tasks.filter(
    (r) => r.date >= stamp(week[0]) && r.date <= stamp(week[6]),
  );
  const privacy = () => update((n: Row) => (n.profile.private = !p.private));
  const left = pending.reduce((a, r) => a + (Number(r.minutes) || 0), 0);
  const note = (key: string, placeholder: string) => (
    <textarea
      aria-label={placeholder}
      key={today + key}
      defaultValue={b[key]?.[today] || ""}
      placeholder={placeholder}
      onBlur={(e) => {
        let v = e.target.value;
        if (v !== (b[key]?.[today] || ""))
          update((n: Row) => (n[key] = { ...n[key], [today]: v }));
      }}
    />
  );
  const task = (r: Row) => (
    <div className="task41" key={r.id}>
      <button
        aria-label={"Complete " + r.title}
        onClick={() => change(r.id, { status: 3 })}
      >
        <span />
      </button>
      <button onClick={() => edit(r)}>{r.title}</button>
      <small className={r.priority === 0 ? "urgent" : ""}>
        {r.date === today
          ? ["Critical", "High", "Medium", "Low"][r.priority]
          : r.date}
      </small>
    </div>
  );
  const carry = prior.length > 0 && (
    <button
      onClick={() => {
        if (
          confirm(
            "Move all " + prior.length + " unfinished past tasks to today?",
          )
        )
          update((n: Row) =>
            n.items.forEach((r: Row) => {
              if (prior.some((x) => x.id === r.id)) r.date = today;
            }),
          );
      }}
    >
      Bring forward {prior.length} unfinished <ArrowRight />
    </button>
  );
  function widget(x: string) {
    switch (x) {
      case "Meetings":{
        const upcoming=tasks.filter(r=>r.meeting&&r.date>=today&&r.status!==3).sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||"")))
        return upcoming.length?upcoming.slice(0,4).map(task):<p>No upcoming meetings.</p>
      }
      case "This month":{
        const month=tasks.filter(r=>r.date?.startsWith(today.slice(0,7)))
        return month.length?<p>{month.filter(r=>r.status===3).length} of {month.length} scheduled items complete this month.</p>:<p>No work scheduled this month.</p>
      }
      case "Habit progress":{
        const habits=tasks.filter(r=>r.module==="Habits")
        return <button onClick={()=>nav("My modules")}>{habits.length?habits.filter(r=>r.checks?.includes(today)).length+" of "+habits.length+" checked today":"Open habits in My modules"}</button>
      }
      case "Imports":return <button onClick={()=>nav("Integrations")}>{b.syncHistory?.length?"Last import · "+new Date(b.syncHistory[0].at).toLocaleDateString():"No imports yet"}</button>
      case "Priorities":
        return (
          <>
            {pending.slice(0, 3).map(task)}
            {!pending.length && (
              <p>
                {complete
                  ? "All done for today."
                  : "Add a task to plan your day."}
              </p>
            )}
            <button onClick={() => plan(today)}>
              Open daily planner <ArrowRight />
            </button>
            {carry}
          </>
        );
      case "This week":
        return (
          <>
            <div className="days41">
              {week.map((d) => (
                <button
                  key={stamp(d)}
                  className={p.days.includes(d.getDay()) ? "working" : ""}
                  aria-pressed={stamp(d) === today}
                  onClick={() => plan(stamp(d))}
                >
                  {d.toLocaleDateString("en", { weekday: "narrow" })}
                  <strong>{d.getDate()}</strong>
                  {weekly.some((r) => r.date === stamp(d)) ? "•" : " "}
                </button>
              ))}
            </div>
            <p>
              {weekly.filter((r) => r.status === 3).length} of {weekly.length}{" "}
              completed this week
            </p>
          </>
        );
      case "Deadlines":
        return (
          <>
            {due.slice(0, 4).map(task)}
            {!due.length && <p>No upcoming deadlines.</p>}
          </>
        );
      case "Quick notes":
        return note("journal", "Write a note for today…");
      case "Evening review":
        return (
          <>
            <p>
              {complete} done · {pending.length} still open
            </p>
            {note("reviews", "What will you do differently tomorrow?")}
          </>
        );
      case "Briefing":
        return (
          <p>
            {pending.length} remaining today · {left} minutes estimated against{" "}
            {b.budget ?? budgetFor(p)} minutes available. {prior.length}{" "}
            overdue.
          </p>
        );
      case "Recently opened":
        return <div className="strip">
         {!recentSpaces.length&&<p>No other workspaces visited in this session.</p>}
         {recentSpaces.map((row:Row,i:number)=><button key={row.id} disabled={!readyForSwitch} onClick={()=>visitSpace(row.id)}>{p.private?"Workspace "+(i+1):row.name}</button>)}
         <button onClick={()=>nav("My modules")}>Manage workspaces</button>
        </div>
      case "Spaces":
        return (
          <div className="strip">
            {["Personal", "College", "Work"].map((s) => (
              <button key={s} onClick={() => nav(s)}>
                {s} ·{" "}
                {tasks.filter((r) => (r.space || "Personal") === s).length}
              </button>
            ))}
          </div>
        );
      case "Goals":
        return (
          <>
            {(b.goals || []).map((g: Row, i: number) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={g.done}
                  onChange={() =>
                    update((n: Row) => (n.goals[i].done = !g.done))
                  }
                />
                {g.title}
              </label>
            ))}
            <button
              onClick={() => {
                let title = prompt("Goal")?.trim();
                if (title)
                  update(
                    (n: Row) =>
                      (n.goals = [...(n.goals || []), { title, done: false }]),
                  );
              }}
            >
              Add goal
            </button>
          </>
        );
      case "Activity":
        return (
          <>
            <div className="heat">
              {Array.from({ length: 56 }, (_, i) => {
                const d = stamp(day(i - 55)),
                  count = tasks.filter(
                    (r) => r.date === d && r.status === 3,
                  ).length;
                return (
                  <span
                    key={d}
                    title={d + " · " + count}
                    style={{
                      opacity: count ? Math.min(1, 0.3 + count * 0.2) : 0.09,
                    }}
                  />
                );
              })}
            </div>
            <p>Completed tasks by planned date · 8 weeks</p>
          </>
        );
    }
  }
  return (
    <article className="personal home41">
      <div className="line">
        <small>
          {now
            .toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })
            .toUpperCase()}
        </small>
        <div className="push" />
        <button title="Customize Home" onClick={() => nav("Profile")}>
          <Settings2 />
        </button>
        <button
          aria-label={p.private ? "Reveal Home" : "Hide Home"}
          onClick={privacy}
        >
          {p.private ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {p.private ? (
        <h1>Privacy mode</h1>
      ) : (
        <>
          <div className="greet">
            <div>
              <h1>{greeting(now, p.name, p.birthday)}</h1>
              <p>
                {complete} completed　 /　 {pending.length} remaining　 /　{" "}
                {focus} min focused
              </p>
            </div>
            <button className="solid" onClick={quick}>
              <Plus />
              New task
            </button>
          </div>
          <div className="strip shortcuts">
            <button onClick={() => plan(resume || today)}>
              Continue · {resume || today} <ArrowRight />
            </button>
            <button onClick={() => plan(today, "Focus")}>
              <Timer />
              Focus
            </button>
          </div>
          {p.reminders && !!(pending.length + prior.length) && (
            <p role="status">
              {pending.length} due today · {prior.length} overdue
            </p>
          )}
          {b.example && (
            <form
              className="sample"
              onSubmit={(e) => {
                e.preventDefault();
                const title = String(
                  new FormData(e.currentTarget).get("title"),
                ).trim();
                if (title)
                  update((n: Row) => {
                    n.example = false;
                    n.items.push({
                      id: n.counter++,
                      group: n.groups[0].id,
                      title,
                      priority: 2,
                      status: 0,
                      type: "Task",
                      space: workspace(b.profile?.profession).space,
                      owner: "Me",
                      date: today,
                    });
                  });
              }}
            >
              <small>EXAMPLE　 /　 Medium · To do</small>
              <input
                aria-label="Example task"
                name="title"
                required
                defaultValue="Edit your first task"
              />
              <button>
                Save as task <Check />
              </button>
              <button
                type="button"
                onClick={() => update((n: Row) => (n.example = false))}
              >
                Dismiss
              </button>
            </form>
          )}
          <div className="widgets">
            {(p.widgets || widgets.slice(0, 4)).map((x: string) => (
              <section key={x} draggable onDragStart={e=>e.dataTransfer.setData("application/x-veylo-widget",x)} onDragOver={e=>e.preventDefault()} onDrop={e=>{
                  e.preventDefault()
                  const from=e.dataTransfer.getData("application/x-veylo-widget")
                  const order=[...(p.widgets||widgets.slice(0,4))]
                  if(!order.includes(from)||from===x)return
                  const a=order.indexOf(from),z=order.indexOf(x)
                  ;[order[a],order[z]]=[order[z],order[a]]
                  update((n:Row)=>n.profile.widgets=order)
                }} className={p.wide?.[x]?"wideWidget":""}>
                <h2>{x}</h2>
                <button className="widgetSizing" aria-label={"Resize "+x} aria-pressed={!!p.wide?.[x]} onClick={()=>update((n:Row)=>n.profile.wide={...n.profile.wide,[x]:!n.profile.wide?.[x]})}>{p.wide?.[x]?"Standard width":"Full width"}</button>
                {widget(x)}
              </section>
            ))}
          </div>
        </>
      )}
    </article>
  );
}
