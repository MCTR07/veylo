"""Synthetic account, 1,900 mixed-height rows. Run on the local QA build only."""
import datetime
import json
import os
import subprocess
import time
import uuid

from playwright.sync_api import sync_playwright

origin = os.environ.get("APP","http://127.0.0.1:3178")
assert origin.startswith(("http://127.0.0.1:", "http://localhost:"))
person = {"id":str(uuid.uuid4()),"email":"large@example.test"}
count = 1900
tasks = [
    dict(id=i,title=f"Entry {i:04}",group="inbox",date="2026-12-27",
         owner="Me",priority=i%4,status=0,type="Task",height=40+(i%5)*9)
    for i in range(1,count+1)
]
board = json.loads(subprocess.check_output([
    "node","--input-type=module","-e",
    "import {defaults} from './src/dailyModel.ts';console.log(JSON.stringify(defaults))"
]))
board.update(v4=True,example=False,counter=count+1,items=tasks,
             profile=dict(name="Test",theme="system",days=[1,2,3,4,5]))
stored = dict(owner=person["id"],revision=1,board=board)
errors=[]
renewals=[]
reads=[]

def mock(route):
    req=route.request
    if "settings" in req.url:
        result={"external":{"google":False}}
    elif "/token" in req.url:
        if "grant_type=refresh_token" in req.url: renewals.append(True)
        result=dict(user=person,access_token="mock.token.only",refresh_token="fixture",expires_in=3600,token_type="bearer")
    elif "veylo_control_state" in req.url:
        result=dict(owner=False,elevated=False,suspended=False,maintenance=False,
                    flags=dict(teams=True,category_suggestions=True),announcements=[])
    elif "veylo_workspaces" in req.url:
        if req.method=="GET":
            reads.append(True)
            result=[stored]
        else:
            assert req.method=="PATCH" and "revision=eq."+str(stored["revision"]) in req.url
            stored.update(req.post_data_json)
            result=stored
    else:
        result={}
    route.fulfill(json=result)

