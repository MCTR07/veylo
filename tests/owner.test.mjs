import {baseline} from "./database-fixture.mjs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {readFile} from "node:fs/promises";
import {defaults} from "../src/dailyModel.ts";
test("owner control: singleton RBAC, live MFA, isolation, read-only maintenance, suspension, flags and audit",async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const {a,b,c,sa,sb,sc}=await baseline(db);
 await db.exec(await readFile("supabase/proposals/security.sql","utf8"));
 await db.exec(await readFile("supabase/proposals/ai_limits.sql","utf8"));
 const staged=await readFile("supabase/proposals/session_controls.sql","utf8")
 await db.exec("begin;"+staged+";rollback;")
 assert.equal((await db.query("select to_regclass('veylo_internal.session_blocks') t")).rows[0].t,null)
 await db.exec("begin;"+staged+";commit;")
 const spaces=await readFile("supabase/proposals/spaces.sql","utf8")
 await db.exec("begin;"+spaces+";rollback;")
 assert.equal((await db.query("select to_regclass('public.veylo_spaces') t")).rows[0].t,null)
 await db.exec("begin;"+spaces+";commit;")
 const files=await readFile("supabase/proposals/attachments.sql","utf8")
 await db.exec("begin;"+files+";rollback;")
 assert.equal((await db.query("select to_regclass('veylo_internal.attachments') t")).rows[0].t,null)
 await db.exec("begin;"+files+";commit;")
 const calendar=await readFile("supabase/proposals/calendar.sql","utf8")
 await db.exec("begin;"+calendar+";rollback;")
 assert.equal((await db.query("select to_regclass('veylo_internal.calendar_receipts') t")).rows[0].t,null)
 await db.exec("begin;"+calendar+";commit;")
 const as=async(uid,sid,aal)=>db.exec(`reset role;set test.uid='${uid}';set test.sid='${sid}';set test.aal='${aal}';set role authenticated`);
 const act=(op,target,val)=>db.query("select public.veylo_owner_action($1,$2,$3::jsonb)",[op,target,JSON.stringify(val)]);
 const state=async()=> (await db.query("select veylo_control_state() as s")).rows[0].s;
 const overview=async()=> (await db.query("select veylo_owner_overview() as o")).rows[0].o;
 const insert=()=>db.query("insert into public.veylo_workspaces(board) values($1)",[JSON.stringify(defaults)]);
 const write=()=>db.query("update public.veylo_workspaces set revision=revision+1");
 // A future server-only column must be hidden even from an MFA-verified owner.
 await db.exec("alter table public.veylo_workspaces add column private_test text");
 const verifyColumns=async()=>{
   await assert.rejects(db.query("select private_test from public.veylo_workspaces"),/permission denied/);
   await assert.rejects(db.query("update public.veylo_workspaces set private_test='x'"),/permission denied/);
   await assert.rejects(db.query("update public.veylo_workspaces set owner=auth.uid()"),/permission denied/);
   await assert.rejects(db.query("insert into public.veylo_workspaces(board,revision) values($1,2)",[JSON.stringify(defaults)]),/permission denied/);
   const rows=(await db.query("select board,revision from public.veylo_workspaces where owner=auth.uid()")).rows;
   assert.equal(rows.length,1);
   assert.equal(rows[0].revision,1);
 };
 await db.exec("set role anon");
 await assert.rejects(db.query("select owner,board,revision from public.veylo_workspaces"),/permission denied/);
 await assert.rejects(db.query("select veylo_control_state()"),/permission denied/);
 await assert.rejects(db.query("select board from veylo_spaces"),/permission denied/);
 await assert.rejects(db.query("select veylo_calendar_status(null,'Google Calendar')"),/permission denied/);
 await as(a,sa,"aal2");assert.equal((await state()).owner,false);
 await assert.rejects(overview(),/Owner MFA required/);
 await db.exec(`reset role;insert into veylo_internal.owner_account(user_id) values ('${a}')`);
 await assert.rejects(db.query("insert into veylo_internal.owner_account(user_id) values($1)",[b]),/duplicate key/);
 await as(b,sb,"aal2");await insert();await verifyColumns();
 const sid=(await db.query("insert into veylo_spaces(board) values ($1) returning id,label,revision",[JSON.stringify(defaults)])).rows[0]
 assert.equal(sid.label,defaults.name)
 const editSpace=()=>db.query("update veylo_spaces set revision=2 where id=$1 and revision=1",[sid.id])
 assert.equal((await editSpace()).affectedRows,1)
 assert.equal((await editSpace()).affectedRows,0)
 await assert.rejects(db.query("update veylo_spaces set owner=$1",[a]),/permission denied/)
 await assert.rejects(db.query("select * from veylo_spaces"),/permission denied/)
 await assert.rejects(overview(),/Owner MFA required/);
 await assert.rejects(db.query("select veylo_owner_users()"),/Owner MFA required/);
 await assert.rejects(act("maintenance","workspace",true),/Owner MFA required/);
 await assert.rejects(db.query("select * from veylo_internal.owner_account"),/permission denied/);
 await assert.rejects(db.query("insert into veylo_internal.owner_account(user_id) values($1)",[b]),/permission denied/);
 await assert.rejects(db.query("delete from veylo_internal.owner_audit"),/permission denied/);
 await as(a,sa,"aal1");assert.equal((await state()).owner,true);assert.equal((await state()).elevated,false);
 await assert.rejects(overview(),/Owner MFA required/);
 await as(a,sb,"aal2");await assert.rejects(overview(),/Owner MFA required/);
 await as(a,sa,"aal2");await insert();await verifyColumns();assert.equal((await state()).elevated,true);
 assert.equal((await db.query("select board from veylo_spaces")).rows.length,0)
 assert.equal((await editSpace()).affectedRows,0)
 assert.equal((await overview()).accounts,3);assert.equal((await overview()).workspaces,2);
 assert.equal((await db.query("select veylo_owner_users('user@',0) as u")).rows[0].u.length,1);
 assert.deepEqual((await db.query("select owner from veylo_workspaces")).rows,[{owner:a}]);
 await assert.rejects(act("suspension",a,true),/Invalid user control/);
 await assert.rejects(act("flag","admin",true),/Unknown feature/);
 await assert.rejects(act("maintenance","workspace","true"),/Invalid maintenance setting/);
 await assert.rejects(act("publish","announcement","   "),/check constraint/);
 await act("flag","teams",false);await act("publish","announcement","Hello <script>");await act("maintenance","workspace",true);
 await as(b,sb,"aal2");assert.equal((await state()).flags.teams,false);
 assert.equal((await state()).announcements[0].body,"Hello <script>");
 assert.equal((await db.query("select owner,revision,board from veylo_workspaces")).rows.length,1);
 assert.equal((await write()).affectedRows,0);
 await as(c,sc,"aal1");await assert.rejects(insert(),/row-level security/);
 await as(a,sa,"aal2");assert.equal((await write()).affectedRows,1);
 await act("maintenance","workspace",false);await act("suspension",b,true);
 const id=(await state()).announcements[0].id;
 await act("withdraw",id,null);
 await as(b,sb,"aal2");assert.equal((await state()).suspended,true);
 assert.equal((await state()).announcements.length,0);assert.equal((await db.query("select owner,revision,board from veylo_workspaces")).rows.length,0);
 assert.equal((await write()).affectedRows,0);
 await as(a,sa,"aal2");await act("suspension",b,false);assert.equal((await overview()).audit.length,7);
 const reserve=async()=> (await db.query("select veylo_ai_reserve() ok")).rows[0].ok
 assert.equal(await reserve(),false)
 await db.query("select veylo_ai_settings(true,1,2)")
 assert.equal(await reserve(),true);assert.equal(await reserve(),false)
 await as(b,sb,"aal2");assert.equal(await reserve(),true)
 await assert.rejects(db.query("select veylo_ai_settings(true,99,99)"),/Owner MFA/)
 await as(a,sa,"aal2")
 await db.query("select veylo_ai_settings(true,5,1)")
 assert.equal(await reserve(),false)
 const pool=async(day,month)=>(await db.query("select veylo_ai_settings(true,5,20,$1,$2) status",[day,month])).rows[0].status
 const totals=await pool(2,50)
 assert.equal(totals.used_today,2)
 assert.equal(totals.used_month,2)
 await as(c,sc,"aal1")
 await assert.rejects(pool(100,200),/Owner MFA/)
 await assert.rejects(db.query("select * from veylo_internal.ai_totals"),/permission denied/)
 assert.equal(await reserve(),false)
 const myUsage=async()=>(await db.query("select veylo_usage() u")).rows[0].u
 assert.equal((await myUsage()).daily,0)
 assert.equal((await myUsage()).used_today,undefined)
 await as(a,sa,"aal2")
 await pool(10,2)
 await as(c,sc,"aal1");assert.equal(await reserve(),false)
 await as(a,sa,"aal2");await pool(10,3)
 await as(c,sc,"aal1");assert.equal(await reserve(),true);assert.equal(await reserve(),false)
 assert.equal((await myUsage()).daily,1)
 await as(a,sa,"aal2")
 await assert.rejects(pool(-1,4),/check constraint/)
 assert.equal((await pool(10,3)).used_month,3)
 const grant=(uid,email,analytics,notices)=>db.query("select veylo_delegate($1,$2,$3,$4)",[uid,email,analytics,notices]);
 const security=async()=> (await db.query("select veylo_security() as result")).rows[0].result;
 await assert.rejects(grant(a,"owner@example.test",true,true),/Invalid target/);
 await assert.rejects(grant(b,"wrong@example.test",true,true),/Verified account/);
 await grant(b,"user@example.test",true,false);
 assert.equal((await security()).admins.length,1)
 await as(b,sb,"aal1");assert.equal((await security()).accounts,undefined);
 await assert.rejects(reserve(),/Access denied/)
 assert.equal((await db.query("select board from veylo_spaces")).rows.length,0)
 await assert.rejects(db.query("select veylo_devices()"),/Access denied/)
 await assert.rejects(db.query("select veylo_usage()"),/Access denied/)
 assert.equal((await db.query("select owner from veylo_workspaces")).rows.length,0)
 assert.equal((await write()).affectedRows,0)
 await assert.rejects(db.query("select veylo_delete_self('DELETE')"),/Fresh verified/)

 await as(b,sb,"aal2");assert.equal((await security()).accounts,3);
 await assert.rejects(grant(c,"other@example.test",true,true),/Owner MFA/);
 await assert.rejects(db.query("select veylo_delegate_publish('test')"),/Permission required/);
 await as(a,sa,"aal2");await grant(b,"user@example.test",false,true)
 await as(b,sb,"aal2");await db.query("select veylo_delegate_publish('test')")
 await as(a,sa,"aal2");await grant(b,"user@example.test",false,false)
 await as(b,sb,"aal2");await assert.rejects(db.query("select veylo_delegate_publish('test')"),/Permission required/);
 const support=await readFile("supabase/proposals/support.sql","utf8");
 await db.exec("reset role");await db.exec("begin;"+support+";rollback;");
 assert.equal((await db.query("select to_regclass('veylo_internal.requests') t")).rows[0].t,null);
 await db.exec("begin;"+support+";commit;");
 const delegate=(caps)=>db.query("select veylo_delegate($1,$2,false,false,$3)",[b,"user@example.test",caps]);
 const inbox=async()=> (await db.query("select veylo_requests() as result")).rows[0].result;
 const create=async(kind,body)=>(await db.query("select veylo_submit_request($1,$2) as id",[kind,body])).rows[0].id;
 const respond=(id,status,revision)=>db.query("select veylo_resolve_request($1,$2,$3,$4)",[id,status,"Synthetic answer",revision]);
 const flag=()=>db.query("select veylo_set_suggestions(true)");
 const log=async()=> (await db.query("select veylo_restricted_log() as entries")).rows[0].entries
 const status=async(email)=>(await db.query("select veylo_review_account($1) as data",[email])).rows[0].data;
 await as(c,sc,"aal1");
 await db.exec("reset role;set role anon")
 await assert.rejects(inbox(),/permission denied/);
 await assert.rejects(create("support","Denied"),/permission denied/);
 await as(c,sc,"aal1");
 const help=await create("support","A label needs correction");
 const report=await create("tickets","A display problem");
 await assert.rejects(create("other","Unexpected type"));
 await assert.rejects(db.query("select * from veylo_internal.requests"),/permission denied/)
 await assert.rejects(respond(help,"closed",1),/Permission required/);
 assert.equal((await inbox()).length,2);
 await as(b,sb,"aal2")
 assert.deepEqual(await inbox(),[]);
 await assert.rejects(flag(),/Permission required/);
 await assert.rejects(log(),/Permission required/);
 await assert.rejects(status("owner@example.test"),/Permission required/);
 await as(a,sa,"aal2")
 await assert.rejects(delegate(["owner"]),/Invalid/);
 await delegate(["support","audit","features","users"]);
 await as(b,sb,"aal1")
 await assert.rejects(inbox(),/Access denied/);
 await assert.rejects(flag(),/Permission required/);
 await as(b,sb,"aal2")
 assert.deepEqual((await security()).capabilities.sort(),["audit","features","support","users"]);
 assert.deepEqual((await inbox()).map(x=>x.id),[help]);
 await assert.rejects(respond(report,"closed",1),/Permission required/);
 await assert.rejects(db.query("select veylo_withdraw_request($1)",[help]),/unavailable/)
 await respond(help,"in progress",1);
 await assert.rejects(respond(help,"closed",1),/changed|unavailable/i);
 await flag()
 assert.equal(await status("owner@example.test"),null)
 const limited=await status("other@example.test")
 assert.deepEqual(Object.keys(limited).sort(),["confirmed","suspended"])
 const audit=await log()
 assert.ok(audit.some(x=>x.action==="delegate_flag"))
 assert.ok(audit.every(x=>Object.keys(x).sort().join(",")==="action,at"))
 await assert.rejects(act("suspension",a,true),/Owner MFA/);
 await as(a,sa,"aal2");await delegate(["tickets"])
 await as(b,sb,"aal2")
 assert.deepEqual((await inbox()).map(x=>x.id),[report])
 await assert.rejects(log(),/Permission required/)
 await respond(report,"closed",1)
 await as(c,sc,"aal1")
 assert.ok((await inbox()).every(x=>x.reply==="Synthetic answer"))
 await db.query("select veylo_withdraw_request($1)",[help])
 await as(a,sa,"aal2");await delegate([])
 await as(b,sb,"aal2");assert.deepEqual(await inbox(),[])
 await assert.rejects(respond(report,"in progress",2),/Permission required/);
 const link=crypto.randomUUID()
 const ticket={id:1,title:"Receipt",group:"inbox",priority:1,status:1,type:"Ticket",attachmentKey:link}
 const timed={id:2,title:"Block",type:"Task",priority:2,status:1,group:"inbox",date:"2027-01-05",time:"12:00",minutes:25}
 const data=JSON.stringify({...defaults,counter:3,items:[ticket,timed]})
 await db.query("update veylo_spaces set revision=3,board=$1 where id=$2",[data,sid.id])
 const startCalendar=async(space=sid.id,fields=timed,service="Google Calendar")=>
   (await db.query("select veylo_calendar_begin($1,$2,$3,$4,$5,$6,$7) key",[space,service,fields.id,fields.title,fields.date,fields.time,fields.minutes])).rows[0].key
 const finishCalendar=(key,status)=>db.query("select veylo_calendar_finish($1,$2)",[key,status])
 const receipts=async()=> (await db.query("select veylo_calendar_status($1,'Google Calendar') records",[sid.id])).rows[0].records
 const rules=async()=>(await db.query("select veylo_calendar_rules() rules")).rows[0].rules;
 const permit=(provider,enabled,version=1)=>db.query("select veylo_manage_calendar($1,$2,$3)",[provider,enabled,version])
 assert.ok((await rules()).every(r=>r.enabled===false));
 await assert.rejects(startCalendar(),/Creation disabled/);
 await assert.rejects(permit("Google Calendar",true),/Owner MFA/);
 await as(a,sa,"aal1");await assert.rejects(permit("Google Calendar",true),/Owner MFA/);
 await as(a,sa,"aal2");
 await assert.rejects(permit("Google Drive",true),/Refresh settings/);
 await permit("Google Calendar",true);
 await assert.rejects(permit("Google Calendar",false),/Refresh settings/);
 assert.equal((await rules()).find(x=>x.service==="Google Calendar").enabled,true);
 assert.equal((await rules()).find(x=>x.service==="Outlook Calendar").enabled,false);
 assert.ok((await overview()).audit.some(row=>row.action==="calendar_access"));
 await as(b,sb,"aal2");
 await assert.rejects(startCalendar(sid.id,timed,"Outlook Calendar"),/Creation disabled/);
 await as(a,sa,"aal2");await permit("Outlook Calendar",true);await as(b,sb,"aal2");
 await assert.rejects(startCalendar(null),/Task unavailable/)
 await assert.rejects(startCalendar(sid.id,{...timed,title:"Stale"}),/Task unavailable/)
 await assert.rejects(startCalendar(sid.id,{...timed,id:1}),/Task unavailable/)
 await assert.rejects(startCalendar(sid.id,timed,"Drive"),/Invalid request/)
 assert.deepEqual(await receipts(),[])
 const rejected=await startCalendar()
 await assert.rejects(startCalendar(),/Check calendar/)
 await finishCalendar(rejected,"rejected")
 const attempt=await startCalendar()
 assert.notEqual(attempt,rejected)
 await assert.rejects(finishCalendar(rejected,"created"),/Receipt unavailable/)
 assert.equal((await receipts())[0].state,"pending")
 await as(a,sa,"aal2")
 await assert.rejects(startCalendar(),/Task unavailable/)
 assert.deepEqual(await receipts(),[])
 await assert.rejects(finishCalendar(attempt,"created"),/Receipt unavailable/)
 await as(b,sb,"aal1")
 await assert.rejects(startCalendar(),/Access denied/)
 await assert.rejects(receipts(),/Access denied/)
 await as(b,sb,"aal2")
 await finishCalendar(attempt,"created")
 await assert.rejects(finishCalendar(attempt,"rejected"),/Receipt unavailable/)
 await assert.rejects(startCalendar(),/Check calendar/)
 assert.equal((await receipts())[0].state,"created")
 const otherProvider=await startCalendar(sid.id,timed,"Outlook Calendar")
 await as(a,sa,"aal2");await permit("Outlook Calendar",false,2);await as(b,sb,"aal2");
 await finishCalendar(otherProvider,"unknown")
 await assert.rejects(startCalendar(sid.id,timed,"Outlook Calendar"),/Creation disabled/)
 await as(a,sa,"aal2");await permit("Outlook Calendar",true,3);await as(b,sb,"aal2");
 await assert.rejects(startCalendar(sid.id,timed,"Outlook Calendar"),/Check calendar/)
 await assert.rejects(db.query("select * from veylo_internal.calendar_receipts"),/permission denied/)
 const upload=(body)=>db.query("select veylo_attach($1,$2,$3,$4) id",[sid.id,link,"receipt.jpg",body])
 const jpeg=Buffer.from("ffd8ff"+("00".repeat(32))+"ffd9","hex").toString("base64")
 await assert.rejects(upload("aGVsbG8="),/Invalid JPEG/)
 await assert.rejects(upload("A".repeat(710000)),/Invalid file/)
 const file=(await upload(jpeg)).rows[0].id
 const download=async()=> (await db.query("select veylo_attachment($1) body",[file])).rows[0].body
 assert.equal(await download(),jpeg)
 await assert.rejects(db.query("select * from veylo_internal.attachments"),/permission denied/)
 await as(a,sa,"aal2")
 await assert.rejects(download(),/File unavailable/)
 await assert.rejects(db.query("select veylo_remove_attachment($1,true)",[file]),/File unavailable/)
 await assert.rejects(upload(jpeg),/Ticket unavailable/)
 await as(b,sb,"aal1");await assert.rejects(download(),/Access denied/)
 await as(b,sb,"aal2")
 await db.query("select veylo_remove_attachment($1)",[file])
 await assert.rejects(download(),/File unavailable/)
 await db.query("select veylo_remove_attachment($1,true)",[file])
 assert.equal(await download(),jpeg)
 // A third-party OAuth grant has no planner privileges, even at the owner's assurance level.
 await db.exec("set test.client='external-test-client'")
 await assert.rejects(state(),/Verified session/)
 await assert.rejects(rules(),/Access denied/)
 await assert.rejects(startCalendar(),/Access denied/)
 await assert.rejects(download(),/File unavailable|Access denied/)
 await assert.rejects(reserve(),/Access denied/)
 assert.equal((await db.query("select board from public.veylo_workspaces")).rows.length,0)
 assert.equal((await db.query("select board from public.veylo_spaces")).rows.length,0)
 assert.equal((await write()).affectedRows,0)
 await as(a,sa,"aal2")
 await assert.rejects(overview(),/Owner MFA/)
 await assert.rejects(db.query("select veylo_delegate($1,'user@example.test',true,true)",[b]),/Owner MFA/)
 await db.exec("reset test.client")
 assert.equal((await state()).elevated,true)
 const sx=crypto.randomUUID()
 await db.exec(`reset role;insert into auth.sessions(id,user_id,aal) values ('${sx}','${b}','aal2');`)
 await as(b,sb,"aal2")
 const devices=async()=> (await db.query("select veylo_devices() d")).rows[0].d
 const block=id=>db.query("select veylo_revoke_device($1)",[id])
 assert.equal((await devices()).length,2)
 assert.equal((await devices()).some(d=>d.id===sa),false)
 const review=(target)=>db.query("select veylo_recognize_session($1)",[target]);
 assert.equal((await devices()).find(d=>d.id===sx).recognized,false)
 await assert.rejects(review(sa),/Unknown session/);
 await assert.rejects(review(sb),/Unknown session/);
 await review(sx)
 assert.equal((await devices()).find(d=>d.id===sx).recognized,true)
 await as(b,sx,"aal2");
 assert.equal((await devices()).find(d=>d.id===sb).recognized,false)
 await as(b,sb,"aal2");
 await assert.rejects(block(sa),/Unknown session/)
 await assert.rejects(block(sb),/Unknown session/)
 await db.query("select veylo_terms('2026-12')")
 await db.query("select veylo_terms('2026-12')")
 assert.equal((await db.query("select veylo_usage() u")).rows[0].u.monthly,1)
 await block(sx)
 await assert.rejects(review(sx),/Unknown session/)
 assert.equal((await devices()).length,1)
 await as(b,sx,"aal2")
 await assert.rejects(state(),/Verified session/)
 await assert.rejects(reserve(),/Access denied/)
 assert.equal((await write()).affectedRows,0)
 assert.equal((await db.query("select board from veylo_workspaces")).rows.length,0)
 await db.exec("reset role;update auth.sessions set not_after=now()-interval '1 second' where user_id='"+c+"'")
 await as(c,sc,"aal1");await assert.rejects(state(),/Verified session/)
 await assert.rejects(insert(),/row-level security/)
 await as(a,sa,"aal2");
 await assert.rejects(db.query("select veylo_delete_self('DELETE')"),/foreign key constraint/);
 await as(b,sb,"aal2");assert.equal((await db.query("select owner,revision,board from veylo_workspaces")).rows.length,1);assert.equal((await write()).affectedRows,1);
 await db.exec(`reset role;update auth.sessions set aal='aal1' where id='${sa}'`);
 await as(a,sa,"aal2");await assert.rejects(overview(),/Owner MFA required/);
 await db.exec(`reset role;update auth.sessions set aal='aal2' where id='${sa}';delete from auth.mfa_factors where user_id='${a}'`);
 await as(a,sa,"aal2");await assert.rejects(overview(),/Owner MFA required/);
 await db.exec(`reset role;insert into auth.mfa_factors values ('${a}','verified','totp');delete from auth.sessions where id='${sa}'`);
 await as(a,sa,"aal2");await assert.rejects(overview(),/Owner MFA required/);
});
