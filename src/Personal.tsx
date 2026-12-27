import {workspace} from "./workspace";
import {ArrowRight,Eye,Plus,Settings2,Timer,Check} from "lucide-react";
import {greeting,budgetFor} from "./dailyModel";
import {widgets} from "./homeWidgets";
type Row = Record<string, any>;

function stamp(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function Home({
  hideHome,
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
        <button aria-label="Hide Home" onClick={hideHome}>
          <Eye />
        </button>
      </div>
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
            <button className="widgetSizing" aria-label={(p.wide?.[x]?"Standard width":"Full width")+" for "+x} onClick={()=>update((n:Row)=>n.profile.wide={...n.profile.wide,[x]:!n.profile.wide?.[x]})}>{p.wide?.[x]?"Standard width":"Full width"}</button>
            {widget(x)}
          </section>
        ))}
      </div>
    </article>
  );
}
