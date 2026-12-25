type Task={id:number,title:string,date:string,time?:string,minutes?:number,status:number,priority:number,archived?:boolean,locked?:boolean,deadline?:string}
const pad=(x:number)=>String(x).padStart(2,"0")
const clock=(x:number)=>pad(Math.floor(x/60))+":"+pad(x%60)
const minute=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
export function capture(raw:string,today:string){
 let date=today,time="",priority=2,minutes=30
 const title=raw.trim().replace(/^(?:add|create|schedule) (?:a )?(?:task )?/i,"")
 .replace(/\b(today|tomorrow|\d{4}-\d\d-\d\d)\b/i,(_,d)=>{
 const base=new Date(today+"T12:00");base.setDate(base.getDate()+1)
 date=d.toLowerCase()==="tomorrow"?[base.getFullYear(),pad(base.getMonth()+1),pad(base.getDate())].join("-"):d.toLowerCase()==="today"?today:d;return ""})
 .replace(/\bat (\d{1,2})(?::(\d\d))?\s*(am|pm)?\b/i,(_,h,m,ap)=>{
 if(+h>23||+m>59||ap&&(+h<1||+h>12))throw Error("Invalid time")
 time=pad(ap?+h%12+(ap.toLowerCase()==="pm"?12:0):+h)+":"+(m||"00");return ""})
 .replace(/\bfor (\d{1,3}) (?:min|minutes|mins)\b/i,(_,n)=>{minutes=Math.max(1,+n);return ""})
 .replace(/\b(critical|urgent|high priority|low priority)\b/i,(_,p)=>{priority=/low/i.test(p)?3:/high/i.test(p)?1:0;return ""})
 .replace(/\s+/g," ").trim()
 return {title,date,time,priority,minutes}
}
export function suggest(items:Task[],profile:any,day:string,now:Date,rest=5){
 const weekday=new Date(day+"T12:00").getDay()
 const work=(profile.days||[1,2,3,4,5]).includes(weekday)
 const start=minute(profile.start||"09:00"),end=minute(profile.end||"17:00")
 const current=new Date(day+"T00:00")
 const elapsed=(now.getTime()-current.getTime())/60000
 const floor=elapsed>0?Math.ceil(elapsed/5)*5:0
 const duration=(r:Task)=>Math.max(1,Number(r.minutes)||30)
 const active=items.filter(r=>!r.archived&&r.date===day&&r.status!==3)
 const ranges=active.filter(r=>r.time).map(r=>[minute(r.time!),minute(r.time!)+duration(r)])
 const slots=active.filter(r=>!r.time&&!r.locked).sort((a,b)=>a.priority-b.priority).map(r=>{
 let at=Math.max(start,floor)
 for(const [a,b] of ranges.sort((a,b)=>a[0]-b[0])){
 if(at+duration(r)+rest<=a)break
 if(at<b+rest)at=b+rest
 }
 if(!work||at+duration(r)>end)return {...r,time:""}
 ranges.push([at,at+duration(r)])
 return {...r,time:clock(at)}
 })
 return {slots,work,minutes:active.reduce((s,r)=>s+duration(r),0),capacity:work?Math.max(0,end-start):0}
}
