import {test} from "node:test"
import assert from "node:assert/strict"
import {capture,suggest} from "../src/suggest.ts"
test("capture crosses month boundaries and handles noon and midnight",()=>{
 assert.deepEqual(capture("Review tomorrow at 12 am for 45 minutes","2026-12-31"),{title:"Review",date:"2027-01-01",time:"00:00",priority:2,minutes:45})
 assert.equal(capture("Read at 12 pm","2026-02-28").time,"12:00")
 assert.throws(()=>capture("Read at 25:00","2026-02-28"))
})
test("scheduler respects meetings, priorities, locks, days and breaks",()=>{
 const date="2026-12-25",now=new Date(date+"T08:00")
 const items=[{date,time:"09:10",minutes:45},{date,priority:2},{date,priority:0},{date,locked:true}]
 const {slots}=suggest(items,{},date,now)
 assert.deepEqual(slots.map(x=>x.time),["10:00","10:35"])
 assert.equal(slots[0].priority,0)
 assert.equal(suggest(items,{days:[]},date,now).slots[0].time,"")
 assert.equal(items[1].time,undefined)
})
