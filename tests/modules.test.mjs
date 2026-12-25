import {test} from "node:test"
import assert from "node:assert/strict"
import {metrics,sla} from "../src/modules.ts"
test("module statistics avoid invented grades and attendance",()=>{
 assert.equal(metrics([],"Grades"),"Weighted GPA · —")
 assert.equal(metrics([{points:8,credits:3},{points:6,credits:1}],"Grades"),"Weighted GPA · 7.50")
 assert.equal(metrics([{classes:10,attended:9}],"Attendance"),"Attendance · 90.00%")
 assert.match(sla({sla:"2026-12-25T00:00Z"},Date.parse("2026-12-25T01:00Z")),/Overdue by 60/)
})