with sync_playwright() as pw:
    engine=os.getenv("ENGINE","chromium")
    opts={"executable_path":os.getenv("CHROMIUM")} if engine=="chromium" else {}
    browser=getattr(pw,engine).launch(**opts)
    event_probe=os.environ.get("VITALS") if engine=="chromium" else None
    def sign_in(now=None,path="/"):
        context=browser.new_context(viewport=dict(width=1366,height=768),service_workers="block",timezone_id="UTC")
        page=context.new_page()
        page.context.add_init_script("""
            window.displays=[];
            window.noticeInstances=[];
            window.noticeClicks=[];
            window.open=(...args)=>{noticeClicks.push(args);return null};

            Object.defineProperty(window,"Notification",{configurable:true,value:class {
              static permission=location.search==="?view=insights"?"granted":"denied";
              static async requestPermission(){return this.permission}
              constructor(title,options){displays.push([title,options]);noticeInstances.push(this)}
              close(){this.closed=true}
            }});
        """)
        page.set_default_timeout(15000)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.context.route("https://*.supabase.co/**",mock)
        if now: page.clock.set_fixed_time(now)
        before_login_reads=len(reads)
        page.goto(origin+path)
        page.get_by_label("Email address",exact=True).wait_for()
        assert len(reads)==before_login_reads
        button=lambda name:page.get_by_role("button",name=name,exact=True).first
        page.get_by_label("Email address",exact=True).fill(person["email"])
        page.locator('input[type="password"]').fill("test-only-password")
        page.get_by_role("checkbox",name="I agree to the Terms and Conditions").check()
        button("Sign in").click()
        return page
    page=sign_in()
    button=lambda name:page.get_by_role("button",name=name,exact=True).first
    work=page.locator("aside").get_by_role("button",name="All work")
    work.wait_for()
    if event_probe:
        page.add_script_tag(path=event_probe)
        page.evaluate("()=>{window.samples=[];webVitals.onINP(m=>samples.push(m.value),{reportAllChanges:true})}")
    start=time.monotonic()
    work.click()
    names=page.locator('input[aria-label="Edit name"]')
    if os.getenv("LIST_DIAGNOSTIC"):
        print("diagnostics",errors,page.evaluate("()=>[document.querySelectorAll('.row').length,document.body.innerText.slice(0,350)]"),flush=True)
    names.first.wait_for()
    page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    elapsed=round(1000*(time.monotonic()-start))
    mounted=names.count()
    print(engine, "work-list open including automation (ms)",elapsed,"mounted rows",mounted,flush=True)
    page.wait_for_timeout(500)
    if event_probe:
        print("Load interaction samples (ms)",page.evaluate("samples"),flush=True)
    assert 1 < mounted < 75, mounted
    view=page.locator(".windowed").first
    assert names.first.input_value()=="Entry 0001"
    names.first.fill("Kept while scrolling")
    view.evaluate("el=>el.scrollTop=el.scrollHeight")
    page.wait_for_function("()=>document.querySelector('[data-row-id=\"1900\"]')")
    assert page.evaluate("document.activeElement.value")=="Kept while scrolling"
    page.keyboard.press("Enter")
    button("Saved").wait_for()
    assert stored["board"]["items"][0]["title"]=="Kept while scrolling"
    assert names.last.input_value()=="Entry 1900"
    names.last.fill("Last row changed")
    names.last.press("Enter")
    button("Saved").wait_for()
    assert stored["board"]["items"][-1]["title"]=="Last row changed"
    assert len(stored["board"]["items"])==count
    query=page.get_by_label("Search work",exact=True)
    query.fill("Entry 0950")
    page.wait_for_function("()=>document.querySelectorAll('[aria-label=\"Edit name\"]').length===1")
    assert names.first.input_value()=="Entry 0950"
    query.press("Escape")
    view.wait_for()
    page.wait_for_function("()=>document.querySelector('[data-row-id=\"1\"]')")
    page.get_by_role("checkbox",name="Select category").check()
    assert page.get_by_role("checkbox",name="Select Kept while scrolling").is_checked()
    view.evaluate("el=>el.scrollTop=el.scrollHeight")
    last=page.get_by_role("checkbox",name="Select Last row changed")
    last.wait_for()
    assert last.is_checked()
    page.get_by_role("checkbox",name="Select category").uncheck()
    page.set_viewport_size(dict(width=390,height=844))
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    view.focus()
    view.press("Home")
    page.wait_for_function("()=>document.querySelector('[data-row-id=\"1\"]')")
    assert names.first.input_value()=="Kept while scrolling"
    page.wait_for_timeout(500)
    if event_probe:
        print("Observed INP samples for this scripted view (ms)",page.evaluate("samples"),flush=True)
    assert not errors,errors
    page.reload()
    page.set_viewport_size(dict(width=1366,height=768))
    work.click()
    assert names.first.input_value()=="Kept while scrolling"
    query.fill("Last row changed")
    query.press("Enter")
    page.wait_for_function("()=>document.querySelectorAll('[aria-label=\"Edit name\"]').length===1")
    assert names.first.input_value()=="Last row changed"
    print("Mixed heights, focus retention, first and last edits, search, bulk selection, mobile and reload passed.")

    # Keep real interaction timings above. This new synthetic session uses
    # a fixed clock for both the login and the one-hour reminder snooze.
    page.close()
    page=sign_in(datetime.datetime(2026,12,27,10,tzinfo=datetime.timezone.utc))
    daily=page.locator("aside").get_by_role("button",name="Daily planner")
    def open_day():
        daily.click()
        page.get_by_label("Start date",exact=True).fill("2026-12-27")
    open_day()
    positions=page.locator('input[aria-label^="Swap position "]')
    positions.first.wait_for()
    assert positions.count()==40
    assert page.locator(".sheet option").count()<1000
    positions.first.fill("1901")
    positions.first.press("Enter")
    assert not positions.first.evaluate("el=>el.validity.valid")
    positions.first.fill("1900")
    positions.first.press("Enter")
    button("Saved").wait_for()
    def order():
        return [r["id"] for r in stored["board"]["items"]]
    expected=[1900,*range(2,1900),1]
    assert order()==expected
    assert page.evaluate("document.activeElement.getAttribute('aria-label')")=="Swap position 1"
    assert page.get_by_label("Task name",exact=True).first.input_value()=="Last row changed"
    page.get_by_label("Task page for 2026-12-27").select_option("47")
    assert positions.count()==20
    assert page.get_by_label("Task name",exact=True).last.input_value()=="Kept while scrolling"
    button("Previous tasks").click()
    positions.last.press("Alt+ArrowDown")
    button("Saved").wait_for()
    expected[1879],expected[1880]=expected[1880],expected[1879]
    assert order()==expected
    assert page.evaluate("document.activeElement.getAttribute('aria-label')")=="Swap position 1881"
    page.set_viewport_size(dict(width=320,height=640))
    page.locator(".card41").first.wait_for()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    positions.first.fill("1")
    positions.first.press("Enter")
    button("Saved").wait_for()
    expected[0],expected[1880]=expected[1880],expected[0]
    assert order()==expected
    page.set_viewport_size(dict(width=1366,height=768))
    page.reload()
    open_day()
    assert page.get_by_label("Task name",exact=True).first.input_value()=="Entry 1880"
    assert not errors,errors
    print("1,900-row daily spreadsheet and card paging, cross-page swaps, validation, focus and reload passed.")
    insights=page.locator("aside").get_by_role("button",name="Insights",exact=True)
    insights.click()
    def counts(unread,total=count):
        page.get_by_text(f"{unread} unread of {total}",exact=True).wait_for()
    counts(count)
    assert page.get_by_role("button",name="Snooze",exact=True).count()==40
    page.get_by_label("Reminder page").select_option("47")
    assert page.get_by_role("button",name="Snooze",exact=True).count()==20
    page.set_viewport_size(dict(width=320,height=640))
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.set_viewport_size(dict(width=1366,height=768))
    page.get_by_text("Reminder preferences",exact=True).click()
    button("Enable browser reminders").click()
    page.get_by_text("Browser notifications are unavailable",exact=False).wait_for()
    assert not stored["board"].get("alerts",{}).get("desktop")
    page.evaluate("Notification.permission='granted'")
    button("Enable browser reminders").click()
    button("Saved").wait_for()
    page.wait_for_function("()=>window.displays.length===1")
    assert page.evaluate("displays[0][0]")=="Veylo · 1900 reminders"
    assert "Entry" not in page.evaluate("JSON.stringify(displays)")
    # Simulate native-click callback without allowing a real desktop popup.
    # The originating board must not navigate or reread its cloud snapshot.
    before_click_reads=len(reads)
    page.evaluate("noticeInstances[0].onclick()")
    assert page.evaluate("noticeClicks")==[["/?view=insights","_blank","noopener,noreferrer"]]
    assert page.evaluate("noticeInstances[0].closed")
    assert len(reads)==before_click_reads
    page.get_by_role("heading",name="Insights",exact=True).wait_for()
    if engine=="chromium": assert page.evaluate("!!navigator.locks")
    if page.evaluate("!!navigator.locks"):
        # A second tab uses the ordinary sign-in gate and its own session
        # storage. The same account must not get the already issued alerts.
        other=page.context.new_page()
        other.on("pageerror",lambda e:errors.append(str(e)))
        other.set_default_timeout(15000)
        before_other_reads=len(reads)
        other.goto(origin+"/?view=insights")
        other.get_by_label("Email address",exact=True).wait_for()
        assert len(reads)==before_other_reads
        other.get_by_label("Email address",exact=True).fill(person["email"])
        other.locator('input[type="password"]').fill("test-only-password")
        other.get_by_role("checkbox",name="I agree to the Terms and Conditions").check()
        other.get_by_role("button",name="Sign in",exact=True).first.click()
        other.get_by_role("heading",name="Insights",exact=True).wait_for()
        assert other.evaluate("Notification.permission")=="granted"
        other.wait_for_timeout(750)
        assert other.evaluate("displays.length")==0, "duplicate in second tab"
        other.close()
        print("Same-account second tab did not repeat delivered reminders.",flush=True)
    button("Mark all as read").click()
    button("Saved").wait_for()
    counts(0)
    assert len(set(stored["board"]["seen"]))==count
    assert len(stored["board"]["noticeHistory"])==100
    assert button("Mark all as read").is_disabled()
    button("Mark unread").click()
    button("Saved").wait_for()
    counts(1)
    assert page.evaluate("displays.length")==1
    button("Mark read").click()
    button("Saved").wait_for()
    button("Snooze").click()
    button("Saved").wait_for()
    counts(0,count-1)
    assert len(stored["board"]["seen"])==count-1
    assert stored["board"]["noticeHistory"][0]["action"]=="Snoozed"
    # Authentication can finish first on a cold cache. Hold the planner
    # script until React has actually mounted the loading view.
    if engine=="webkit":
        # A warm WebKit reload can reuse the module without a new request.
        # Delay any actual download without depending on a transient paint.
        def slow_module(route):
            time.sleep(0.6)
            route.continue_()
        page.route("**/assets/Planner-*.js",slow_module,times=1)
        page.reload()
    else:
        held=[]
        page.route("**/assets/Planner-*.js",lambda route:held.append(route),times=1)
        page.reload(wait_until="domcontentloaded")
        page.get_by_text("Loading your planner…",exact=True).wait_for()
        assert len(held)==1
        held[0].continue_()
    insights.click()
    counts(0,count-1)
    before_reads, before_renewals=len(reads),len(renewals)
    page.clock.set_fixed_time(datetime.datetime(2026,12,27,12,tzinfo=datetime.timezone.utc))
    page.evaluate("Notification.permission='granted'")
    page.get_by_text("Reminder preferences",exact=True).click()
    page.get_by_label("Advance reminder").select_option("15")
    button("Saved").wait_for()
    assert stored["board"]["alerts"]["lead"]==15
    counts(1)
    page.wait_for_function("()=>window.displays.length===1")
    assert page.evaluate("displays[0][0]")=="Veylo · 1 reminder"
    button("Disable browser reminders").click()
    button("Saved").wait_for()
    assert not stored["board"]["alerts"]["desktop"]
    assert len(renewals)>before_renewals
    assert len(reads)==before_reads
    page.get_by_role("heading",name="Insights",exact=True).wait_for()
    print("Slow planner download and token renewal kept Insights open without a second board read.",flush=True)
    page.goto(origin+"/?view=insights",wait_until="domcontentloaded")
    page.get_by_role("heading",name="Insights",exact=True).wait_for()
    counts(1)
    assert page.evaluate("location.search")==""
    fresh=sign_in(path="/?view=insights")
    fresh.get_by_role("heading",name="Insights",exact=True).wait_for()
    assert fresh.evaluate("location.search")==""
    fresh.context.close()
    print("Reminder click route opened authenticated Insights and consumed its navigation query.",flush=True)
    assert not errors,errors
    print("1,900 reminders, privacy, denied and granted simulated permission, read/unread, reload and one snoozed return passed.")
    browser.close()
