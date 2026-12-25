export type Draft={title:string,date:string,time?:string,sourceKey?:string,minutes?:number,notes?:string,priority?:number,status?:number,type?:string}
export function localDay(d:Date){
 return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,"0")).join("-")
}
export function validDay(d:string){
 return /^\d{4}-\d\d-\d\d$/.test(d)&&localDay(new Date(d+"T12:00"))===d
}
export function clean(rows:Draft[],existing:Draft[]){
 const keys=new Set(existing.map(key))
 function key(r:Draft){return r.sourceKey||JSON.stringify([r.title.trim(),r.date,r.time||""])}
 if(rows.length>1000)throw Error("Import up to 1,000 rows at once.")
 return rows.filter(r=>{
  if((r.notes?.length||0)>20000||!r.title.trim()||r.title.length>2000||!validDay(r.date)||r.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))throw Error("Check titles, dates and times before importing.")
  if(keys.has(key(r)))return false
  keys.add(key(r));return true
 })
}
export function append(n:any,rows:Draft[]){
 for(const r of clean(rows,n.items))n.items.push({owner:"Me",type:"Task",status:0,priority:2,group:n.groups[0].id,...r,id:n.counter++})
}
export function csv(rows:Draft[]){
 return "\ufeffTitle,Date,Time,Type,Notes,Priority,Status\r\n"+rows.map(r=>[r.title,r.date,r.time,r.type,r.notes,r.priority,r.status].map(x=>{
 const s=String(x??"");return '"'+(/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'
 }).join(",")).join("\r\n")
}
export function readCSV(text:string,today:string){
 const rows:string[][]=[];let row:string[]=[],quoted=false,cell=""
 const s=text.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n")+"\n"
 for(let i=0;i<s.length;i++){
 const c=s[i]
 if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===","||c==="\n")){
 row.push(cell);cell=""
 if(c==="\n"){if(row.some(Boolean))rows.push(row);row=[]}
 }else cell+=c
 }
 if(quoted)throw Error("Unclosed CSV quote.")
 const headers=rows.shift()?.map(h=>h.trim().toLowerCase())||[]
 if(!headers.some(h=>["title","task","name"].includes(h)))throw Error("Include a Title column.")
 return rows.map(row=>{
 const get=(...names:string[])=>row[headers.findIndex(h=>names.includes(h))]||""
 const level=(s:string,list:string[],fallback:number)=>/^[0-3]$/.test(s)?Number(s):list.includes(s)?list.indexOf(s):fallback
 return {title:get("task","name","title"),date:get("date","due date")||today,time:get("time"),notes:get("notes"),type:get("type")==="Ticket"?"Ticket":"Task",priority:level(get("priority"),["Critical","High","Medium","Low"],2),status:level(get("status"),["To do","In progress","Review","Done"],0)}
 })
}
function fold(line:string){
 let result="",bytes=0
 for(const c of line){const size=new TextEncoder().encode(c).length;if(bytes+size>75){result+="\r\n ";bytes=1}result+=c;bytes+=size}
 return result
}
export function ics(rows:(Draft&{id:number})[],namespace:string){
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Veylo//Planner//EN",...rows.filter(r=>validDay(r.date)).flatMap(r=>[
 "BEGIN:VEVENT","UID:"+namespace+"-"+r.id+"@veylo","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z",
 (r.time?"DTSTART:":"DTSTART;VALUE=DATE:")+r.date.replaceAll("-","")+(r.time&&/^\d\d:\d\d$/.test(r.time)?"T"+r.time.replace(":","")+"00":""),
 "SUMMARY:"+r.title.replace(/([\\,;])/g,"\\$1").replace(/\r\n?|\n/g,"\\n"),"END:VEVENT"]),"END:VCALENDAR",""].map(fold).join("\r\n")
}
export function readICS(text:string):Draft[]{
 const entries=text.replace(/\r?\n[ \t]/g,"").split("BEGIN:VEVENT").slice(1)
 if(!entries.length)throw Error("No calendar events found.")
 return entries.map(entry=>{
 const lines=entry.split("END:VEVENT")[0].split(/\r?\n/)
 const field=(k:string)=>lines.find(l=>l.startsWith(k+":")||l.startsWith(k+";"))||""
 const val=(k:string)=>field(k).slice(field(k).indexOf(":")+1)
 if(field("RRULE")||field("DTSTART").includes("TZID="))throw Error("Export individual events in UTC or local time without TZID.")
 const m=val("DTSTART").match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?$/)
 if(!m)throw Error("Unsupported calendar date.")
 const d=new Date(m[1]+"-"+m[2]+"-"+m[3]+"T"+(m[4]||"12")+":"+(m[5]||"00")+(m[6]||""))
 return {title:val("SUMMARY").replace(/\\([nN,;\\])/g,(_,c)=>/[nN]/.test(c)?"\n":c),date:localDay(d),time:m[4]?d.toTimeString().slice(0,5):"",sourceKey:val("UID")?"ics:"+val("UID"):undefined}
 })
}
