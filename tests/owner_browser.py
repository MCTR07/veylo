"""Mock Supabase responses, not real MFA/production sessions. Run with Vite preview."""
from playwright.sync_api import sync_playwright
import os,uuid,json
APP=os.getenv("APP","http://127.0.0.1:3178")
widths=[320,360,390,430,768,1024,1280,1366,1440,1536,1920,2560]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--no-sandbox"])
 page=browser.new_page(viewport={"width":1366,"height":850},has_touch=True,service_workers="block")
 page.set_default_timeout(7000)
 uid=str(uuid.uuid4());other=str(uuid.uuid4());user={"id":uid,"email":"owner@example.test"};record={}
 is_owner=True;elevated=False;calls=[];flags={"teams":True,"category_suggestions":True};announcements=[];maintenance=False;errors=[]
 def mock(route):
  global elevated,maintenance
  req=route.request;url=req.url;payload=req.post_data_json if req.method=="POST" else {};out={}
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
  elif "veylo_workspaces" in url:
   if req.method=="GET":out=[record] if record else []
   else:
    record.update(payload,owner=uid);record.setdefault("revision",1);out=record
  route.fulfill(json=out)
 page.route("https://*.supabase.co/**",mock)
 page.on("pageerror",lambda e:errors.append(str(e)))
 btn=lambda s:page.get_by_role("button",name=s,exact=True).first
 page.goto(APP)
 page.locator('input[type=email]').fill(user["email"]);page.locator('input[type=password]').fill("mockpassword")
 page.get_by_role("checkbox",name="I agree to the Terms and Conditions").check();btn("Sign in").click()
 page.get_by_label("Preferred name",exact=True).fill("Owner QA");btn("Continue").click();btn("Start planning").click()
 btn("Dismiss").click()
 btn("Owner Control Center").click()
 page.get_by_role("heading",name="Verify your identity").wait_for()
 assert page.get_by_role("button",name="Users",exact=True).count()==0
 # Simulate a server-verified MFA session; enrollment/code verification requires real owner login.
 elevated=True;page.evaluate("window.dispatchEvent(new Event('focus'))")
 btn("Overview").wait_for()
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
 assert not errors,errors
 print(f"Owner console: {len(widths)*5} responsive layout checks, MFA gate, regular-user navigation, confirmation and action flows passed (mock backend).")
 browser.close()
