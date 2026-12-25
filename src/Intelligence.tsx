import {useState} from "react"
import {capture,suggest} from "./suggest"
import {validDay} from "./exchange"
import "./studio.css"
export default function Intelligence({b,today,edit,update,plan}:any){
 const [day,setDay]=useState(today),[raw,write]=useState(""),[error,say]=useState(""),[rest,pause]=useState(5)
 const {slots,minutes,capacity,work}=suggest(b.items,b.profile,day,new Date(),rest)
 const pending=b.items.filter((r:any)=>!r.archived&&r.status!==3)
 const late=pending.filter((r:any)=>r.date&&r.date<today)
 return <article className="studio"><h1>Veylo Intelligence</h1>
 <p>Local planning tools · No AI provider connected. Your text stays on this device until you save a task.</p>
 <section><h2>Quick capture</h2><form onSubmit={e=>{
 e.preventDefault()
 try{const draft=capture(raw,today)
 if(!draft.title||!validDay(draft.date))throw Error()
 say("");edit({...draft,type:"Task",group:"auto",owner:"Me",status:0})
 }catch{say("Include a title, a valid date and a time like 10 AM.")}}}>
 <label>Describe a task<input required maxLength={500} value={raw} onChange={e=>write(e.target.value)} placeholder="Review proposal tomorrow at 10 AM for 45 minutes"/></label>
 <button type="submit">Review task</button>{error&&<span role="alert">{error}</span>}</form></section>
 <section><h2>Find time for your tasks</h2>
 <div className="actions"><label>Planning date<input type="date" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></label>
 <label>Break between tasks<select value={rest} onChange={e=>pause(+e.target.value)}>{[0,5,10,15,30].map(n=><option key={n} value={n}>{n} min</option>)}</select></label></div>
 <p>{minutes} min planned · {capacity} min working time. {minutes>capacity?"Work exceeds your budget.":""}</p>
 <p>Uses daytime hours from Profile and a 30-minute estimate when missing. Scheduled items stay fixed. Only tasks already in Veylo are considered.</p>
 {!work&&<p>Outside your working days.</p>}
 {slots.map(r=><div key={r.id} className="actions"><strong>{r.time||"No slot"}</strong><span>{r.title}</span>
 <button onClick={()=>edit(r)}>Review</button><button onClick={()=>update((n:any)=>n.items.find((x:any)=>x.id===r.id).locked=true)}>Lock</button></div>)}
 {!slots.length&&<p>No unscheduled tasks to place.</p>}
 {pending.filter((r:any)=>r.locked&&r.date===day).map((r:any)=><button key={r.id} onClick={()=>update((n:any)=>n.items.find((x:any)=>x.id===r.id).locked=false)}>Unlock {r.title}</button>)}
 <div className="actions"><button disabled={!slots.some(r=>r.time)} onClick={()=>update((n:any)=>{for(const r of slots)if(r.time)n.items.find((x:any)=>x.id===r.id).time=r.time})}>Apply suggested times</button><button onClick={()=>plan(day)}>Open planner</button></div></section>
 <section><h2>Carry forward</h2><p>{late.length} unfinished from earlier days. Choose individually to review a new date.</p>
 {late.map((r:any)=><button key={r.id} disabled={r.locked} onClick={()=>edit({...r,date:day,time:""})}>{r.date} · {r.title}</button>)}</section></article>
}
