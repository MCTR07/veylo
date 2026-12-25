import {test} from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {readFile} from "node:fs/promises";
import {defaults} from "../src/dailyModel.ts";
test("owner control: singleton RBAC, live MFA, isolation, read-only maintenance, suspension, flags and audit",async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const a=crypto.randomUUID(), b=crypto.randomUUID(), c=crypto.randomUUID(), sa=crypto.randomUUID(),sb=crypto.randomUUID(),sc=crypto.randomUUID();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),aal text,not_after timestamptz);
 create table auth.mfa_factors(user_id uuid,status text,factor_type text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('test.sid',true),'aal',current_setting('test.aal',true))$$;
 grant usage on schema auth to authenticated;
 insert into auth.users(id,email,email_confirmed_at,last_sign_in_at) values ('${a}','owner@example.test',now(),now()),('${b}','user@example.test',now(),now()),('${c}','other@example.test',now(),null);
 insert into auth.sessions(id,user_id,aal) values ('${sa}','${a}','aal2'),('${sb}','${b}','aal2'),('${sc}','${c}','aal1');
 insert into auth.mfa_factors values ('${a}','verified','totp'),('${b}','verified','totp');`);
 for(const f of ["20261224000001_workspaces","20261225000001_self_delete","20261225000002_workspace_guard","20261225000003_owner_control","20261225000004_workspace_columns"])await db.exec(await readFile("supabase/migrations/"+f+".sql","utf8"));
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
 const link=crypto.randomUUID()
 const ticket={id:1,title:"Receipt",group:"inbox",priority:1,status:1,type:"Ticket",attachmentKey:link}
 const data=JSON.stringify({...defaults,counter:2,items:[ticket]})
 await db.query("update veylo_spaces set revision=3,board=$1 where id=$2",[data,sid.id])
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
 const sx=crypto.randomUUID()
 await db.exec(`reset role;insert into auth.sessions(id,user_id,aal) values ('${sx}','${b}','aal2');`)
 await as(b,sb,"aal2")
 const devices=async()=> (await db.query("select veylo_devices() d")).rows[0].d
 const block=id=>db.query("select veylo_revoke_device($1)",[id])
 assert.equal((await devices()).length,2)
 assert.equal((await devices()).some(d=>d.id===sa),false)
 await assert.rejects(block(sa),/Unknown session/)
 await assert.rejects(block(sb),/Unknown session/)
 await db.query("select veylo_terms('2026-12')")
 await db.query("select veylo_terms('2026-12')")
 assert.equal((await db.query("select veylo_usage() u")).rows[0].u.monthly,1)
 await block(sx)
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
