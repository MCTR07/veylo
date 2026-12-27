"""Isolated WebAuthn exercise. Real Chromium virtual device, local verification,
simulated Supabase REST and MFA. No real accounts, OTPs or credentials."""
import json
import os
import secrets
import time
import uuid
from urllib.parse import urlsplit, parse_qs

import jwt
from playwright.sync_api import sync_playwright
import webauthn as wa
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria, ResidentKeyRequirement,
    UserVerificationRequirement, PublicKeyCredentialDescriptor,
)

origin = os.environ.get("APP", "http://localhost:3181")
assert urlsplit(origin).hostname == "localhost"
test_id = lambda: str(uuid.uuid4())
uid, factor, grant, key_id = [test_id() for _ in range(4)]
test_secret = secrets.token_bytes(32)
stamp = "2026-12-26T10:00:00Z"
person = dict(id=uid, email="security@example.test", factors=[
    dict(id=factor, factor_type="totp", status="verified")])
keys, grants = [], [dict(client=dict(name="Calendar QA", id=grant), scopes=["email"], granted_at=stamp)]
board, pending, calls, errors = {}, {}, [], []
registered = None
elevated = False
session_access = "active"
uv = UserVerificationRequirement.REQUIRED


def local_session(level):
    global elevated
    elevated = level == "aal2"
    proof = jwt.encode(dict(aal=level, sub=uid, exp=int(time.time())+3600, amr=[]), test_secret, algorithm="HS256")
    return dict(user=person, access_token=proof, refresh_token="fixture", token_type="bearer", expires_in=3600)


