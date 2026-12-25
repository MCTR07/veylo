import { useEffect, useState } from "react";
import { ShieldCheck, LockKeyhole, RefreshCw } from "lucide-react";
import { db } from "./client";
import type { Announcement, Control } from "./control";
import "./owner.css";

type Account={id:string;email:string|null;created_at:string;last_sign_in_at:string|null;confirmed:boolean;owner:boolean;suspended:boolean};
type Entry={id:string;action:string;target:string;detail:{value:unknown};occurred_at:string};
type Overview={accounts:number;confirmed:number;signed_in_7d:number;workspaces:number;suspended:number;audit:Entry[];announcements:Announcement[]};
type Props={control:Control;available:boolean;reload:()=>Promise<Control|null>};
const readable=(date:string|null)=>date?new Date(date).toLocaleString():"Never";
const tabs=["Overview","Users","Controls","Announcements","Audit log"] as const;
type Tab=typeof tabs[number];
async function rpc<T>(name:string,args?:Record<string,unknown>):Promise<T>{
  const {data,error}=await db!.rpc(name,args);
  if(error)throw error;
  return data as T;
}
export function Mfa({reload,personal=false}:Pick<Props,"reload">&{personal?:boolean}){
  const [factor,setFactor]=useState("");
  const [qr,setQr]=useState("");
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function start(){
    setBusy(true);setError("");
    try{
      const result=await db!.auth.mfa.listFactors();
      if(result.error)throw result.error;
      const known=result.data.totp.find(f=>f.status==="verified");
      if(known){setFactor(known.id);return;}
      // Remove only unfinished TOTP enrollments from prior abandoned setup attempts.
      for(const f of result.data.all.filter(f=>f.factor_type==="totp"&&f.status==="unverified"&&f.friendly_name===(personal?"Veylo account":"Veylo owner"))){
        const removed=await db!.auth.mfa.unenroll({factorId:f.id});
        if(removed.error)throw removed.error;
      }
      const enrolled=await db!.auth.mfa.enroll({factorType:"totp",friendlyName:personal?"Veylo account":"Veylo owner"});
      if(enrolled.error)throw enrolled.error;
      setFactor(enrolled.data.id);
      setQr(enrolled.data.totp.qr_code);
    }catch{setError("Could not prepare authenticator. Sign in again and retry.");}
    finally{setBusy(false);}
  }
  async function verify(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError("");
    try{
      const checked=await db!.auth.mfa.challengeAndVerify({factorId:factor,code});
      if(checked.error)throw checked.error;
      const state=await reload();
      if(!state?.elevated)throw Error("MFA session not ready");
      setQr("");setCode("");
    }catch{setCode("");setError("Verification failed or the elevated session is unavailable. Try a fresh code.");}
    finally{setBusy(false);}
  }
  return <section className="ownerPanel ownerMfa">
    <LockKeyhole aria-hidden="true"/><h2>Verify your identity</h2>
    <p>{personal?"Verify a second factor for delegated tools. This does not enforce MFA on ordinary workspace access.":"Only the registered owner can open this area."} Use Google Authenticator or another compatible TOTP app. Your normal workspace remains available.</p>
    {!factor?<button disabled={busy} onClick={start}>Set up or verify authenticator</button>:<form onSubmit={verify}>
      {qr&&<><p>Scan this QR code in your authenticator app. Keep it private.</p><img className="ownerQr" src={qr} alt="Authenticator enrollment QR code"/></>}
      <label>Six-digit authenticator code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label>
      <button disabled={busy||code.length!==6}>Verify and unlock</button>
    </form>}
    {error&&<p role="alert">{error}</p>}
  </section>
}
export default function OwnerCenter({control,available,reload}:Props){
  if(!control.owner)return <section className="ownerCenter"><h1>Owner access required</h1></section>;
  return <div className="ownerCenter">
    <div className="ownerHeading"><ShieldCheck aria-hidden="true"/><div><h1>Owner Control Center</h1><p>Private administration · Sole owner</p></div></div>
    {!available?<section className="ownerPanel" role="alert">Owner authorization unavailable. <button onClick={()=>void reload()}>Retry</button></section>:!control.elevated?<Mfa reload={reload}/>:<Console {...{control,reload}}/>}
  </div>;
}
function Console({control,reload}:Pick<Props,"control"|"reload">){
  const [tab,setTab]=useState<Tab>("Overview");
  const [overview,setOverview]=useState<Overview|null>(null);
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [term,setTerm]=useState("");
  const [query,setQuery]=useState("");
  const [offset,setOffset]=useState(0);
  const [body,setBody]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [confirm,setConfirm]=useState<{operation:string;target:string;value:unknown;label:string}|null>(null);
  async function fetchOverview(){setOverview(await rpc<Overview>("veylo_owner_overview"));}
  useEffect(()=>{let active=true;rpc<Overview>("veylo_owner_overview").then(d=>{if(active)setOverview(d)}).catch(()=>{if(active)setError("Could not load owner data. Recheck your authentication.");});return()=>{active=false}},[]);
  useEffect(()=>{
    if(tab!=="Users")return;
    let active=true;setAccounts([]);
    rpc<Account[]>("veylo_owner_users",{term:query,page_offset:offset}).then(d=>{if(active)setAccounts(d)}).catch(()=>{if(active)setError("Could not load accounts.");});
    return()=>{active=false};
  },[tab,query,offset]);
  async function act(){
    if(!confirm)return;
    setBusy(true);setError("");setNotice("");
    try{
      await rpc("veylo_owner_action",{operation:confirm.operation,target:confirm.target,value:confirm.value});
      setConfirm(null);if(confirm.operation==="publish")setBody("");
      setNotice("Change saved and logged.");
      await reload();await fetchOverview();
      if(tab==="Users")setAccounts(await rpc<Account[]>("veylo_owner_users",{term:query,page_offset:offset}));
    }catch{setError("Could not complete or refresh this change. Check the current state before retrying.");}
    finally{setBusy(false);}
  }
  const ask=(operation:string,target:string,value:unknown,label:string)=>{setError("");setNotice("");setConfirm({operation,target,value,label})};
  return <>
    <div className="ownerTabs" aria-label="Owner sections">{tabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setConfirm(null);setError("");setNotice("");}}>{t}</button>)}</div>
    {error&&<p className="ownerError" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {confirm&&<section className="ownerPanel ownerConfirm" role="region" aria-label="Confirm owner action">
      <strong>{confirm.label}</strong><p>This applies to the shared Veylo backend. The action will be recorded in the audit log.</p>
      <div><button onClick={act} disabled={busy}>Confirm change</button><button disabled={busy} onClick={()=>setConfirm(null)}>Cancel</button></div>
    </section>}
    {tab==="Overview"&&<><div className="ownerMetrics">{([["Accounts","accounts"],["Verified accounts","confirmed"],["Signed in · last 7 days","signed_in_7d"],["Saved workspaces","workspaces"],["Suspended accounts","suspended"]] as const).map(([label,key])=><section className="ownerPanel" key={key}><p>{label}</p><strong>{overview?.[key]??"—"}</strong></section>)}</div><section className="ownerPanel"><h2>Platform status</h2><p>{control.maintenance?"Read-only maintenance active":"Workspace writes enabled"}</p><p>Analytics reflect account and workspace counts, not private task content. Last sign-in is not a measure of usage.</p><button onClick={()=>{void reload();void fetchOverview().catch(()=>setError("Refresh failed."))}}><RefreshCw size={16}/> Refresh</button></section></>}
    {tab==="Users"&&<section className="ownerPanel">
      <h2>User management</h2><p>Review verified accounts and suspend or restore cloud workspace access. No private tasks, passwords, or tokens are displayed. Suspension does not disable sign-in or erase device drafts.</p>
      <form className="ownerSearch" onSubmit={e=>{e.preventDefault();setQuery(term);setOffset(0)}}><label>Search by email or user ID<input value={term} maxLength={254} onChange={e=>setTerm(e.target.value)}/></label><button>Search</button></form>
      <div className="ownerRows">{accounts.map(a=><div className="ownerRow" key={a.id}><div><strong>{a.email??"Email unavailable"}</strong><small>{a.owner?"Super Admin":a.suspended?"Suspended":a.confirmed?"Verified user":"Unverified user"}</small><small>Last sign-in: {readable(a.last_sign_in_at)}</small></div>{!a.owner&&<button disabled={busy} onClick={()=>ask("suspension",a.id,!a.suspended,(a.suspended?"Restore":"Suspend")+" workspace access for "+(a.email??"this user")+"?")}>{a.suspended?"Restore":"Suspend"}</button>}</div>)}{!accounts.length&&<p>No matching accounts.</p>}</div>
      <div className="ownerPager"><button disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-25))}>Previous</button><span>Page {offset/25+1}</span><button disabled={accounts.length<25} onClick={()=>setOffset(n=>n+25)}>Next</button></div>
    </section>}
    {tab==="Controls"&&<section className="ownerPanel"><h2>Maintenance & feature flags</h2>
      <div className="ownerRow"><div><strong>Read-only maintenance</strong><small>Block cloud workspace writes for regular users. Existing data remains readable. Older clients may retain device drafts.</small></div><button disabled={busy} onClick={()=>ask("maintenance","workspace",!control.maintenance,control.maintenance?"End maintenance?":"Enable read-only maintenance for all users?")}>{control.maintenance?"End maintenance":"Enable maintenance"}</button></div>
      {([["teams","Microsoft Teams workspace"],["category_suggestions","Suggested categories"]] as const).map(([key,label])=><div className="ownerRow" key={key}><div><strong>{label}</strong><small>{control.flags[key]?"Visible":"Hidden"} · V4.4 interface visibility only; existing records and external accounts are untouched.</small></div><button disabled={busy} onClick={()=>ask("flag",key,!control.flags[key],(control.flags[key]?"Hide ":"Show ")+label+"?")}>{control.flags[key]?"Hide":"Show"}</button></div>)}
    </section>}
    {tab==="Announcements"&&<section className="ownerPanel"><h2>Announcements</h2><p>Publish a plain-text message for signed-in V4.4 users. The five newest active messages are displayed.</p><form onSubmit={e=>{e.preventDefault();ask("publish","announcement",body.trim(),"Publish this announcement?")}}><label>Message<textarea required maxLength={1000} rows={4} value={body} onChange={e=>setBody(e.target.value)}/></label><button disabled={busy||!body.trim()}>Publish announcement</button></form>{overview?.announcements.map(a=><div className="ownerRow" key={a.id}><div><strong>{a.body}</strong><small>{readable(a.published_at)} · {a.withdrawn_at?"Withdrawn":"Published"}</small></div>{!a.withdrawn_at&&<button disabled={busy} onClick={()=>ask("withdraw",a.id,null,"Withdraw this announcement?")}>Withdraw</button>}</div>)}</section>}
    {tab==="Audit log"&&<section className="ownerPanel"><h2>Audit log</h2><p>Latest 100 successful administrative changes. Append-only from the application; failed requests and sign-ins are not included.</p>{overview?.audit.length?overview.audit.map(a=><div className="ownerRow" key={a.id}><div><strong>{a.action} · {a.target}</strong><small>{readable(a.occurred_at)}</small>{typeof a.detail.value==="boolean"&&<small>Value: {String(a.detail.value)}</small>}</div></div>):<p>No administrative changes recorded.</p>}</section>}
  </>
}
