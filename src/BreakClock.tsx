import {useEffect,useState} from "react"
export default function BreakClock(){
 const [limit,mode]=useState(0),[elapsed,set]=useState(0),[started,start]=useState(0)
 useEffect(()=>{
 if(!started)return
 const id=setInterval(()=>{
 const value=Math.floor((Date.now()-started)/1000)
 if(limit&&value>=limit){set(limit);start(0)}else set(value)
 },250)
 return()=>clearInterval(id)
 },[started,limit])
 const seconds=limit?limit-elapsed:elapsed
 return <details><summary>Break timer & stopwatch</summary>
 <p>Separate from focus statistics. Keep this view open.</p>
 <div className="strip">{[0,300,900].map(n=><button key={n} aria-pressed={n===limit} onClick={()=>{mode(n);set(0);start(0)}}>{n?n/60+" min break":"Stopwatch"}</button>)}</div>
 <p role="timer">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</p>
 <div className="strip"><button disabled={!!limit&&!seconds} onClick={()=>start(started?0:Date.now()-elapsed*1000)}>{started?"Pause clock":"Start clock"}</button><button onClick={()=>{set(0);start(0)}}>Reset clock</button></div>
 </details>
}
