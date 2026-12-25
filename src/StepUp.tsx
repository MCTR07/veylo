import {useState,useEffect,type ReactNode} from "react"
import {db} from "./client"
export default function StepUp({children}:{children:ReactNode}){
 const [verified,allow]=useState(false),[factor,select]=useState(""),[code,write]=useState(""),[busy,wait]=useState(false),[error,say]=useState("")
 async function check(){
 say("")
 try{
 const {data,error}=await db!.auth.mfa.getAuthenticatorAssuranceLevel()
 if(error)throw error
 if(data.currentLevel==="aal2"||data.nextLevel!=="aal2"){allow(true);return}
 const factors=await db!.auth.mfa.listFactors()
 const id=factors.data?.totp.find(f=>f.status==="verified")?.id
 if(!id)throw Error()
 select(id)
 }catch{say("Could not verify your session. Please retry.")}
 }
 useEffect(()=>{void check()},[])
 if(verified)return children
 return <div className="shell"><article className="personal settings41"><h1>Verify sign-in</h1>
 {factor?<form onSubmit={async e=>{
 e.preventDefault();wait(true);say("")
 try{
 const {error}=await db!.auth.mfa.challengeAndVerify({factorId:factor,code})
 if(error)throw error
 await check()
 }catch{say("Verification failed. Try a fresh code.")}
 finally{wait(false);write("")}
 }}>
 <label>Authenticator code<input autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>write(e.target.value)}/></label>
 <button disabled={busy}>Verify sign-in</button></form>:!error?<p role="status">Checking your session…</p>:<button onClick={check}>Retry</button>}
 {error&&<p role="alert">{error}</p>}
 <button onClick={()=>db!.auth.signOut({scope:"local"})}>Sign out</button></article></div>
}
