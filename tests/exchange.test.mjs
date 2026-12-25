import {test} from "node:test"
import assert from "node:assert/strict"
import {csv,ics,readCSV,readICS,clean,append} from "../src/exchange.ts"
test("file import, duplicate control and spreadsheet safety",()=>{
 const task={title:'Discuss "A", B',date:"2026-12-25",time:"09:15",notes:"one\ntwo",id:1}
 const list=readCSV(csv([task]),"")
 assert.equal(list[0].title,task.title);assert.equal(list[0].notes,task.notes)
 assert.equal(readICS(ics([task],"QA"))[0].time,"09:15")
 assert.match(csv([{...task,title:"=1+2"}]),/'=1/)
 assert.throws(()=>clean([{...task,date:"2026-02-30"}],[]))
 const board={groups:[{id:"general"}],counter:1,items:[]}
 append(board,list);append(board,list);assert.equal(board.items.length,1)
})
