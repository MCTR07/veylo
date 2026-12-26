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
    assert button("Sign in with a passkey").is_disabled()
    page.get_by_label("Email address",exact=True).fill(person["email"])
    page.locator("input[type=password]").fill("synthetic-password")
    terms.check()
    button("Sign in").click()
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
    browser.close()
