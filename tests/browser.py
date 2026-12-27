"""Run against a local production build. Supabase Auth and REST are simulated."""
from playwright.sync_api import sync_playwright
import os, json, uuid
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":1366,"height":850},has_touch=True)
 page.set_default_timeout(3500)
 user=dict(id=str(uuid.uuid4()),email="qa@example.test")
 data={}
 outage=False
 errors=[]
 auth_requests=[]
 def mock(route):
  req=route.request
  if any(x in req.url for x in ['/token','/signup','/authorize']):auth_requests.append(req.method)
  out={}
  if 'settings' in req.url:out={'external':{'google':True}}
  elif 'token' in req.url:out=dict(access_token="mock.token.only",refresh_token="test",user=user,expires_in=3600,token_type="bearer")
  elif 'veylo_workspaces' in req.url:
   if req.method=="GET":out=[data] if data else []
   else:
    if outage or (req.method=="PATCH" and "revision=eq."+str(data.get('revision')) not in req.url):
     route.fulfill(status=409,json={"message":"Synthetic write conflict"})
     return
    body=req.post_data_json
    data.update(body,owner=user['id'])
    data.setdefault('revision',1)
    out=data
  route.fulfill(json=out)
 page.route('https://*.supabase.co/**',mock)
 page.on("pageerror",lambda e:errors.append(str(e)))
 btn=lambda t:page.get_by_role('button',name=t,exact=True).first
 label=lambda t:page.get_by_label(t,exact=True).first
 def width(w):
  page.set_viewport_size(dict(width=w,height=850))
  page.wait_for_timeout(60)
  assert page.evaluate('document.documentElement.scrollWidth')<=w,(w,page.evaluate('document.documentElement.scrollWidth'))
 def axe():
  if os.environ.get('AXE'):
   page.add_script_tag(path=os.environ['AXE'])
   findings=page.evaluate("async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])")
   assert not findings,findings
   print("Accessibility scan passed")
 page.goto(os.environ.get('APP','http://localhost:3178'))
 btn('Continue with Google').wait_for()
 width(320)
 page.locator('input[type=email]').fill(user['email'])
 page.locator('input[type=password]').fill('mock-password')
 terms=page.get_by_role("checkbox",name="I agree to the Terms and Conditions")
 google=btn("Continue with Google")
 assert not terms.is_checked() and btn("Sign in").is_disabled() and google.is_disabled()
 page.locator("input[type=password]").press("Enter")
 with page.expect_popup() as popup:
  page.get_by_text("Read terms and privacy policy").click()
 popup.value.wait_for_url("**/policies.html")
 popup.value.close()
 assert not terms.is_checked()
 page.get_by_text("I agree to the Terms and Conditions").tap()
 assert terms.is_checked() and btn("Sign in").is_enabled() and google.is_enabled()
 terms.press("Space")
 assert btn("Sign in").is_disabled() and google.is_disabled()
 btn("New to Veylo? Create an account").click()
 assert not terms.is_checked() and btn("Create account").is_disabled() and google.is_disabled()
 page.locator("input[type=password]").fill("mock-password")
 page.locator("input[type=password]").press("Enter")
 terms.check()
 assert btn("Create account").is_enabled() and google.is_enabled()
 btn("Back to sign in").click()
 assert not terms.is_checked()
 btn("Forgot password?").click()
 assert terms.count()==0 and btn("Send reset link").is_enabled()
 btn("Back to sign in").click()
 assert not auth_requests
 page.locator("input[type=password]").fill("mock-password")
 terms.check()
 if os.getenv("ROLE_TEST"):
  # Simulate the settings download failing once on a clean first sign-in.
  profile_part="**/assets/Profile-*.js"
  page.route(profile_part,lambda route:route.abort(),times=1)
 btn('Sign in').click()
 if os.getenv("ROLE_TEST"):
  page.get_by_text("Could not open Profile.",exact=True).wait_for()
  assert not data and not errors
  btn("Reload to try again").click()
 label('Preferred name').fill('Rushi')
 width(320)
 if os.getenv('ROLE_TEST'):
  page.get_by_text('Personal details & schedule',exact=True).click()
  page.get_by_role('combobox',name='Profession').select_option('IT employee')
  page.get_by_text('IT workspace',exact=True).wait_for()
  btn('Continue').click()
  btn('Start planning').click()
  btn('Dismiss').click()
  width(1366)
  btn('Tickets').click()
  btn('Incidents').click()
  btn('Save').click()
  btn('New ticket').click()
  label('Name').fill('VPN outage')
  label('Assignee').fill('')
  page.get_by_role('combobox',name='Priority').select_option('0')
  btn('Create').click()
  btn('Saved').wait_for()
  t=data['board']['items'][0]
  assert t['type']=='Ticket' and t['space']=='Work' and t['group']==data['board']['groups'][1]['id']
  for key in ['Unassigned','Critical','Open']:
   btn(key).click()
   assert label('Edit name').input_value()=='VPN outage'
  btn('Resolved').click()
  assert page.get_by_label('Edit name').count()==0
  btn('All tickets').click()
  btn('Board').click()
  page.get_by_text('VPN outage',exact=True).wait_for()
  btn('List').click()
  axe()
  page.screenshot(path='/tmp/it.png')
  for w in [320,360,390,430,768]:width(w)
  btn('Quick Add').click()
  page.get_by_role('heading',name='New ticket').wait_for()
  label('Name').fill('Reset password')
  btn('Create').click()
  btn('Saved').wait_for()
  btn('Profile').click()
  page.get_by_role('combobox',name='Profession').select_option('Student')
  btn('Save profile').click()
  btn('Saved').wait_for()
  page.reload()
  btn('Toggle menu').click()
  btn('College').wait_for()
  btn('Assignments').wait_for()
  btn('Tickets').click()
  assert page.get_by_label('Edit name').count()==2
  assert data['board']['groups'][1]['name']=='Incidents'
  width(1366)
  btn('Tasks').click()
  assert page.get_by_label('Edit name').count()==0
  btn('New task').click()
  label('Name').fill('Lab work')
  btn('Create').click()
  btn('Saved').wait_for()
  assert data['board']['items'][-1]['space']=='College'
  assert not errors,errors
  # Opening Teams should load the connector only when it is selected.
  def scripts():
   return page.evaluate("""performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(p=>p.endsWith('.js'))""")
  assert not any(p.startswith(("/assets/Teams-","/assets/Profile-","/assets/restore-")) for p in scripts())
  btn("Microsoft Teams").click()
  btn("Set up in Profile").click()
  label("Application (client) ID").wait_for()
  assert all(any(p.startswith("/assets/"+name+"-") for p in scripts()) for name in ["Profile","Teams"])
  print("Profile download failure, reload and delayed Teams settings navigation passed.",flush=True)
  page.get_by_text('Mix professions & features').click()
  label("IT employee").check()
  label("Bugs").uncheck()
  page.get_by_role("checkbox",name="Tickets",exact=True).uncheck()
  label("Incidents").uncheck()
  label("Custom workspace heading").fill("My study desk")
  width(320)
  btn("Save profile").click()
  btn("Saved").wait_for()
  page.reload()
  width(1366)
  btn('Work').wait_for()
  btn('Access requests').wait_for()
  assert not btn('Bugs').count() and not btn('Tickets').count()
  assert not btn('Incidents').count()
  page.locator('aside .profile').click()
  page.get_by_text('Mix professions & features').click()
  page.get_by_role("checkbox",name="Tickets",exact=True).check()
  label("Incidents").check()
  label('IT employee').uncheck()
  page.get_by_role('combobox',name='Profession').select_option('Non-IT employee')
  page.get_by_text('Microsoft Teams setup').click()
  label("Application (client) ID").fill('12345678-1234-1234-1234-123456789abc')
  btn("Save profile").click()
  btn("Saved").wait_for()
  btn("Office work").wait_for()
  btn("Approvals").wait_for()
  btn("Tickets").click()
  assert page.get_by_label('Edit name').count()==2
  btn("Microsoft Teams").click()
  page.wait_for_function('() => [...document.querySelectorAll("button")].some(b=>b.textContent.includes("Connect Microsoft Teams")&&!b.disabled)')
  assert not errors,errors
  print('Profession, ticket and Teams setup checks passed')
  raise SystemExit(0)
 btn('Continue').click()
 btn('Quick tour').click()
 btn('Skip').click()
 btn('Dismiss').click()
 btn('Saved').wait_for()
 page.reload()
 page.get_by_text('Rushi.',exact=False).first.wait_for()
 assert label('Example task').count()==0
 for w in [320,360,390,430,768,1366]:width(w)
 page.screenshot(path='/tmp/home.png')
 axe()
 btn('Open daily planner').click()
 for name in 'ABCDE':
  page.locator('input[name=task]').fill(name)
  page.locator('input[name=task]').press('Enter')
 def order(expected):
  actual=page.get_by_label("Task name",exact=True).evaluate_all('els=>els.map(e=>e.value)')
  assert actual==list(expected),(actual,expected)
 pos=lambda rank:label('Swap position '+str(rank))
 order('ABCDE')
 btn('Next').click()
 for name in 'XY':
  page.locator('input[name=task]').fill(name)
  page.locator('input[name=task]').press('Enter')
 order('XY')
 btn('Previous').click()
 # Move a focused task twice. The keyboard target must follow its task.
 pos(5).press("Alt+ArrowUp")
 order('ABCED')
 page.wait_for_function('() => document.activeElement.getAttribute("aria-label")==="Swap position 4"')
 page.keyboard.press("Alt+ArrowDown")
 order('ABCDE')
 # Exercise a native drag from the border of the position cell, not its dropdown.
 cells=page.locator('.sheet td[draggable=true]')
 cells.nth(4).drag_to(cells.nth(1),source_position=dict(x=2,y=2))
 order('AECDB')
 page.get_by_text('Swapped positions 5 and 2.',exact=True).wait_for()
 pos(4).select_option(index=0)
 order('DECAB')
 btn('Next').click()
 order('XY')
 btn('Previous').click()
 btn('Saved').wait_for()
 page.reload()
 btn('Open daily planner').click()
 # Wait for the daily view to mount after a fresh navigation. Assert every
 # persisted row immediately once its input surface is ready.
 page.locator('input[name=task]').wait_for()
 order('DECAB')
 btn('Next').click()
 order('XY')
 btn('Previous').click()
 order('DECAB')
 print("Keyboard focus, mouse drag, exact swaps, separate dates and reload passed.")
 page.get_by_role("combobox",name="Freeze column",exact=True).select_option("title")
 assert page.locator('th.pinnedField').first.inner_text().strip()=="Task"
 btn('Priorities').click()
 assert page.locator(".priorityGrid section").count()==4
 assert page.locator(".priorityGrid button").count()==5
 btn('Timeline').click()
 assert page.locator(".timelineRow").count()==5
 btn('Plan').click()
 page.get_by_role("combobox",name="Freeze column",exact=True).select_option("")
 btn('Column').click()
 label('Column title').fill('Phase')
 page.locator('dialog select').first.select_option('dropdown')
 label('Choices, comma separated').fill('One,Two')
 btn('Save').click()
 label('Phase').select_option('Two')
 axe()
 btn('Cards').click()
 width(390)
 for w in [320,360,390,430,768,1366]:width(w)
 width(320)
 page.screenshot(path='/tmp/cards.png')
 btn("Hold to swap D").press("Space")
 assert btn("Hold to swap D").get_attribute("aria-pressed")=="true"
 page.keyboard.press("Escape")
 assert btn("Hold to swap D").get_attribute("aria-pressed")=="false"
 btn("Hold to swap D").press("Enter")
 btn("Next").click()
 assert btn("Swap here").count()==0
 btn("Previous").click()
 btn("Hold to swap D").press("Space")
 btn("Hold to swap A").press("Space")
 assert page.locator(".card41 strong").all_inner_texts()==list("AECDB")
 btn("Hold to swap A").press("Enter")
 btn("Hold to swap D").press("Enter")
 assert page.locator(".card41 strong").all_inner_texts()==list("DECAB")
 # Chromium sends real touch events to the emulated phone. No hardware is implied.
 touch=page.context.new_cdp_session(page)
 grip=btn("Hold to swap D")
 grip.scroll_into_view_if_needed()
 area=grip.bounding_box()
 touch.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=[dict(x=area['x']+area['width']/2,y=area['y']+area['height']/2)]))
 page.wait_for_timeout(540)
 touch.send("Input.dispatchTouchEvent",dict(type="touchEnd",touchPoints=[]))
 assert grip.get_attribute("aria-pressed")=="true"
 btn('Swap here').first.tap()
 assert page.locator(".card41 strong").all_inner_texts()==list("EDCAB")
 btn("Hold to swap E").press("Enter")
 btn("Hold to swap D").press("Enter")
 assert page.locator(".card41 strong").all_inner_texts()==list("DECAB")
 print("Keyboard and emulated touch hold, cancellation and swapping passed.")
 page.locator('.grip').first.tap()
 page.locator('.grip').first.hover()
 page.mouse.down()
 page.wait_for_timeout(490)
 page.mouse.up()
 btn('Swap here').first.click()
 assert page.locator('.card41 strong').first.inner_text()=='E'
 page.locator('.card41 strong').first.evaluate("""el=>{
 for(const [type,x] of [['touchstart',10],['touchend',160]]){
 const t=new Touch({identifier:1,target:el,clientX:x,clientY:40})
 el.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:[t],changedTouches:[t]}))
 }
 }""")
 assert label('Complete E').is_checked()
 btn('Spreadsheet').click()
 width(320)
 btn('Cards').click()
 width(1366)
 if not page.locator('.sheet').count():btn("Spreadsheet").click()
 # Cloud changes another field on the same row and both devices edit its title.
 btn("Saved").wait_for()
 original=data['board']['items'][0]['title']
 draft_key="veylo.draft."+user['id']
 outage=True
 label('Task name').fill("Device title")
 label('Task name').press("Enter")
 btn("Device draft").wait_for()
 assert data['board']['items'][0]['title']==original
 outage=False
 data['board']['items'][0].update(title="Cloud title",notes="Keep these cloud notes")
 data['revision']+=1
 # A corrupt base is not a reason to withhold the still-readable device copy.
 base_key=draft_key+".base"
 reliable_base=page.evaluate("k=>localStorage.getItem(k)",base_key)
 assert reliable_base
 page.evaluate("k=>localStorage.setItem(k,'{damaged')",base_key)
 page.reload()
 btn("Device draft").click()
 btn("Review cloud changes").click()
 page.get_by_text("No reliable shared revision.",exact=False).wait_for()
 assert not btn("Save reviewed merge").count()
 for side,title in [("device","Device title"),("cloud","Cloud title")]:
  with page.expect_download() as receipt:
   btn("Download "+side+" copy").click()
  with receipt.value.path().open() as saved:
   assert json.load(saved)["items"][0]["title"]==title
 assert data['board']['items'][0]['title']=="Cloud title"
 assert page.evaluate("k=>JSON.parse(localStorage.getItem(k)).items[0].title",draft_key)=="Device title"
 print("Damaged comparison base preserved both downloadable copies and blocked reconciliation.",flush=True)
 page.evaluate("([k,v])=>localStorage.setItem(k,v)",[base_key,reliable_base])
 page.reload()
 btn("Device draft").click()
 page.route("**/assets/restore-*.js",lambda route:route.abort(),times=1)
 btn("Review cloud changes").click()
 page.get_by_text("Could not load the comparison tool.",exact=False).wait_for()
 assert not btn("Save reviewed merge").count()
 for side,title in [("device","Device title"),("cloud","Cloud title")]:
  with page.expect_download() as receipt:
   btn("Download "+side+" copy").click()
  with receipt.value.path().open() as saved:
   assert json.load(saved)["items"][0]["title"]==title
 assert data['board']['items'][0]['title']=="Cloud title"
 assert page.evaluate("k=>JSON.parse(localStorage.getItem(k)).items[0].title",draft_key)=="Device title"
 print("Comparison download failure preserved separate downloadable copies and prevented a merge.",flush=True)
 page.reload()
 btn("Device draft").click()
 btn("Review cloud changes").click()
 btn("Save reviewed merge").wait_for()
 assert btn("Save reviewed merge").is_disabled()
 assert page.get_by_text("Device title",exact=True).first.is_visible()
 assert page.get_by_text("Cloud title",exact=True).first.is_visible()
 btn("Cancel review").click()
 assert data['board']['items'][0]['title']=="Cloud title"
 assert page.evaluate("k=>JSON.parse(localStorage.getItem(k)).items[0].title",draft_key)=="Device title"
 btn("Review cloud changes").click()
 page.get_by_role("radio",name="Keep device",exact=True).check()
 assert btn("Save reviewed merge").is_enabled()
 # An edit after review must block this stale write, leaving the draft in place.
 data['revision']+=1
 data['board']['items'][1]['notes']="Another tab"
 btn("Save reviewed merge").click()
 page.get_by_text("Could not save this review.",exact=False).wait_for()
 assert data['board']['items'][0]['title']=="Cloud title"
 assert page.evaluate("k=>JSON.parse(localStorage.getItem(k)).items[0].title",draft_key)=="Device title"
 btn("Review cloud changes").click()
 page.get_by_role("radio",name="Keep cloud",exact=True).check()
 page.get_by_role("radio",name="Keep device",exact=True).check()
 btn("Save reviewed merge").click()
 btn("Saved").wait_for()
 assert data['board']['items'][0]['title']=="Device title"
 assert data['board']['items'][0]['notes']=="Keep these cloud notes"
 assert data['board']['items'][1]['notes']=="Another tab"
 assert not page.evaluate("k=>localStorage.getItem(k)||localStorage.getItem(k+'.base')",draft_key)
 page.reload()
 btn("Open daily planner").click()
 assert label("Task name").input_value()=="Device title"
 print("Network failure, conflict cancellation, stale review rejection and merged reload passed.")
 width(320)
 btn('Calendar').click()
 page.locator('.cal').wait_for()
 width(320)
 btn('Focus').click()
 label('Custom minutes').fill('1')
 page.clock.install()
 btn('Start').click()
 timer_key="veylo.timer."+user['id']
 running=page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",timer_key)
 # Changing the clock without delivering timer callbacks models a throttled tab.
 page.clock.set_system_time((running['stop']-25000)/1000)
 btn('Pause').evaluate("e=>e.click()")
 paused=page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",timer_key)
 assert paused and paused['stop']==0 and 24<=paused['left']<=25,paused
 page.reload()
 btn('Open daily planner').click()
 btn('Focus').click()
 assert page.get_by_role('heading',name='0:'+str(paused['left'])).is_visible()
 assert label('Focus task').is_disabled()
 btn('Start').click()
 running=page.evaluate("k=>JSON.parse(sessionStorage.getItem(k))",timer_key)
 page.clock.fast_forward(26000)
 page.get_by_text('1 minutes',exact=False).first.wait_for()
 btn('Saved').wait_for()
 assert len(data['board']['sessions'])==1
 # Simulate a refresh after the cloud write but before the timer receipt cleared.
 page.evaluate("([k,v])=>sessionStorage.setItem(k,JSON.stringify(v))",[timer_key,running])
 page.reload()
 btn('Open daily planner').click()
 btn('Focus').click()
 page.clock.fast_forward(1500)
 assert len(data['board']['sessions'])==1
 print("Wall-clock pause, paused reload and duplicate completion prevention passed.",flush=True)
 # The independent break clock must survive view changes and not add focus history.
 page.get_by_text("Break timer & stopwatch",exact=True).click()
 btn("5 min break").click()
 btn("Start clock").click()
 page.clock.fast_forward(35000)
 btn('Tools').click()
 btn('Focus').click()
 page.get_by_text("Break timer & stopwatch",exact=True).click()
 btn("Pause clock").wait_for()
 clock=page.get_by_role("timer")
 value=clock.inner_text()
 minutes,seconds=map(int,value.split(":"))
 assert 0<minutes*60+seconds<=265,value
 btn("Pause clock").click()
 btn("Start clock").wait_for()
 paused_break=clock.inner_text()
 page.reload()
 btn("Open daily planner").click()
 btn("Focus").click()
 page.get_by_text("Break timer & stopwatch",exact=True).click()
 btn("Start clock").wait_for()
 assert page.get_by_role("timer").inner_text()==paused_break
 assert len(data['board']['sessions'])==1
 btn("Reset clock").click()
 assert page.get_by_role("timer").inner_text()=="5:00"
 print("Break clock retained timing across navigation and refresh and stayed outside focus history.",flush=True)
 btn('Tools').click()
 with page.expect_download() as dl:btn('Excel CSV').click()
 assert 'Phase' in dl.value.path().read_text()
 btn('Profile').click()
 page.get_by_role("heading",name="Your profile",level=1,exact=True).wait_for()
 width(320)
 axe()
 label('Preferred name').fill('Sam')
 btn('Save profile').click()
 btn('Saved').wait_for()
 page.reload()
 page.get_by_text('Sam.',exact=False).first.wait_for()
 assert len(data['board']['sessions'])==1
 btn('New task').click()
 label('Name').fill('Verify saved task')
 btn('Create').click()
 btn('Saved').wait_for()
 assert data['board']['items'][-1]['title']=='Verify saved task'
 btn('Profile').click()
 btn('Sign out').click()
 btn('Sign in').wait_for()
 assert not terms.is_checked() and btn('Sign in').is_disabled()
 assert not errors,errors
 print('Browser workflows passed')
