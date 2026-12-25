const school=["Subjects","Semester plan","Timetable","Attendance","Assignments","Exams","Practicals","Assessments","Revision","Study goals","Grades","Research","Notes"]
const office=["Meetings","Reports","Follow-ups","Approvals","Deadlines","Objectives","Timesheets","Performance","Documents"]
export const catalog:Record<string,string[]>={
 "IT employee":["Service desk","Sprints","Backlog","Releases","Stand-ups","Meetings","Timesheets","Knowledge base"],
 Student:school,"IT student":[...school,"Coding practice","DSA","Projects","Internships","Placement","Certifications","Labs"],
 "Non-IT employee":office,Professional:office,
 Freelancer:["Clients","Projects","Proposals","Deliverables","Revisions","Invoices","Payments","Billable hours","Budgets","Contracts","Portfolio"],
 "Business owner":["Projects","Objectives","Clients","Expenses","Revenue","Invoices","Team plan","Business calendar"],
 Other:["Habits","Goals","Routines","Shopping","Reading","Travel","Important dates","Reminders","Journal","Gratitude","Projects","Notes"]
}
export function metrics(items:any[],module:string){
 const sum=(key:string)=>items.reduce((s,r)=>s+(Number(r[key])||0),0)
 const ratio=(n:number,d:number)=>d?(n/d).toFixed(2):"—"
 if(module==="Grades")return "Weighted GPA · "+ratio(items.reduce((s,r)=>s+Number(r.credits||0)*Number(r.points||0),0),sum("credits"))
 if(module==="Attendance")return "Attendance · "+(sum("classes")?ratio(100*sum("attended"),sum("classes"))+"%":"—")
 if(["Expenses","Revenue","Payments","Invoices","Budgets"].includes(module))return "Total · "+sum("amount").toFixed(2)
 if(["Timesheets","Billable hours"].includes(module))return "Hours · "+(sum("minutes")/60).toFixed(2)
 return items.filter(r=>r.status===3).length+" of "+items.length+" complete"
}
export function sla(r:any,now:number){
 if(r.status===3)return "Resolved"
 if(!r.sla)return "No SLA"
 const mins=Math.ceil((Date.parse(r.sla)-now)/60000)
 return mins<=0?"Overdue by "+Math.abs(mins)+" min":mins+" min remaining"
}
