"""Responsive regression suite. Serve dist on APP. Auth and data use local fixtures."""
from playwright.sync_api import sync_playwright
import os,sys,uuid
engine=sys.argv[1]
# CSS pixels, not hardware resolution or a guarantee about manufacturer settings.
laptop=[(1024,640),(1152,720),(1280,720),(1280,800),(1366,768),(1440,900),(1470,956),(1512,982),(1536,864),(1536,960),(1600,900),(1600,1000),(1680,1050),(1728,1117),(1920,1200),(2560,1600)]
monitor=[(1920,1080),(2560,1080),(2560,1440),(3440,1440),(3840,2160),(1080,1920)]
android=[(360,720),(360,780),(360,800),(360,846),(375,812),(384,824),(384,832),(384,854),(393,873),(400,890),(411,891),(412,892),(412,915),(412,919),(424,942),(432,960),(450,1000)]
fold=[(280,653),(320,875),(344,882),(360,880),(374,906),(673,841),(690,829),(768,884),(800,900),(812,960),(853,932)]
tablet=[(600,960),(768,1024),(820,1180),(821,1180),(834,1194),(1024,1366)]
compact=[(320,480),(320,568),(375,667),(375,812),(390,844),(393,852),(402,874),(414,896),(420,912),(428,926),(430,932),(440,956)]
with sync_playwright() as pw:
 ios={name:(d['viewport']['width'],d['viewport']['height']) for name,d in pw.devices.items() if name.startswith('iPhone')}
 sizes=set(android+fold+tablet+compact+list(ios.values()))
 sizes=sorted(sizes|{(h,w) for w,h in sizes}|set(laptop+monitor))
 if os.getenv('FAST'):sizes=[(280,653),(320,568),(390,844),(768,884),(821,1180),(932,430),(1366,768)]
 print(engine,len(sizes),'sizes',len(ios),'iPhone presets including orientations',flush=True)
 opts=dict(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox']) if engine=='chromium' else {}
 b=getattr(pw,engine).launch(**opts)
 page=b.new_page(viewport=dict(width=1366,height=768),has_touch=True)
 page.set_default_timeout(6000)
 user=dict(id=str(uuid.uuid4()),email='qa@example.test')
 data={}
 errors=[]
 def mock(route):
  req=route.request
  if 'settings' in req.url:out={'external':{'google':True}}
  elif 'token' in req.url:out=dict(access_token="mock.token.only",refresh_token="test",user=user,expires_in=3600,token_type="bearer")
  elif req.method=='GET':out=[data] if data else []
  else:
   data.update(req.post_data_json,owner=user['id'])
   data.setdefault('revision',1)
   out=data
  route.fulfill(json=out)
 page.route('https://*.supabase.co/**',mock)
 page.on("pageerror",lambda e:errors.append(str(e)))
 btn=lambda t:page.get_by_role('button',name=t,exact=True).first
 stages=[]
 def check(name):
  stages.append(name)
  issues=[]
  for w,h in sizes:
   page.set_viewport_size(dict(width=w,height=h))
   problems=page.evaluate("""()=> {
     const issues=[],q=s=>document.querySelector(s)
     if(document.documentElement.scrollWidth>innerWidth+1) issues.push('page+'+(document.documentElement.scrollWidth-innerWidth))
     for(let el of document.querySelectorAll('dialog[open],.dock,.auth form,.entry,.termsGate,.cal,.periods,.dayblock,.personal,.greet,.widgets,.ticketQueues,.card41,header,.tools,.hero,.tabs,.dates')){
       if(!el.clientWidth||el.matches('.tabs'))continue
       if(el.scrollWidth>el.clientWidth+2)issues.push((el.className || el.tagName)+'+'+(el.scrollWidth-el.clientWidth))
       const r=el.getBoundingClientRect()
       if(el.matches('dialog,.dock')&&(r.top< -1||r.bottom>innerHeight+1))issues.push('height')
     }
     const compact=innerWidth<=820||(innerWidth<=1024&&innerHeight<=500);if(q('.dock')&&compact&&q('.dock').clientWidth===0)issues.push('dock')
     if(q('.dock')&&!compact&&!q('aside').clientWidth)issues.push('sidebar')
     return issues
   }""")
   if problems:issues.append((w,h,problems))
   if os.environ.get('SHOTS') and (w,h) in [(280,653),(390,844),(1366,768),(932,430)]:
    page.screenshot(path='/tmp/'+engine+'-'+name+str(w)+'.png')
  page.set_viewport_size(dict(width=1366,height=768))
  print(name,len(issues),issues[:5],flush=True)
  if issues:errors.append((name,issues))
 page.goto(os.environ['APP'])
 btn('Continue with Google').wait_for()
 # Force the wider default font used by hosted runners. Simulate zoom and a reduced viewport.
 def scale_test():
  for w,h,zoom in [(280,653,1),(320,280,1),(480,640,1.25),(768,1024,2)]:
   page.set_viewport_size(dict(width=w,height=h))
   style=page.add_style_tag(content=f"html{{zoom:{zoom}}} .auth form{{font-family:'DejaVu Sans',sans-serif;font-size:18px}}")
   try:
    failures=page.evaluate("""() => [...document.querySelectorAll('html,.auth,.auth form,.auth button,.auth .entry,.auth .termsGate')].filter(x=>x.scrollWidth>x.clientWidth+2).map(x=>x.className||x.tagName)""")
    assert not failures,(w,h,zoom,failures)
   finally:
    style.evaluate('el=>el.remove()')
  page.set_viewport_size(dict(width=1366,height=768))
 scale_test()
 check('login')
 btn('New to Veylo? Create an account').click()
 scale_test()
 print('Eight font and CSS zoom checks passed',flush=True)
 check('signup')
 btn('Back to sign in').click()
 page.locator('input[type=email]').fill(user['email'])
 page.locator('input[type=password]').fill('mock-password')
 page.get_by_role('checkbox',name='I agree to the Terms and Conditions').check()
 btn('Sign in').click()
 page.get_by_label('Preferred name').fill('Rushi')
 page.get_by_text('Personal details & schedule',exact=True).click()
 page.get_by_role('combobox',name='Profession').select_option('IT employee')
 check('onboarding')
 btn('Continue').click()
 btn('Start planning').click()
 check('home')
 btn('Hide Home').click()
 btn('Reveal Home').wait_for()
 check('privacy')
 btn('Reveal Home').click()
 btn('Open daily planner').click()
 page.locator('input[name=task]').fill('Review the quarterly presentation and update the project notes')
 page.locator('input[name=task]').press('Enter')
 check('planner')
 for w in (390,900,360,1440):
  page.set_viewport_size(dict(width=w,height=800))
  page.locator('.card41' if w<=820 else '.sheet').first.wait_for()
 btn('Calendar').click()
 check('calendar')
 btn('Focus').click()
 check('focus')
 btn('Tickets').click()
 btn('New ticket').click()
 check('editor')
 page.get_by_label('Name',exact=True).fill('Investigate workstation connection request')
 btn('Create').click()
 check('tickets')
 btn('Board').click()
 check('board')
 page.locator('aside .profile').click()
 page.get_by_role('heading',name='Your profile',level=1,exact=True).wait_for()
 check('profile')
 print(engine,b.version,len(stages)*len(sizes),'checks',len(errors),'problem groups')
 assert not errors,str(errors)[:1200]
