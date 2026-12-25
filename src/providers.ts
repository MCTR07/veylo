import {localDay,type Draft} from "./exchange"
export const services={
 "Outlook Calendar":["Calendars.Read","calendarView"],
 "Microsoft To Do":["Tasks.Read","todo/lists"],
 "Planner":["Tasks.Read","planner/tasks"],
 "Outlook Mail":["Mail.ReadBasic","messages"],
 "OneDrive":["Files.Read","drive/root/children"],
 "Google Calendar":["calendar.events.readonly","calendar/v3/calendars/primary/events"],
 "Google Tasks":["tasks.readonly","tasks/v1/lists/@default/tasks"],
 "Gmail":["gmail.metadata","gmail/v1/users/me/messages"],
 "Google Drive":["drive.metadata.readonly","drive/v3/files"]
} as const
export type Service=keyof typeof services
export const isGoogle=(s:Service)=>s.startsWith("Google")||s==="Gmail"
export async function pull(s:Service,token:string,signal:AbortSignal,today:string):Promise<Draft[]>{
 const google=isGoogle(s),base=google?"https://www.googleapis.com/":"https://graph.microsoft.com/v1.0/"
 async function get(path:string){
 const res=await fetch(base+path,{signal,headers:{Authorization:"Bearer "+token},credentials:"omit",cache:"no-store",redirect:"error"})
 if(!res.ok)throw Error(res.status===429?"Rate limited. Retry later.":"Authorization or import failed. Reconnect and check permissions.")
 return res.json()
 }
 const start=new Date(today+"T00:00"),end=new Date(start);end.setDate(end.getDate()+30)
 const range=[start,end].map(d=>encodeURIComponent(d.toISOString()))
 let path:string=services[s][1]
 if(s==="Outlook Calendar")path+="?startDateTime="+range[0]+"&endDateTime="+range[1]+"&$top=100"
 if(s==="Google Calendar")path+="?singleEvents=true&orderBy=startTime&timeMin="+range[0]+"&timeMax="+range[1]
 if(s==="Gmail")path+="?maxResults=10"
 if(s==="Outlook Mail")path+="?$select=id,subject&$top=25"
 const data=await get(path)
 let rows:any[]=data.value||data.items||data.files||data.messages||[]
 if(s==="Gmail")rows=await Promise.all(rows.map(async r=>{
 const email=await get("gmail/v1/users/me/messages/"+encodeURIComponent(r.id)+"?format=metadata&metadataHeaders=Subject")
 return {id:r.id,subject:email.payload?.headers?.find((h:any)=>h.name.toLowerCase()==="subject")?.value}
 }))
 if(s==="Microsoft To Do")rows=(await Promise.all(rows.slice(0,10).map(async r=>(await get("todo/lists/"+encodeURIComponent(r.id)+"/tasks")).value))).flat()
 return rows.filter(r=>!r.isCancelled&&!r.completedDateTime&&!["completed","cancelled"].includes(r.status)&&r.percentComplete!==100).map(r=>{
 const raw=r.start?.dateTime
 const date=raw&&!r.isAllDay?new Date(raw+(google?"":"Z")):null
 const join=r.onlineMeeting?.joinUrl||r.hangoutLink||r.webUrl||(s==="Google Drive"?"https://drive.google.com/open?id="+encodeURIComponent(r.id):"")
 return {title:r.summary||r.subject||r.title||r.name||"Untitled",sourceKey:s+":"+r.id,date:date?localDay(date):r.start?.date||raw?.slice(0,10)||r.due?.slice(0,10)||r.dueDateTime?.dateTime?.slice(0,10)||r.dueDateTime?.slice?.(0,10)||today,time:date?.toTimeString().slice(0,5),notes:join.startsWith("https://")?join:""}
 })
}