def fake_api(route):
    global registered, elevated
    request = route.request
    url = urlsplit(request.url)
    path = url.path.split("/v1/")[-1]
    method = request.method
    data = request.post_data_json if request.post_data else {}
    result = {}
    calls.append(path)
    if path == "settings":
        result = dict(external=dict(google=False))
    elif path == "token":
        result = local_session("aal2")
    elif path == "logout":
        elevated = False
    elif path == "user":
        result = person
    elif path == "passkeys/registration/options":
        assert elevated
        options = wa.generate_registration_options(rp_id="localhost",rp_name="Veylo QA",user_id=uuid.UUID(uid).bytes,user_name=person["email"],
            authenticator_selection=AuthenticatorSelectionCriteria(resident_key=ResidentKeyRequirement.REQUIRED,user_verification=uv))
        ref = test_id()
        pending[ref] = options.challenge
        result = dict(challenge_id=ref,options=json.loads(wa.options_to_json(options)),expires_at=int(time.time())+90)
    elif path == "passkeys/registration/verify":
        assert elevated
        registered = wa.verify_registration_response(credential=data['credential'],
            expected_challenge=pending.pop(data["challenge_id"]),expected_origin=origin,
            expected_rp_id="localhost",require_user_verification=True)
        result = dict(id=key_id, friendly_name="QA device", created_at=stamp)
        keys.append(result)
    elif path == "passkeys/authentication/options":
        assert registered and keys
        options = wa.generate_authentication_options(rp_id="localhost", user_verification=uv,
            allow_credentials=[PublicKeyCredentialDescriptor(id=registered.credential_id)])
        ref = test_id()
        pending[ref] = options.challenge
        result = dict(challenge_id=ref, options=json.loads(wa.options_to_json(options)), expires_at=int(time.time())+90)
    elif path == "passkeys/authentication/verify":
        verified = wa.verify_authentication_response(credential=data['credential'],
            expected_challenge=pending.pop(data["challenge_id"]),expected_origin=origin,
            expected_rp_id="localhost", credential_public_key=registered.credential_public_key,
            credential_current_sign_count=registered.sign_count,require_user_verification=True)
        assert verified.credential_id == registered.credential_id
        result = local_session("aal1")
    elif path == "passkeys":
        assert elevated and method=="GET"
        result=keys
    elif path == "passkeys/"+key_id:
        assert elevated
        if method=="PATCH":
            keys[0]["friendly_name"]=data["friendly_name"]
            result=keys[0]
        else:
            assert method=="DELETE"
            keys.clear()
    elif path == "user/oauth/grants":
        assert elevated
        if method=="DELETE":
            assert parse_qs(url.query)["client_id"]==[grant]
            grants.clear()
        else:
            result=grants
    elif path == "factors/"+factor+"/challenge":
        result=dict(id=test_id(),type="totp",expires_at=int(time.time())+60)
    elif path == "factors/"+factor+"/verify":
        if data.get("code")!="123456":
            return route.fulfill(status=400,json=dict(message="Invalid test code"))
        result=local_session("aal2")
    elif path == "rpc/veylo_control_state":
        result=dict(owner=False,elevated=False,suspended=False,maintenance=False,flags=dict(teams=False),announcements=[])
    elif path == "rpc/veylo_devices":
        if session_access=="denied":
            return route.fulfill(status=403,json={"code":"42501","message":"Access denied"})
        if session_access=="offline":
            return route.abort()
        result=[] if session_access=="missing" else [dict(id=key_id,current=True,started=stamp,mfa=elevated)]
    elif path == "rpc/veylo_security":
        result=dict(strong=elevated,sessions=1,last=stamp)
    elif path == "rpc/veylo_terms":
        assert data==dict(policy_version="2026-12")
    elif path == "veylo_workspaces":
        assert elevated,"Workspace read before MFA"
        if method=="GET":
            result=[board] if board else []
        else:
            board.update(data,owner=uid)
            board.setdefault("revision",1)
            result=board
    else:
        errors.append(path)
        return route.abort()
    route.fulfill(json=result)


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(viewport=dict(width=1366,height=820),service_workers="block")
    page.set_default_timeout(8500)
    page.on("pageerror",lambda e:errors.append(str(e)))
    cdp=page.context.new_cdp_session(page)
    cdp.send("WebAuthn.enable")
    device=cdp.send("WebAuthn.addVirtualAuthenticator",{"options":{
        "protocol":"ctap2","transport":"internal","hasResidentKey":True,
        "hasUserVerification":True,"isUserVerified":True,"automaticPresenceSimulation":True}})
    page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page.route("https://veylotest.supabase.co/**",fake_api)
    button=lambda name: page.get_by_role("button",name=name,exact=True).first
    terms=page.get_by_role("checkbox",name="I agree to the Terms and Conditions")
    page.goto(origin)
    guard_only=os.getenv("GUARD_ONLY")=="1"
    if guard_only:
        session_access="denied"
        assert not button("Sign in with a passkey").count()
    else:
        assert button("Sign in with a passkey").is_disabled()
    page.get_by_label("Email address",exact=True).fill(person["email"])
    page.locator("input[type=password]").fill("synthetic-password")
    terms.check()
    button("Sign in").click()
    if guard_only:
        message=page.get_by_text("Could not verify your session.",exact=False)
        message.wait_for()
        assert "rpc/veylo_devices" in calls and "veylo_workspaces" not in calls
        assert not page.locator("aside").count()
        session_access="active"
        button("Retry").click()
        page.get_by_label("Preferred name",exact=True).wait_for()
        assert "veylo_workspaces" in calls and not errors,errors
        print("Preview without an MFA feature flag verified the session before the first workspace read.")
        browser.close()
        raise SystemExit(0)
    page.get_by_label("Preferred name",exact=True).fill("Security QA")
    button("Continue").click()
    button("Start planning").click()
    button("Dismiss").click()
    button("Security Center").click()
    button("Add passkey").wait_for()
    page.once("dialog",lambda d:d.dismiss())
    button("Add passkey").click()
    assert "passkeys/registration/options" not in calls
    page.once("dialog",lambda d:d.accept())
    button("Add passkey").click()
    page.get_by_text("QA device",exact=True).click()
    assert registered is not None
    page.get_by_label("Passkey name").fill("QA renamed")
    button("Rename passkey").click()
    page.get_by_text("QA renamed",exact=True).wait_for()
    page.once("dialog",lambda d:d.dismiss())
    button("Revoke access for Calendar QA").click()
    assert len(grants)==1
    page.once("dialog",lambda d:d.accept())
    button("Revoke access for Calendar QA").click()
    page.get_by_text("No applications authorized.",exact=True).wait_for()
    assert not grants
    print("Virtual WebAuthn registration, name change, app consent and cancellation passed.",flush=True)
    page.once("dialog",lambda d:d.accept())
    button("Sign out everywhere").click()
    button("Sign in with a passkey").wait_for()
    assert button("Sign in with a passkey").is_disabled()
    reads=calls.count("veylo_workspaces")
    terms.check()
    button("Sign in with a passkey").click()
    page.get_by_label("Authenticator code").fill("100000")
    button("Verify sign-in").click()
    page.get_by_text("Verification failed.",exact=False).wait_for()
    assert calls.count("veylo_workspaces")==reads and not elevated
    page.get_by_label("Authenticator code").fill("123456")
    button("Verify sign-in").click()
    button("Security Center").click()
    page.get_by_text("QA renamed",exact=True).click()
    assert not pending and elevated and calls.count("veylo_workspaces")>reads
    page.once("dialog",lambda d:d.dismiss())
    button("Remove passkey").click()
    assert len(keys)==1
    page.once("dialog",lambda d:d.accept())
    button("Remove passkey").click()
    page.get_by_text("No passkeys registered.",exact=True).wait_for()
    assert not keys and not errors and calls.count("rpc/veylo_terms")>=2,errors
    assert "credential" not in json.dumps(board) and "QA renamed" not in json.dumps(board)
    cdp.send("WebAuthn.removeVirtualAuthenticator",device)
    print("Local assertion verification, terms gate, rejected MFA, subsequent step-up and passkey removal passed.")
    if os.getenv("VITE_TASK_SYNC")=="enabled":
        flow=[]
        state=secrets.token_urlsafe(32)
        link={"connected":False}
        def refresh_tasks(route):
            request=route.request
            payload=request.post_data_json
            action=payload["action"]
            assert request.method=="POST" and request.headers["authorization"].startswith("Bearer ")
            assert payload["space"] is None and payload["service"]=="Google Tasks"
            flow.append(action)
            if action=="start":
                return route.fulfill(json={"url":f"https://accounts.google.com/o/oauth2/v2/auth?state={state}&redirect_uri={origin}/google-task-callback.html"})
            if action=="finish":
                assert payload["state"]==state and payload["code"]=="local-test-only"
                link.update(connected=True,frequency=0)
            if action=="schedule":
                assert payload["frequency"]==15
                link.update(frequency=15,checkedAt="2025-01-01T00:00:00Z")
            if action in ("automatic","read"):
                link.update(checkedAt="2030-01-01T00:00:00Z")
                return route.fulfill(json={**link,"tasks":[{"id":"server-1","title":"Local check","due":"2027-01-10T00:00:00Z","status":"needsAction"}]})
            if action=="remove":
                assert payload["revoke"] is False
                link.update(connected=False,frequency=0)
            route.fulfill(json=link)
        def fake_consent(route):
            route.fulfill(status=302,headers={"Location":origin+"/google-task-callback.html?code=local-test-only&state="+state})
        page.route(origin+"/api/task-sync",refresh_tasks)
        page.context.route("https://accounts.google.com/**",fake_consent)
        page.locator("aside").get_by_role("button",name="Integrations",exact=True).click()
        page.get_by_role("combobox",name="Service",exact=True).select_option("Google Tasks")
        button("Authorize read-only task checks").click()
        button("Check linked tasks").wait_for()
        assert flow==["status","start","finish"],flow
        page.get_by_role("combobox",name="Check frequency").select_option("15")
        button("Select all").wait_for()
        assert flow[-2:]==["schedule","automatic"],flow
        assert "Local check" not in json.dumps(board)
        assert button("Check linked tasks").is_disabled()
        button("Select all").click()
        button("Import selected (1)").click()
        button("Saved").wait_for()
        assert "Local check" in json.dumps(board)
        assert state not in json.dumps(board) and "local-test-only" not in json.dumps(board)
        button("Check linked tasks").click()
        page.get_by_text("0 new · 0 updates · 1 skipped",exact=True).wait_for()
        page.once("dialog",lambda d:d.dismiss())
        button("Disconnect task checks").click()
        assert "remove" not in flow
        page.once("dialog",lambda d:d.accept())
        button("Disconnect task checks").click()
        button("Authorize read-only task checks").wait_for()
        assert flow[-2:]==["read","remove"] and "Local check" in json.dumps(board),flow
        assert not errors,errors
        print("Read-only task callback, scheduled review, approval, repeat read and disconnect passed (simulated).")
    # A verified token alone must not open the cached board after access is revoked.
    key="veylo.draft."+uid
    page.evaluate("([key,board])=>localStorage.setItem(key, JSON.stringify(board))",[key,board["board"]])
    session_access="denied"
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    message=page.get_by_text("Could not verify your session.",exact=False)
    message.wait_for()
    assert not button("Security Center").count() and not page.locator("aside").count()
    reads=calls.count("veylo_workspaces")
    for mode in ["denied","missing","offline"]:
        session_access=mode
        page.reload()
        message.wait_for()
        assert calls.count("veylo_workspaces")==reads and not page.locator("aside").count()
        assert "Security QA" not in page.locator("body").text_content()
        assert page.evaluate("k=>!!localStorage.getItem(k)",key)
    session_access="active"
    button("Retry").click()
    button("Device draft").wait_for()
    assert not errors,errors
    print("Rejected, missing and unreachable sessions kept cached drafts closed. Retry after verification passed.")
    # Resume after a long sleep with the auth service unavailable. The
    # session must close locally without destroying the account's draft.
    page.route("**/auth/v1/logout**",lambda r:r.fulfill(status=503,json={"error":"offline"}))
    reads=calls.count("veylo_workspaces")
    page.evaluate("""()=>{
      const now=Date.now();
      Date.now=()=>now+8*24*60*60*1000;
      window.dispatchEvent(new Event("pageshow"));
    }""")
    page.get_by_role("heading",name="Session expired").wait_for(timeout=4000)
    assert not page.locator("aside").count()
    assert "Security QA" not in page.locator("body").text_content()
    assert page.evaluate("k=>!!localStorage.getItem(k)",key)
    assert page.evaluate("""()=>[sessionStorage,localStorage].every(store=>
      !store.getItem("sb-veylotest-auth-token"))""")
    button("Return to sign in").click()
    page.get_by_label("Email address",exact=True).wait_for()
    assert calls.count("veylo_workspaces")==reads
    assert page.evaluate("k=>!!localStorage.getItem(k)",key)
    assert not errors,errors
    print("Inactivity on page restore closed the local workspace, retaining the unsynced draft without reopening it.")
    page.evaluate("id=>localStorage.setItem('veylo.active.'+id,String(Date.now()-8*86400000))",uid)
    page.get_by_label("Email address",exact=True).fill(person["email"])
    page.locator("input[type=password]").fill("synthetic-password")
    terms.check()
    button("Sign in").click()
    button("Device draft").wait_for()
    assert page.evaluate("id=>Date.now()-Number(localStorage.getItem('veylo.active.'+id))<60000",uid)
    assert page.evaluate("k=>!!localStorage.getItem(k)",key)
    assert not errors,errors
    print("Fresh sign-in after local expiry recovered the same account's draft.")
    # An earlier successful check may still be in flight when a second
    # session blocks access. A reconnect must not lose that later check.
    held=[]
    page.route("**/rpc/veylo_devices",lambda route:held.append(route),times=1)
    snapshot=page.evaluate("k=>localStorage.getItem(k)",key)
    reads=calls.count("veylo_workspaces")
    page.evaluate("window.dispatchEvent(new Event('online'))")
    for _ in range(100):
        if held: break
        page.wait_for_timeout(20)
    assert len(held)==1
    session_access="denied"
    page.evaluate("()=>{for(let i=0;i<5;i++) window.dispatchEvent(new Event('online'))}")
    held[0].fulfill(json=[dict(id=key_id,current=True,started=stamp,mfa=True)])
    message.wait_for(timeout=4000)
    assert not page.locator("aside").count()
    assert calls.count("veylo_workspaces")==reads
    assert snapshot and page.evaluate("k=>localStorage.getItem(k)",key)==snapshot
    session_access="active"
    button("Retry").click()
    button("Device draft").wait_for()
    assert not errors,errors
    print("Revocation during a delayed session check closed the workspace and preserved the draft through retry.")
    browser.close()
