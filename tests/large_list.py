"""Synthetic account, 1,900 mixed-height rows. Run on the local QA build only."""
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

def mock(route):
    req=route.request
    if "settings" in req.url:
        result={"external":{"google":False}}
    elif "/token" in req.url:
        result=dict(user=person,access_token="mock.token.only",refresh_token="fixture",expires_in=3600,token_type="bearer")
    elif "veylo_workspaces" in req.url:
        if req.method=="GET":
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
    page=browser.new_page(viewport=dict(width=1366,height=768),service_workers="block")
    page.set_default_timeout(15000)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("https://*.supabase.co/**",mock)
    event_probe=os.environ.get("VITALS") if engine=="chromium" else None
    page.goto(origin)
    button=lambda name:page.get_by_role("button",name=name,exact=True).first
    page.get_by_label("Email address",exact=True).fill(person["email"])
    page.locator('input[type="password"]').fill("test-only-password")
    page.get_by_role("checkbox",name="I agree to the Terms and Conditions").check()
    button("Sign in").click()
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
    browser.close()
