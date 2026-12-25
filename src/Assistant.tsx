import {useState,useEffect} from "react"
import {db} from "./client"
const provider=import.meta.env.VITE_AI_PROVIDER
export default function Assistant({owner}: {owner:boolean}){
 const [prompt,text]=useState(""),[mode,choose]=useState("breakdown"),[result,respond]=useState(""),[busy,wait]=useState(false),[consent,agree]=useState(false)
 const [limits,set]=useState<{daily:number;monthly:number;enabled:boolean}>()
 const [usage,meter]=useState<{daily:number;monthly:number;enabled:boolean}>()
 async function refreshUsage(){
  const {data,error}=await db!.rpc("veylo_usage")
  if(!error&&typeof data?.monthly==="number")meter(data)
 }
 useEffect(()=>{if(provider)void refreshUsage()},[])
 if(!provider)return <p>Local planning tools · AI provider not configured.</p>
 async function ask(){
 wait(true);respond("")
 try{
 const {data}=await db!.auth.getSession()
 if(!data.session)throw Error()
 const response=await fetch("/api/assist",{method:"POST",headers:{Authorization:"Bearer "+data.session.access_token,"Content-Type":"application/json"},body:JSON.stringify({prompt,mode,consent:provider}),cache:"no-store",redirect:"error"})
 if(!response.ok)throw Error()
 respond((await response.json()).answer)
 }catch{respond("Assistant unavailable. Check configuration, sign-in and usage limits.")}
 finally{wait(false);agree(false);void refreshUsage()}
 }
 async function settings(save=false){
 const {data,error}=await db!.rpc("veylo_ai_settings",save&&limits?{active:limits.enabled,daily_limit:limits.daily,monthly_limit:limits.monthly}:{})
 if(error)respond("Could not access limits. Check migration and owner verification.")
 else{void refreshUsage();set(data);respond(save?"Limits saved.":"Limits loaded.")}
 }
 return <section><h2>Ask {provider}</h2><p>Only the text below is shared. Responses are suggestions. No tasks will be changed.</p>
 {usage&&<p>UTC usage · {usage.daily} requests today · {usage.monthly} this month · {usage.enabled?"Enabled":"Disabled by owner"}</p>}
 <label>Request<select value={mode} onChange={e=>{choose(e.target.value);agree(false)}}>{["breakdown","briefing","priorities","meeting summary","weekly plan","monthly plan","evening review"].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Text to send<textarea rows={4} value={prompt} maxLength={2500} onChange={e=>{text(e.target.value);agree(false)}}/></label>
 <label className="choice"><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/>Allow this request to {provider}</label>
 <button disabled={!consent||usage?.enabled===false||busy||!prompt.trim()} onClick={ask}>{busy?"Waiting…":"Send request"}</button>
 <p role="status" style={{whiteSpace:"pre-wrap"}}>{result}</p>
 {owner&&<details><summary>Owner usage settings</summary><button onClick={()=>settings()}>Load limits</button>{limits&&<>
 <label className="choice"><input type="checkbox" checked={limits.enabled} onChange={e=>set({...limits,enabled:e.target.checked})}/>Enable AI requests</label>
 {(["daily","monthly"] as const).map(x=><label key={x}>{x} requests per account<input type="number" min={0} value={limits[x]} onChange={e=>set({...limits,[x]:+e.target.value})}/></label>)}
 <button onClick={()=>{if(confirm("Apply these limits to all accounts?"))void settings(true)}}>Save limits</button></>}</details>}</section>
}
