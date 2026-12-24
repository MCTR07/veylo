"""Run against a local production build. Supabase Auth and REST are simulated."""
from playwright.sync_api import sync_playwright
import os, json, uuid
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/usr/bin/chromium"),args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":1366,"height":850},has_touch=True)
 page.set_default_timeout(3500)
 user=dict(id=str(uuid.uuid4()),email="qa@example.test")
 data={}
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
   print(page.evaluate("async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"))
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
 btn('Sign in').click()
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
  print('Profession and ticket checks passed')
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
 for i,j in [(5,2),(4,1)]:label('Swap position '+str(i)).select_option(index=j-1)
 btn('Saved').wait_for()
 page.reload()
 btn('Open daily planner').click()
 assert page.get_by_label("Task name",exact=True).evaluate_all('els=>els.map(e=>e.value)')==list('DECAB')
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
 btn('Calendar').click()
 page.locator('.cal').wait_for()
 width(320)
 btn('Focus').click()
 label('Custom minutes').fill('1')
 page.clock.install()
 btn('Start').click()
 page.clock.fast_forward(61000)
 page.get_by_text('1 minutes',exact=False).first.wait_for()
 btn('Tools').click()
 with page.expect_download() as dl:btn('Excel CSV').click()
 assert 'Phase' in dl.value.path().read_text()
 btn('Profile').click()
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
