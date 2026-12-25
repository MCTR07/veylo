import {useEffect,useRef,useState} from "react"
import {callback,publicId} from "./Teams"
import {pull,services,isGoogle,type Service} from "./providers"
import {append,clean,csv,ics,readCSV,readICS,type Draft} from "./exchange"
import "./studio.css"
const googleId=import.meta.env.VITE_GOOGLE_CLIENT_ID
function download(name:string,s:string){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([s],{type:"text/plain;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export default function Connections({b,today,update,nav,teams}:any){
 const [service,choose]=useState<Service>("Outlook Calendar"),[rows,preview]=useState<Draft[]>([]),[picked,pick]=useState<number[]>([]),[message,say]=useState(""),[busy,wait]=useState(false)
 const [ready,setReady]=useState(false),[last,stamp]=useState("")
 const client=useRef<any>(null),abort=useRef(new AbortController())
 const google=isGoogle(service),id=google?googleId:b.profile.teamsId||publicId
 const active=b.items.filter((r:any)=>!r.archived)
 function reset(){abort.current.abort();abort.current=new AbortController();preview([]);pick([]);stamp("");say("");wait(false);void client.current?.clearCache?.()}
 useEffect(()=>{
 let alive=true;abort.current=new AbortController()
 setReady(false);client.current=null
 if(id&&google){
 const script=document.createElement("script");script.src="https://accounts.google.com/gsi/client"
 script.onload=()=>{if(alive)setReady(true)};script.onerror=()=>say("Google authorization could not load.")
 document.head.append(script);return()=>{alive=false;script.remove();abort.current.abort()}
 }
 if(id)import("@azure/msal-browser").then(async ({PublicClientApplication})=>{
 const app=new PublicClientApplication({auth:{clientId:id,authority:"https://login.microsoftonline.com/organizations",redirectUri:callback},cache:{cacheLocation:"memoryStorage"}})
 await app.initialize();if(alive){client.current=app;setReady(true)}
 }).catch(()=>say("Check your Microsoft registration."))
 return()=>{alive=false;abort.current.abort();void client.current?.clearCache?.()}
 },[google,id])
 function stage(list:Draft[]){
 const unique=clean(list,b.items);preview(unique);pick([]);say(unique.length+" new · "+(list.length-unique.length)+" duplicates skipped")
 }
 async function connect(){
 const signal=abort.current.signal
 wait(true);say("");preview([]);pick([])
 try{
 const scope=services[service][0]
 const token=google?await new Promise<string>((resolve,reject)=>(window as any).google.accounts.oauth2.initTokenClient({client_id:id,scope:"https://www.googleapis.com/auth/"+scope,include_granted_scopes:false,callback:(r:any)=>r.access_token?resolve(r.access_token):reject(),error_callback:reject}).requestAccessToken()):(await client.current.loginPopup({scopes:["https://graph.microsoft.com/"+scope],prompt:"select_account"})).accessToken
 if(signal.aborted)return
 const list=await pull(service,token,signal,today)
 if(!signal.aborted){stage(list);stamp(new Date().toLocaleString())}
 }catch{if(!signal.aborted)say("Import unavailable. Check popup access, consent and account permissions, then retry.")}
 finally{if(!signal.aborted)wait(false)}
 }
 return <article className="studio"><h1>Integrations</h1>
 <section><h2>Bring work into your planner</h2>
 <p>One-time, read-only imports. Review the first page of results before saving. Calendar imports cover the next 30 days. Undated items default to today.</p>
 <label>Service<select value={service} disabled={busy} onChange={e=>{reset();choose(e.target.value as Service)}}>{Object.keys(services).map(k=><option key={k}>{k}</option>)}</select></label>
 <p>Requested permission · {services[service][0]}<br/>{last?"Last read · "+last:id?"Ready for authorization":"Setup required"}</p>
 <div className="actions">{id?<button disabled={!ready||busy} onClick={connect}>{busy?"Reading…":last?"Refresh import":"Connect and review"}</button>:google?<span>Google Workspace authorization is not configured.</span>:<button onClick={()=>nav("Profile")}>Set up Microsoft in Profile</button>}
 <button onClick={reset}>Clear session</button>{teams&&<button onClick={()=>nav("Microsoft Teams")}>Open Teams</button>}</div>
 <p>Clearing the session removes previews. Manage consent at <a href={google?"https://myaccount.google.com/connections":"https://myapplications.microsoft.com/"} target="_blank" rel="noreferrer">{google?"Google":"Microsoft"}</a>.</p></section>
 <section><h2>Files</h2><p>Export active tasks or save a private JSON backup. Imports copy tasks into your first category. They never replace settings or delete existing records.</p>
 <div className="actions"><button onClick={()=>download("veylo.csv",csv(active))}>Export CSV</button><button onClick={()=>download("veylo.ics",ics(active,b.prefix.replace(/[^a-z0-9]/gi,"")))}>Export ICS</button><button onClick={()=>download("veylo.json",JSON.stringify(b))}>Backup JSON</button></div>
 <label>Import CSV, JSON or ICS<input type="file" disabled={busy} accept=".csv,.json,.ics" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return;e.target.value="";reset()
 try{if(f.size>2000000)throw Error()
 const raw=await f.text()
 stage(/\.ics$/i.test(f.name)?readICS(raw):/\.csv$/i.test(f.name)?readCSV(raw,today):JSON.parse(raw).items.filter((r:any)=>!r.archived).map((r:any)=>({title:String(r.title||""),date:r.date||today,time:String(r.time||""),notes:String(r.notes||""),type:r.type==="Ticket"?"Ticket":"Task",priority:[0,1,2,3].includes(r.priority)?r.priority:2,status:[0,1,2,3].includes(r.status)?r.status:0})))
 }catch{say("Check file format and size (2 MB maximum). Use Title and ISO dates in CSV, individual local or UTC events in ICS.")}}}/></label></section>
 <p role="status">{message}</p>
 {!!rows.length&&<section><h2>Review import</h2><div className="actions"><button onClick={()=>pick(rows.map((_,i)=>i))}>Select all</button><button onClick={()=>pick([])}>Clear selection</button></div>
 {rows.map((r,i)=><label className="choice" key={i}><input type="checkbox" checked={picked.includes(i)} onChange={e=>pick(e.target.checked?[...picked,i]:picked.filter(x=>x!==i))}/><span>{r.title} · {r.date} {r.time}<br/>{r.notes}</span></label>)}
 <button disabled={!picked.length} onClick={()=>{
 const list=rows.filter((_,i)=>picked.includes(i))
 const copy=structuredClone(b);append(copy,list)
 if(new Blob([JSON.stringify(copy)]).size>1750000){say("Workspace too large. Select fewer items.");return}
 update((n:any)=>append(n,list));preview([]);pick([]);say("Added to your planner. Check cloud status above.")
 }}>Import selected ({picked.length})</button></section>}</article>
}
