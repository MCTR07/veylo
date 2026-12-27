"""Mock Supabase responses, not real MFA/production sessions. Run with Vite preview."""
from playwright.sync_api import sync_playwright
import os,uuid,json
APP=os.getenv("APP","http://127.0.0.1:3178")
widths=[320,360,390,430,768,1024,1280,1366,1440,1536,1920,2560]
with sync_playwright() as pw:
 engine=os.getenv("ENGINE","chromium")
 browser=getattr(pw,engine).launch(**({"executable_path":os.environ["CHROMIUM"]} if engine=="chromium" and os.getenv("CHROMIUM") else {}))
 page=browser.new_page(viewport={"width":1366,"height":850},has_touch=True,service_workers="block")
 page.set_default_timeout(7000)
 uid=str(uuid.uuid4());other=str(uuid.uuid4());user={"id":uid,"email":"owner@example.test"};record={};spaces={};requests=[]
 history_reads=[]
 devices=[dict(id=str(uuid.uuid4()),current=True,started="2026-12-26T10:00Z",mfa=True,recognized=False),dict(id=str(uuid.uuid4()),current=False,started="2026-12-25T10:00Z",mfa=True,recognized=False)]
 ai_requests=[];ai_settings=dict(enabled=True,daily=10,monthly=20,platform_daily=20,platform_monthly=40,used_today=2,used_month=5)
 calendar_rules=[dict(service="Google Calendar",enabled=True,revision=1),dict(service="Outlook Calendar",enabled=False,revision=1)]
 calendar_records=[];event_writes=[];reservation=str(uuid.uuid4())
 is_owner=True;elevated=False;calls=[];flags={"teams":True,"category_suggestions":True};announcements=[];maintenance=False;errors=[]
 def mock(route):
  global elevated,maintenance
  req=route.request;url=req.url;payload=req.post_data_json if req.post_data else {};out={}
  if "/settings" in url:out={"external":{"google":True}}
  elif "/token" in url:out=dict(access_token="mock.token.only",refresh_token="test",user=user,expires_in=3600,token_type="bearer")
  elif "veylo_control_state" in url:out=dict(owner=is_owner,elevated=elevated if is_owner else False,suspended=False,maintenance=maintenance,flags=flags,announcements=announcements)
  elif "veylo_owner_overview" in url:out=dict(accounts=2,confirmed=2,signed_in_7d=1,workspaces=1,suspended=0,audit=[],announcements=announcements)
  elif "veylo_owner_users" in url:out=[dict(id=uid,email=user["email"],created_at="2026-01-01",last_sign_in_at=None,confirmed=True,owner=True,suspended=False),dict(id=other,email="regular@example.test",created_at="2026-01-01",last_sign_in_at=None,confirmed=True,owner=False,suspended=False)]
  elif "veylo_owner_action" in url:
   calls.append(payload);op=payload["operation"]
   if op=="flag":flags[payload["target"]]=payload["value"]
   if op=="maintenance":maintenance=payload["value"]
   if op=="publish":announcements.append(dict(id=str(uuid.uuid4()),body=payload["value"],published_at="2026-12-25"))
   out=None
  elif "veylo_devices" in url:out=devices
  elif "veylo_sign_ins" in url:
   assert not payload
   history_reads.append(1)
   if len(history_reads)==1:
    route.fulfill(status=403,json={"message":"Security history unavailable"})
    return
   if len(history_reads)==2:out=[]
   else:out=[dict(started="2026-12-26T10:00Z",mfa=True,state="current"),dict(started="2026-12-25T10:00Z",mfa=False,state="ended"),dict(started="2026-12-23T07:30Z",mfa=True,state="blocked")]
  elif "veylo_recognize_session" in url:
   assert payload["target"]==devices[1]["id"]
   devices[1]["recognized"]=True;out=None
  elif "veylo_usage" in url:out=dict(daily=len(ai_requests),monthly=len(ai_requests),enabled=True)
  elif "veylo_ai_settings" in url:
   assert elevated and is_owner
   if payload:
    assert payload==dict(active=True,daily_limit=10,monthly_limit=20,shared_daily=12,shared_monthly=40)
    ai_settings["platform_daily"]=payload["shared_daily"]
   out=ai_settings
  elif "veylo_security" in url:out=dict(strong=elevated and is_owner,sessions=1,last=None,support=True)
  elif "veylo_submit_request" in url:
   assert set(payload)=={"category","message"}
   out=str(uuid.uuid4())
   requests.append(dict(id=out,body=payload["message"],mine=True,kind=payload["category"],updated_at="2026-12-26",status="open",revision=1))
  elif "veylo_requests" in url:out=requests
  elif "veylo_withdraw_request" in url:
   assert requests[0]["id"]==payload["request_id"]
   requests.clear();out=None
  elif "veylo_calendar_rules" in url:out=calendar_rules
  elif "veylo_manage_calendar" in url:
   assert elevated and is_owner
   assert payload==dict(provider="Google Calendar",allow_create=False,expected=1)
   calendar_rules[0].update(enabled=False, revision=2)
   out=None
  elif "veylo_calendar_status" in url:out=calendar_records
  elif "veylo_calendar_begin" in url:
   assert payload["task_name"]=="Veylo QA" and payload["duration"]==30 and payload["provider"]=="Google Calendar"
   assert not calendar_records and not event_writes
   calendar_records.append(dict(task=payload["task_id"],state="pending",marker=reservation,updated_at="2026-12-26T12:32Z"))
   out=reservation
  elif "veylo_calendar_finish" in url:
   assert payload=={"receipt":reservation,"outcome":"created"} and len(event_writes)==1
   calendar_records[0]["state"]="created";out=None
  elif "veylo_spaces" in url:
   if req.method=="POST":
    sid=str(uuid.uuid4());out={"id":sid,"owner":uid,"board":payload["board"],"revision":1,"label":payload["board"]["name"]};spaces[sid]=out
   elif "id=eq." in url:
    item=spaces[url.split("id=eq.")[1].split("&")[0]]
    if req.method=="GET":out=[item]
    else:item.update(payload);out=item
   else:out=list(spaces.values())
  elif "veylo_workspaces" in url:
   if req.method=="GET":out=[record] if record else []
   else:
    record.update(payload,owner=uid);record.setdefault("revision",1);out=record
  route.fulfill(json=out)
 page.route("https://*.supabase.co/**",mock)
 page.on("pageerror",lambda e:errors.append(str(e)))
 btn=lambda s:page.get_by_role("button",name=s,exact=True).first
 if os.getenv("PROVIDER_TEST"):
  # Stub both identity client and external API. No requests may leave this origin.
  service_reads=[];task_reads=[];task_writes=[]
  pending_task=dict(id="google-task-id",title="Provider title",due="2027-01-15T00:00:00Z",deadline=dict(date=dict(year=2027,month=1,day=22)),status="needsAction",etag='"v1"')
  def google_mock(route):
   url=route.request.url
   if "/calendars/primary/events?sendUpdates=none" in url and route.request.method=="POST":
    body=route.request.post_data_json
    assert set(body.keys())=={"summary","start","end","id"} and body["summary"]=="Veylo QA"
    assert body["id"]==reservation.replace("-","") and calendar_records[0]["state"]=="pending"
    event_writes.append(body)
    route.fulfill(json=body)
   elif url=="https://www.googleapis.com/tasks/v1/users/@me/lists":
    route.fulfill(json={"items":[dict(id="personal",title="My assignments")]})
   elif "/tasks/v1/lists/personal/tasks?" in url:
    assert route.request.method=="GET" and "updatedMin" not in url
    route.fulfill(json={"items":[pending_task]})
   elif url=="https://tasks.googleapis.com/tasks/v1/lists/personal/tasks/google-task-id":
    assert route.request.headers["authorization"]=="Bearer stub_for_test"
    if route.request.method=="PATCH":
     assert not task_writes and route.request.headers["if-match"]=='"v1"'
     body=route.request.post_data_json
     assert body=={"title":"My local title"}
     task_writes.append(body)
     pending_task.update(body,etag='"v2"')
    else:assert route.request.method=="GET"
    route.fulfill(json=pending_task)
   elif "/tasks/v1/lists/@default/tasks?" in url:
    assert route.request.method=="GET" and "showDeleted=true" in url and "showHidden=true" in url
    assert "updatedMin=2026-01-01" in url
    task_reads.append(url)
    changed=len(task_reads)>1
    task=dict(id="google-task-id",title="Provider title" if changed else "Reading assignment",due="2027-01-15T00:00:00Z",deadline=dict(date=dict(year=2027,month=1,day=22 if changed else 19)),status="needsAction")
    if len(task_reads)>3:task=dict(id="google-task-id",deleted=True)
    route.fulfill(json={"items":[task,dict(id="finished",status="completed",title="Skip this finished task")]})
   elif "calendarList" in url:
    route.fulfill(json={"items":[dict(id="primary",summary="Work QA",primary=True),dict(id="home",summary="Home QA")]})
   elif "/calendars/primary/events" in url and route.request.method=="GET" and event_writes:
    route.fulfill(json={"items":event_writes})
   elif "/calendars/home/events" in url:
    service_reads.append("home")
    route.fulfill(json={"items":[dict(id="example",summary="Calendar QA",start=dict(date="2026-12-26"))]})
   else:errors.append("unselected provider request");route.abort()
  page.route("https://www.googleapis.com/**",google_mock)
  page.route("https://tasks.googleapis.com/**",google_mock)
  page.route("https://accounts.google.com/**",lambda r:r.fulfill(content_type="application/javascript",body="""window.google={accounts:{oauth2:{initTokenClient(opts){
     if ((!opts.scope.includes("calendar.calendarlist.readonly") && opts.scope!=="https://www.googleapis.com/auth/calendar.events.owned" && opts.scope!=="https://www.googleapis.com/auth/tasks.readonly" && opts.scope!=="https://www.googleapis.com/auth/tasks")||opts.include_granted_scopes)throw Error("invalid permissions");
     return {requestAccessToken(){opts.callback({access_token:"stub_for_test"})}}
  }}}}"""))
 if os.getenv("AI_TEST"):
  def ai_mock(route):
   body=route.request.post_data_json
   assert body==dict(consent="Sandbox",mode="breakdown",prompt="Plan next week")
   ai_requests.append(body)
   route.fulfill(json={"answer":"<b>Synthetic plan</b>"})
  page.route("**/api/assist",ai_mock)
 page.goto(APP)
 page.locator('input[type=email]').fill(user["email"]);page.locator('input[type=password]').fill("mockpassword")
 page.get_by_role("checkbox",name="I agree to the Terms and Conditions").check();btn("Sign in").click()
 page.get_by_label("Preferred name",exact=True).fill("Owner QA");btn("Continue").click();btn("Start planning").click()
 btn("Dismiss").click()
 widgets=page.locator("button.widgetSizing")
 widgets.first.wait_for()
 for button in widgets.all():
  assert button.inner_text().lower() in button.get_attribute("aria-label").lower()
 first=widgets.first
 first.click()
 btn("Saved").wait_for()
 assert first.inner_text()=="Standard width" and "Standard width" in first.get_attribute("aria-label")
 first.click()
 btn("Saved").wait_for()
 assert first.inner_text()=="Full width" and "Full width" in first.get_attribute("aria-label")
 # These are viewport event simulations. They don't open a real on-screen keyboard.
 page.set_viewport_size(dict(width=390,height=844))
 page.evaluate("""()=>{
   const vv=new EventTarget();
   Object.assign(vv,{height:844,offsetTop:0,scale:1});
   window.restoreViewport=()=>{delete window.visualViewport};
   Object.defineProperty(window,"visualViewport",{configurable:true,value:vv});
   window.fitTestViewport=(height,offsetTop=0,scale=1)=>{
     Object.assign(vv,{height,offsetTop,scale});
     vv.dispatchEvent(new Event("resize"));vv.dispatchEvent(new Event("scroll"));
   };
 }""")
 dock=page.get_by_role("navigation",name="Primary")
 assert dock.get_by_role("button").all_inner_texts()==["Home","Tasks","Quick Add","Calendar","Profile"]
 dock.get_by_role("button",name="Quick Add").click()
 sheet=page.locator("dialog[open]")
 sheet.wait_for()
 def fit_sheet(height,offset=0):
  page.evaluate("([h,y])=>fitTestViewport(h,y)",[height,offset])
  page.wait_for_function("""([h,y])=>{
    const box=document.querySelector('dialog[open]');
    const r=box.getBoundingClientRect();
    return r.top>=y-1&&Math.abs(r.bottom-(h+y))<=1&&r.left>=-1&&r.right<=innerWidth+1;
  }""",arg=[height,offset],timeout=2500)
 fit_sheet(844)
 assert sheet.get_attribute("aria-labelledby")=="editor-title"
 name=sheet.get_by_label("Name",exact=True)
 name.fill("Keep my unsaved text")
 person=sheet.get_by_label("Assignee",exact=True)
 person.focus()
 fit_sheet(340,40)
 def focused_visible():
  page.wait_for_function("""()=>{
    const b=document.querySelector("dialog[open]").getBoundingClientRect();
    const f=document.activeElement.getBoundingClientRect();
    const c=document.querySelector('dialog[open] form > button.primary').getBoundingClientRect();
    return f.top>=b.top-1&&f.bottom<=Math.min(b.bottom,c.top)+1;
  }""",timeout=2500)
 focused_visible()
 assert person.evaluate("el=>el===document.activeElement")
 page.set_viewport_size(dict(width=844,height=390))
 fit_sheet(210,20)
 focused_visible()
 assert name.input_value()=="Keep my unsaved text"
 page.set_viewport_size(dict(width=320,height=640))
 fit_sheet(640)
 name.focus()
 focused_visible()
 submit=sheet.get_by_role("button",name="Create")
 assert submit.evaluate("b=>b.getBoundingClientRect().bottom<=innerHeight&&b.getBoundingClientRect().height>=44")
 page.keyboard.press("Escape")
 sheet.wait_for(state="hidden")
 assert not any(t["title"]=="Keep my unsaved text" for t in record["board"]["items"])
 page.evaluate("restoreViewport()")
 page.set_viewport_size(dict(width=1366,height=850))
 print("Quick Add, keyboard resize, focus, rotation, safe dismissal and preserved draft passed.",flush=True)
 page.keyboard.press("Alt+n")
 sheet.wait_for()
 assert abs(sheet.bounding_box()["width"]-455)<=1
 name.fill("Unsaved wide draft")
 expand=sheet.get_by_role("button",name="Expand editor")
 expand.focus()
 page.keyboard.press("Space")
 page.wait_for_function("()=>document.querySelector('dialog[open]').offsetWidth===760")
 assert name.input_value()=="Unsaved wide draft"
 page.keyboard.press("Escape")
 btn("Saved").wait_for()
 assert record["board"]["editorWidth"]==760
 page.reload()
 page.locator("aside").get_by_role("button",name="Home",exact=True).wait_for()
 page.keyboard.press("Alt+n")
 sheet.wait_for()
 assert abs(sheet.bounding_box()["width"]-760)<=1
 assert name.input_value()==""
 sheet.get_by_role("button",name="Restore editor width").click()
 assert abs(sheet.bounding_box()["width"]-455)<=1
 page.keyboard.press("Escape")
 btn("Saved").wait_for()
 assert record["board"]["editorWidth"]==455
 print("Keyboard resizing, unsaved form isolation, saved editor width and reset passed.",flush=True)
 checks=0
 for section in ["Integrations","Intelligence","My modules","Security Center","Insights"]:
  page.set_viewport_size({"width":1366,"height":850})
  page.locator("aside").get_by_role("button",name=section,exact=True).click()
  page.locator("article.studio").wait_for()
  if section=="Integrations":
   page.get_by_label('Import CSV, JSON or ICS',exact=True).set_input_files({"name":"qa.csv","mimeType":"text/csv","buffer":b"Title,Date,Time,Notes\nVeylo QA,2026-12-25,10:45,Private"})
   btn("Select all").click();btn("Import selected (1)").click()
   page.get_by_text("Added to your planner.",exact=False).wait_for()
   page.get_by_text("Restore a complete workspace",exact=True).click()
   upload=page.get_by_label("Workspace backup",exact=True)
   upload.set_input_files({"name":"invalid.json","mimeType":"application/json","buffer":b'{"items":[]}'})
   page.get_by_text("No changes were made.",exact=False).wait_for()
   upload.set_input_files({"name":"backup.json","mimeType":"application/json","buffer":json.dumps(record["board"]).encode()})
   page.get_by_label("Type RESTORE",exact=False).wait_for()
   assert btn("Back up and restore").is_disabled()
   btn("Cancel").click()
   page.get_by_text("Restore a complete workspace",exact=True).click()
   if os.getenv("PROVIDER_TEST"):
    page.get_by_role("combobox",name="Service",exact=True).select_option("Google Calendar")
    page.get_by_label("Import window").select_option("7")
    btn("Saved").wait_for()
    assert record["board"]["importDays"]=={"Google Calendar":7}
    page.get_by_role("checkbox",name="Choose calendars before reading items").check()
    btn("Connect and review").click()
    page.get_by_role("checkbox",name="Home QA").check()
    assert not service_reads
    btn("Read selected sources").click()
    btn("Select all").click();btn("Import selected (1)").click()
    btn("Saved").wait_for()
    assert service_reads==["home"] and "stub_for_test" not in json.dumps(record)
    assert record["board"]["items"][-1]["calendar"]=="Google Calendar · Home QA"
    page.once("dialog",lambda d:d.accept())
    btn("Archive imports (1)").click()
    btn("Saved").wait_for()
    assert record["board"]["items"][-1]["archived"] and not record["board"]["items"][0].get("archived")
    if os.getenv("VITE_CALENDAR_WRITE")=="enabled":
     page.get_by_label("Task for calendar").select_option(index=1)
     page.once("dialog",lambda d:d.dismiss())
     btn("Authorize and review event").click()
     page.get_by_text("Cancelled. No event request sent.",exact=True).wait_for()
     assert not event_writes and not calendar_records
     def confirm_event(dialog):
      assert "Veylo QA" in dialog.message and "Google Calendar" in dialog.message and "Private" not in dialog.message
      dialog.accept()
     page.once("dialog",confirm_event)
     btn("Authorize and review event").click()
     page.get_by_text("Calendar event created.",exact=True).wait_for()
     btn("Refresh calendar history").click()
     page.get_by_text("Created. Editing or archiving",exact=False).wait_for()
     assert not btn("Authorize and review event").count() and len(event_writes)==1 and "stub_for_test" not in json.dumps(record)
     btn("Connect and review").click()
     page.get_by_role("checkbox",name="Work QA").check()
     btn("Read selected sources").click()
     page.get_by_text("0 new · 0 updates · 0 skipped",exact=True).wait_for()
     assert len(event_writes)==1 and not btn("Select all").count()
     print("Confirmed calendar write, cancellation, minimal payload, history and duplicate suppression passed (simulated).",flush=True)
    print("Provider permission picker, single-source read and scoped archive passed (simulated).",flush=True)
    page.get_by_role("combobox",name="Service",exact=True).select_option("Google Tasks")
    page.get_by_label("Changed since (UTC)").fill("2026-01-01")
    btn("Connect and review").click()
    btn("Select all").click()
    btn("Import selected (1)").click()
    btn("Saved").wait_for()
    def linked():
     return next(row for row in record["board"]["items"] if row.get("sourceKey")=="Google Tasks:google-task-id")
    assert linked()["deadline"]=="2027-01-19"
    btn("Search and commands").click()
    page.get_by_label("Find tasks or commands").fill("Reading assignment")
    btn("Task · Reading assignment").click()
    page.get_by_label("Name",exact=True).first.fill("My local title")
    btn("Save").click()
    btn("Saved").wait_for()
    btn("Refresh import").click()
    btn("Select all").click()
    assert btn("Import selected (1)").is_disabled()
    page.get_by_label("Resolve title for Provider title").select_option("local")
    page.once("dialog",lambda d:d.dismiss())
    btn("Import selected (1)").click()
    assert linked()["deadline"]=="2027-01-19"
    page.once("dialog",lambda d:d.accept())
    btn("Import selected (1)").click()
    btn("Saved").wait_for()
    assert linked()["title"]=="My local title" and linked()["deadline"]=="2027-01-22"
    btn("Refresh import").click()
    page.get_by_text("0 new · 0 updates · 2 skipped",exact=True).wait_for()
    if os.getenv("VITE_TASK_WRITE")=="enabled":
     page.get_by_role("combobox",name="Task to update",exact=True).select_option(str(linked()["id"]))
     btn("Authorize task review").click()
     btn("Confirm task update").wait_for()
     assert btn("Confirm task update").is_disabled()
     btn("Cancel task review").click()
     assert not task_writes
     btn("Authorize task review").click()
     page.get_by_label("Send Title",exact=True).check()
     page.once("dialog",lambda d:d.dismiss())
     btn("Confirm task update").click()
     assert not task_writes
     page.once("dialog",lambda d:d.accept())
     btn("Confirm task update").click()
     page.get_by_text("The provider confirmed the selected changes.",exact=False).wait_for()
     btn("Saved").wait_for()
     assert len(task_writes)==1 and linked()["sourceTask"]["title"]=="My local title"
     assert not btn("Authorize task review").count() and "stub_for_test" not in json.dumps(record)
     print("Google task approval, cancellation, minimal conditional update and verified baseline passed (simulated).",flush=True)
    btn("Refresh import").click()
    page.get_by_text("Archive removed task",exact=False).first.wait_for()
    btn("Select all").click()
    page.once("dialog",lambda d:d.accept())
    btn("Import selected (1)").click()
    btn("Saved").wait_for()
    assert linked()["archived"] and len(task_reads)==4 and "stub_for_test" not in json.dumps(record)
    print("Google task date filter, title conflict, cancellation, deadline update and deletion review passed (simulated).",flush=True)

  if section=="Intelligence":
   if os.getenv("AI_TEST"):
    page.get_by_label("Text to send").fill("Plan this week")
    page.get_by_label("Allow this request to Sandbox").check()
    page.get_by_label("Text to send").fill("Plan next week")
    assert btn("Send request").is_disabled() and not ai_requests
    page.get_by_label("Allow this request to Sandbox").check()
    btn("Send request").click()
    page.get_by_text("<b>Synthetic plan</b>",exact=True).wait_for()
    assert len(ai_requests)==1 and btn("Send request").is_disabled()
    assert not page.get_by_text("Owner usage settings",exact=True).count()
   page.get_by_label("Describe a task").fill("Add a task tomorrow at 10 AM.")
   btn("Review task").click()
   assert page.get_by_label("Name",exact=True).first.input_value()==""
   assert page.get_by_label("Start time",exact=True).first.input_value()=="10:00"
   assert page.get_by_label("Name",exact=True).first.evaluate("e=>!e.validity.valid")
   page.keyboard.press("Escape")
   page.get_by_label("Describe a task").fill("Find overdue critical tickets.")
   btn("Review task").click()
   page.get_by_text("No overdue critical tickets.",exact=True).wait_for()
   page.get_by_label("Describe a task").fill("Read tomorrow at 10 AM")
   btn("Review task").click()
   assert page.get_by_label("Name",exact=True).first.input_value()=="Read"
   page.keyboard.press("Escape")
   page.get_by_label("Describe a task").fill("Break this project into smaller tasks")
   btn("Review task").click()
   page.get_by_role("combobox",name="Project task").select_option(index=1)
   assert not record["board"]["items"][0].get("steps")
   btn("Add reviewed subtasks").click()
   btn("Saved").wait_for()
   assert len(record["board"]["items"][0]["steps"])==4
   for phrase,result in [("Find free time between meetings","Free time on"),("Suggest priorities","Suggested priorities"),("Prepare my evening review","Evening review")]:
    page.get_by_label("Describe a task").fill(phrase)
    btn("Review task").click()
    page.get_by_role("heading",name=result).wait_for()
   page.get_by_text("Work hours, time zone and workload",exact=True).click()
   page.get_by_label("Work time zone",exact=True).fill("Invalid/City")
   assert btn("Save planning hours").is_disabled()
   page.get_by_label("Work time zone",exact=True).fill("Asia/Kolkata")
   page.get_by_label("Shift start",exact=True).fill("09:00")
   page.get_by_label("Shift end",exact=True).fill("17:00")
   page.get_by_label("Reserve a daily break").check()
   page.get_by_label("Break end",exact=True).fill("18:00")
   assert btn("Save planning hours").is_disabled()
   page.get_by_label("Break end",exact=True).fill("13:00")
   page.get_by_label("Spread flexible work").check()
   before=json.dumps(record["board"]["items"],sort_keys=True)
   btn("Save planning hours").click()
   btn("Saved").wait_for()
   assert record["board"]["profile"]["workPause"]=={"start":"12:00","end":"13:00"}
   assert record["board"]["profile"]["planningZone"]=="Asia/Kolkata" and record["board"]["profile"]["balanceWork"]
   assert json.dumps(record["board"]["items"],sort_keys=True)==before
   btn("Home").click()
   page.locator("aside").get_by_role("button",name="Intelligence",exact=True).click()
   page.get_by_text("Work hours, time zone and workload",exact=True).click()
   assert page.get_by_label("Work time zone",exact=True).input_value()=="Asia/Kolkata"
   assert page.get_by_label("Reserve a daily break").is_checked()
   print("Work zone, split hours, balancing, invalid boundaries and unchanged commitments passed.",flush=True)
  if section=="My modules":
   page.get_by_text("Customize modules",exact=True).click()
   page.get_by_label("New module",exact=True).fill("Study QA")
   btn("Add module").click()
   page.get_by_role("heading",name="Study QA").wait_for()
   page.get_by_role("combobox",name="Add a preset").select_option("Freelancer")
   page.get_by_text("Customize modules",exact=True).click()
   btn("Billable hours").click();btn("Add record").click()
   dialog=page.locator("dialog[open]")
   for name,value in [("Name","Consultation"),("Client","Example client"),("Hourly rate","500"),("Currency","INR"),("Minutes","20")]:
    dialog.get_by_label(name,exact=True).fill(value)
   btn("Create").click()
   btn("Draft invoice").click()
   assert dialog.get_by_label("Amount (same currency per module)",exact=True).input_value()=="166.67"
   dialog.get_by_label("Bill from",exact=True).fill("Studio QA")
   btn("Create").click();btn("Saved").wait_for()
   invoice=record["board"]["items"][-1]
   assert invoice["module"]=="Invoices" and invoice["currency"]=="INR"
   btn("Invoices").click()
   btn("Record payment").click();btn("Create").click();btn("Saved").wait_for()
   page.get_by_text("Balance · INR 0.00",exact=True).first.wait_for()
   assert record["board"]["items"][-1]["invoiceId"]==invoice["id"]
   page.get_by_text("Customize modules",exact=True).click()
   page.get_by_role("combobox",name="Add a preset").select_option("Business owner")
   page.get_by_text("Customize modules",exact=True).click()
   for module,amount in [("Revenue","250.25"),("Expenses","50.10")]:
    btn(module).click()
    btn("Add record").click()
    for name,value in [("Name",module+" QA"),("Currency code","INR"),("Amount (same currency per module)",amount)]:
     dialog.get_by_label(name,exact=True).fill(value)
    btn("Create").click();btn("Saved").wait_for()
   page.get_by_text("Monthly revenue and expenses",exact=True).click()
   page.get_by_text("Difference 200.15",exact=False).first.wait_for()
   print("Time entry, invoice payment, balance and monthly revenue minus expenses passed.",flush=True)
   page.get_by_text("Customize modules",exact=True).click()
   page.get_by_role("combobox",name="Add a preset").select_option("IT employee")
   page.get_by_text("Customize modules",exact=True).click()
   btn("Service desk").click()
   page.get_by_text("Ticket SLA rules",exact=True).click()
   page.set_viewport_size(dict(width=320,height=700))
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
   def rules_input(label):
    return page.get_by_label(label,exact=True)
   rules_input("Default SLA hours for new tickets").fill("8")
   rules_input("High priority minutes").fill("60")
   critical=rules_input("Critical severity minutes")
   critical.fill("-5")
   btn("Save SLA rules").click()
   assert not critical.evaluate("el=>el.validity.valid") and not record["board"].get("slaRules")
   critical.fill("30")
   btn("Save SLA rules").click()
   btn("Saved").wait_for()
   assert record["board"]["slaRules"]==dict(priority1=60,severity3=30)
   page.set_viewport_size(dict(width=1366,height=850))
   btn("Add record").click()
   dialog.get_by_label("Name",exact=True).fill("Access SLA QA")
   dialog.get_by_text("Service details",exact=True).click()
   dialog.get_by_label("Ticket reference",exact=True).fill("QA-101")
   dialog.get_by_role("combobox",name="Priority",exact=True).select_option("1")
   dialog.get_by_role("combobox",name="Severity",exact=True).select_option("3")
   dialog.get_by_text("Automatic SLA · 30 minutes after creation",exact=True).wait_for()
   btn("Create").click()
   btn("Saved").wait_for()
   def last_ticket():
    return next(t for t in record["board"]["items"] if t.get("reference")=="QA-101")
   due=last_ticket()["sla"]
   assert due.endswith("Z") and last_ticket()["slaRule"]=="severity3"
   assert page.evaluate("t=>Date.parse(t.sla)-t.createdAt",last_ticket())==1800000
   critical.fill("15")
   btn("Save SLA rules").click()
   btn("Saved").wait_for()
   assert last_ticket()["sla"]==due
   btn("QA-101 · Access SLA QA").click()
   dialog.get_by_text("Service details",exact=True).click()
   assert dialog.get_by_label("SLA deadline",exact=True).input_value()
   dialog.get_by_role("combobox",name="Status",exact=True).select_option("3")
   btn("Save").click()
   btn("Saved").wait_for()
   btn("Reopen").click()
   btn("Saved").wait_for()
   assert last_ticket()["status"]==0 and "completedAt" not in last_ticket()
   assert last_ticket()["sla"]==due and last_ticket()["revisions"][-1]["sla"]==due
   page.reload()
   page.locator("aside").get_by_role("button",name="My modules",exact=True).click()
   btn("Service desk").click()
   page.get_by_text("Ticket SLA rules",exact=True).click()
   assert critical.input_value()=="15"
   btn("QA-101 · Access SLA QA").click()
   dialog.get_by_text("Service details",exact=True).click()
   dialog.get_by_label("SLA deadline",exact=True).fill("2025-03-07T08:45")
   btn("Save").click()
   btn("Saved").wait_for()
   page.get_by_text("Escalation due",exact=True).wait_for()
   assert "slaRule" not in last_ticket() and last_ticket()["sla"]!=due
   print("SLA rules, invalid input, priority and severity, close and reopen, reload, manual deadline and escalation passed.",flush=True)
  if section=="Security Center":
   assert not btn("Pause Google Calendar creation").count()
   page.get_by_role("combobox",name="Review archived tasks").select_option("30")
   btn("Saved").wait_for()
   assert record["board"]["retentionDays"]==30 and btn("Review eligible tasks (0)").is_disabled()
   page.once("dialog",lambda d:d.accept())
   btn("I recognize this session").click()
   page.get_by_text("Recognized on this sign-in",exact=True).wait_for()
   assert not devices[0]["recognized"] and devices[1]["recognized"]
   assert not history_reads
   page.get_by_text("Recent sign-ins",exact=True).click()
   page.get_by_text("Could not load sign-in history.",exact=True).wait_for()
   btn("Retry sign-in history").click()
   page.get_by_text("No recent verified sign-ins.",exact=True).wait_for()
   btn("Refresh sign-in history").click()
   activity=page.get_by_role("list",name="Recent sign-ins")
   activity.get_by_text("Session ended",exact=True).wait_for()
   assert activity.get_by_role("listitem").count()==3
   assert activity.get_by_text("MFA verified",exact=True).count()==2
   assert all(d["id"] not in activity.inner_text() for d in devices)
   page.get_by_text("Recent sign-ins",exact=True).click()
   activity.wait_for(state="detached")
   page.get_by_text("Recent sign-ins",exact=True).click()
   activity.get_by_text("Access blocked",exact=True).wait_for()
   assert len(history_reads)==4
   print("Sign-in history remained closed until requested. Denied, retry, empty, refresh and reopened history passed.",flush=True)
   page.get_by_text("New request",exact=True).click()
   page.get_by_label("Message for support").fill("Test interface <b>issue</b>")
   page.once("dialog",lambda d:d.dismiss())
   btn("Review and submit").click()
   assert not requests
   page.once("dialog",lambda d:d.accept())
   btn("Review and submit").click()
   page.get_by_text("My request · Support",exact=False).click()
   page.get_by_text("Test interface <b>issue</b>",exact=True).wait_for()
   assert not page.get_by_role("button",name="Review reply",exact=True).count()
   assert not page.get_by_role("button",name="Check account status",exact=True).count()
   page.once("dialog",lambda d:d.accept())
   btn("Withdraw and delete").click()
   page.get_by_text("No requests on this page.").wait_for()
   assert not requests
  if engine=="chromium" and os.getenv("AXE"):
   page.add_script_tag(path=os.environ["AXE"])
   findings=page.evaluate("""async()=> (await axe.run(document.querySelector('article.studio'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(x=>[x.id,x.nodes.length])""")
   print("Accessibility",section,findings,flush=True)
   assert not findings, (section,findings)
  for w in [320,360,375,390,393,412,414,430,480,540,600,768,820,912,1024,1280,1366,1440,1536,1600,1728,1920,2560,3440,3840]:
   page.set_viewport_size(dict(width=w,height=850))
   page.wait_for_timeout(45)
   assert page.evaluate("document.documentElement.scrollWidth")<=w,(section,w)
   assert page.locator("article.studio").evaluate("(el)=>el.scrollWidth<=el.clientWidth+1"),(section,w)
   checks+=1
  # Simulated CSS magnification and larger app type. Real OS/browser zoom
  # and assistive technology need their own manual checks.
  page.set_viewport_size(dict(width=1366,height=850))
  shell=page.locator(".shell").first
  previous=shell.evaluate("el=>el.style.fontSize")
  for mag in [1.25,1.5,2]:
   shell.evaluate("(el,m)=>{el.style.fontSize='20px';document.body.style.zoom=m}",mag)
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2"),(section,mag)
  shell.evaluate("(el,p)=>{el.style.fontSize=p;document.body.style.zoom=''}",previous)
 page.set_viewport_size(dict(width=1366,height=850))
 page.locator("aside").get_by_role("button",name="All work").click()
 btn("Filter").click()
 page.locator("dialog[open]").get_by_role("combobox",name="Status",exact=True).select_option("0")
 page.get_by_label("Save filter as (optional)").fill("Inbox review")
 btn("Save").click()
 btn("Saved").wait_for()
 assert record["board"]["savedFilters"][0]["rules"]["status"]=="0"
 btn("Filter •").click()
 btn("Clear filters").click()
 btn("Filter").click()
 btn("Load Inbox review").click()
 assert page.locator("dialog[open]").get_by_role("combobox",name="Status",exact=True).input_value()=="0"
 btn("Clear filters").click()
 page.locator("aside").get_by_role("button",name="Calendar",exact=True).click()
 page.get_by_text("Day, week, year and time blocks",exact=True).click()
 page.get_by_text("Add a repeating time block",exact=True).click()
 page.get_by_label("Block name",exact=True).fill("QA study")
 page.get_by_label("Occurrences",exact=True).fill("3")
 btn("Add to calendar").click()
 page.get_by_text("Added 3 blocks",exact=False).wait_for()
 btn("Saved").wait_for()
 blocks=[r for r in record["board"]["items"] if r["title"]=="QA study"]
 assert len(blocks)==3 and len(set(r["date"] for r in blocks))==3 and len(set(r["series"] for r in blocks))==1
 page.locator("aside").get_by_role("button",name="My modules",exact=True).click()
 page.get_by_text("Personal workspaces",exact=True).click()
 page.get_by_label("Workspace name",exact=True).fill("Second desk")
 btn("Create private workspace").click()
 page.get_by_text("Second desk",exact=True).first.wait_for()
 assert len(spaces)==1 and not next(iter(spaces.values()))["board"]["items"]
 page.locator("aside").get_by_role("button",name="My modules",exact=True).click()
 page.get_by_text("Personal workspaces",exact=True).click()
 btn("Open primary workspace").click()
 page.get_by_text("Second desk",exact=True).first.wait_for(state="hidden")
 page.set_viewport_size(dict(width=390,height=844))
 btn("Search and commands").click()
 page.get_by_label("Find tasks or commands").fill("Second desk")
 btn("Workspace · Second desk").wait_for()
 page.get_by_label("Find tasks or commands").fill("Veylo QA")
 page.get_by_role("button",name="Task · Veylo QA").wait_for()
 page.keyboard.press("Escape")
 page.set_viewport_size(dict(width=1366,height=850))
 # Home privacy must remove private surfaces, including the command dialog.
 btn("Hide Home").click()
 page.get_by_role("heading",name="Privacy mode").wait_for()
 def hidden_home():
  assert page.locator("aside, .commandBox, .dock").count()==0
  assert all(s not in page.locator("body").text_content() for s in ["Owner QA","Veylo QA","Second desk","Inbox","owner@example.test"])
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  for key in ["Control+k","Alt+n","Alt+t"]:
   page.keyboard.press(key)
   assert btn("Reveal Home").is_visible() and not page.locator("dialog[open]").count()
 hidden_home()
 page.get_by_text("Saved",exact=True).first.wait_for()
 page.reload()
 btn("Reveal Home").wait_for()
 page.set_viewport_size({"width":280,"height":650})
 hidden_home()
 btn("Open planner").click()
 page.get_by_label("Start date",exact=True).wait_for()
 page.keyboard.press("Alt+h")
 btn("Reveal Home").click()
 page.set_viewport_size({"width":1366,"height":850})
 btn("Saved").wait_for()
 assert not record["board"]["profile"]["private"]
 page.keyboard.press("Control+k")
 lookup=page.get_by_label("Find tasks or commands")
 lookup.fill("Open ·")
 lookup.press("ArrowDown")
 assert btn("Open · Personal").evaluate("el=>el===document.activeElement")
 page.keyboard.press("ArrowDown")
 assert btn("Open · College").evaluate("el=>el===document.activeElement")
 page.keyboard.press("ArrowUp")
 page.keyboard.press("ArrowUp")
 assert lookup.evaluate("el=>el===document.activeElement")
 lookup.fill("security center")
 lookup.press("ArrowDown")
 page.keyboard.press("Enter")
 page.get_by_role("heading",name="Security Center",exact=True).first.wait_for()
 print("Home privacy, reload, shortcut protection and keyboard commands passed.",flush=True)
 print("Local browser paint timing",page.evaluate("performance.getEntriesByType('paint').map(e=>[e.name,e.startTime])"),flush=True)
 print(engine,checks,"preview layout checks and feature flows passed",flush=True)
 btn("Owner Control Center").click()
 page.get_by_role("heading",name="Verify your identity").wait_for()
 assert page.get_by_role("button",name="Users",exact=True).count()==0
 # Simulate a server-verified MFA session; enrollment/code verification requires real owner login.
 elevated=True;page.evaluate("window.dispatchEvent(new Event('focus'))")
 btn("Overview").wait_for()
 if os.getenv("AI_TEST"):
  page.locator("aside").get_by_role("button",name="Intelligence",exact=True).click()
  page.get_by_text("Owner usage settings",exact=True).click()
  btn("Load limits").click()
  cap=page.get_by_label("Daily requests across all accounts")
  cap.fill("-1")
  assert btn("Save limits").is_disabled()
  cap.fill("12")
  page.once("dialog",lambda d:d.accept())
  btn("Save limits").click()
  page.get_by_text("Limits saved.",exact=True).wait_for()
  assert ai_settings["platform_daily"]==12
  btn("Owner Control Center").click()
  print("Assistant opt-in reset, plain-text response and MFA owner usage settings passed (simulated).",flush=True)
 if os.getenv("PROVIDER_TEST") and os.getenv("VITE_CALENDAR_WRITE")=="enabled":
  page.locator("aside").get_by_role("button",name="Security Center",exact=True).click()
  page.once("dialog",lambda d:d.dismiss())
  btn("Pause Google Calendar creation").click()
  assert calendar_rules[0]["enabled"]
  page.once("dialog",lambda d:d.accept())
  btn("Pause Google Calendar creation").click()
  btn("Allow Google Calendar creation").wait_for()
  assert not calendar_rules[0]["enabled"]
  page.locator("aside").get_by_role("button",name="Integrations",exact=True).click()
  page.get_by_role("combobox",name="Service",exact=True).select_option("Google Calendar")
  page.get_by_text("Event creation is paused",exact=False).wait_for()
  assert not btn("Authorize and review event").count()
  btn("Owner Control Center").click()
  print("Owner-only calendar controls, cancel and pause passed (simulated).",flush=True)
 for tab in ["Overview","Users","Controls","Announcements","Audit log"]:
  btn(tab).click()
  if tab=="Users":page.get_by_text("regular@example.test",exact=True).wait_for()
  for w in widths:
   page.set_viewport_size({"width":w,"height":850});page.wait_for_timeout(50)
   assert page.evaluate("document.documentElement.scrollWidth")<=w,(tab,w,page.evaluate("document.documentElement.scrollWidth"))
   assert page.locator(".ownerCenter").evaluate("(el)=>el.scrollWidth<=el.clientWidth+1"),(tab,w)
 page.set_viewport_size({"width":390,"height":844})
 btn("Users").click();btn("Suspend").click();btn("Cancel").click();assert not calls
 btn("Suspend").click();btn("Confirm change").click();page.get_by_text("Change saved and logged.").wait_for();assert calls[-1]["operation"]=="suspension"
 btn("Controls").click();btn("Hide").first.click();btn("Confirm change").click();page.get_by_text("Change saved and logged.").wait_for()
 btn("Announcements").click();page.get_by_label("Message",exact=True).fill("<script>test</script>");btn("Publish announcement").click();btn("Confirm change").click();page.get_by_text("<script>test</script>",exact=True).first.wait_for();assert "script" not in errors
 # A non-owner does not see the owner entry and cannot keep the privileged view.
 is_owner=False;page.evaluate("window.dispatchEvent(new Event('focus'))");page.get_by_role("heading",name="Owner access required").wait_for()
 page.reload();page.get_by_role("button",name="Toggle menu").wait_for();btn("Toggle menu").click()
 assert page.get_by_role("button",name="Owner Control Center",exact=True).count()==0
 # Synthetic old record. Never run cleanup using genuine workspace data.
 board=record["board"];ident=board["counter"];board["counter"]+=1
 board["items"].append(dict(id=ident,type="Task",priority=2,status=0,archived=True,archivedAt=1000000000000,title="Archive QA",group=board["groups"][0]["id"]))
 page.set_viewport_size({"width":1366,"height":850});page.reload()
 page.locator("aside").get_by_role("button",name="Security Center",exact=True).click()
 btn("Review eligible tasks (1)").click()
 page.get_by_role("checkbox",name="Archive QA",exact=False).check()
 assert btn("Remove selected (1)").is_disabled()
 page.get_by_label("Type REMOVE to confirm").fill("REMOVE")
 page.once("dialog",lambda d:d.dismiss())
 btn("Remove selected (1)").click()
 assert any(x["id"]==ident for x in record["board"]["items"])
 page.once("dialog",lambda d:d.accept())
 btn("Remove selected (1)").click()
 page.get_by_text("Removed the selected tasks.",exact=False).wait_for()
 btn("Saved").wait_for()
 assert not any(x["id"]==ident for x in record["board"]["items"])
 assert any(x["title"]=="Veylo QA" for x in record["board"]["items"])
 print("Archive period, reload, typed confirmation, cancellation and selected cleanup passed (simulated).",flush=True)
 assert not errors,errors
 print(f"Owner console: {len(widths)*5} responsive layout checks, MFA gate, regular-user navigation, confirmation and action flows passed (mock backend).")
 browser.close()
