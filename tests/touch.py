"""Mobile browser emulation. Android entries are representative CSS sizes only."""
from playwright.sync_api import sync_playwright
import os
families={
 'Galaxy S24 / S25 / S26':[(360,780),(384,832),(412,892)],
 'Galaxy Plus / Ultra / FE':[(384,854),(412,915),(432,960)],
 'Galaxy Z Fold / Flip':[(280,653),(344,882),(360,880),(673,841),(768,884),(853,932)],
 'OnePlus 13 / 13R / 13s':[(360,800),(393,873),(412,915)],
 'OnePlus 15 / 15R':[(384,854),(424,942)],
 'iQOO 15 / 15s / 16 / 16s':[(360,800),(393,873),(412,919),(450,1000)]
}
with sync_playwright() as pw:
 for engine in os.getenv('TOUCH_ENGINES', 'chromium webkit').split():
  b=getattr(pw,engine).launch(**({'executable_path':os.environ.get('CHROMIUM'),'args':['--no-sandbox']} if engine=='chromium' else {}))
  if engine=='webkit':
   cases=[(name,dict(profile)) for name,profile in pw.devices.items() if name.startswith('iPhone')]
  else:
   cases=[(family,dict(viewport=dict(width=w,height=h),is_mobile=True,device_scale_factor=3,has_touch=True)) for family,pairs in families.items() for size in pairs for w,h in (size,size[::-1])]
  for name,opts in cases:
   opts.pop('default_browser_type',None)
   page=b.new_page(**opts)
   page.set_default_timeout(6000)
   page.route('https://*.supabase.co/**',lambda r:r.fulfill(json={'external':{'google':True}}))
   page.goto(os.environ['APP'])
   g=page.get_by_role('button',name='Continue with Google')
   g.wait_for()
   for action in ['Sign in','Create account']:
    btn=page.get_by_role('button',name=action,exact=True)
    assert btn.is_disabled() and g.is_disabled()
    page.get_by_text('I agree to the Terms and Conditions').tap()
    assert btn.is_enabled() and g.is_enabled()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(name,opts['viewport'])
    if action=='Sign in':page.get_by_text('New to Veylo? Create an account').tap()
   page.close()
  print(engine,len(cases),'touch profiles passed',flush=True)
  b.close()
