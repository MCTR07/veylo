# Verification index for V4.9

These are checks on the development branch. A successful automated check covers the named behavior only. The release gates in REQUIREMENTS.md remain open. PROGRESS.md records the remote checkpoints. A release sign-off requires the same commit on isolated hosted data.

|Source IDs|Test and implementation evidence|What still needs verification or implementation|
|---|---|---|
|L0291–0348, L0378–0396|providers.test.mjs, workspace.test.mjs, providers.ts and teamGraph.ts cover synthetic pages, allowlists, retries and errors. Connections.tsx reviews selections.|Live provider grants, durable authorization, all calendars and task lists, background changes, write-back, revoke and data removal.|
|L0357–0364|exchange.test.mjs and restore.test.mjs cover CSV, calendar recurrence, DST, duplicate resolution, backup structure and divergent drafts. owner_browser.py exercises the upload UI.|Real files from each provider, external cancellation and timezone edge cases, complete recovery on staging, closed-browser offline operation.|
|L0413–0473|suggest.test.mjs exercises parsing and scheduling. assist.test.mjs and owner.test.mjs exercise consent, server limits and permissions. No model calls.|The complete command vocabulary, complex multi-window schedules, authentic provider errors, paid quota configuration and authorized testing.|
|L0512–0703|modules.test.mjs, workspace.test.mjs and browser.py cover profession switching and selected module rules. owner_browser.py creates an additional board and reopens the primary board. owner.test.mjs checks isolated rows and ticket images.|Some modules are personal records with custom fields. End-to-end academic, billing, approval, reporting and support workflows and membership roles remain incomplete.|
|L0717–0815, L0854–0875|access.test.mjs, guard.test.mjs, isolation.test.mjs and owner.test.mjs exercise the isolated database, synthetic JWT claims, permissions, MFA conditions, session blocks and revisions. The live project advisor reported a leaked-password warning and five authenticated definer functions needing review.|Hosted MFA and recovery, passkeys, alerts, additional restricted permissions, data lifecycle and advisor findings. No roles have been granted.|
|L0824–0846, L0885–0897|owner.test.mjs tests isolated proposal rollback. recovery.test.mjs verifies two primary records, one secondary and one file, including rejection of count or owner mismatches.|Full schema and identity recovery, encrypted retention, staged rehearsal and operational rollback.|
|L0913–1012|daily.test.mjs, premium.test.mjs, browser.py and owner_browser.py cover date isolation, exact swapping with reload, saved filters, grid, timeline and selected layouts.|Complete personalization, recent spaces, input methods, real cross-session durability and accessibility.|
|L1019–1094|browser.py exercises focus and recovery. owner_browser.py creates a recurring series with three distinct dates. premium.test.mjs covers month ends, collisions and locks.|Full action set, cross-zone DST behavior, background throttling and external calendar reconciliation.|
|L1102–1164|premium.test.mjs covers metrics, quiet hours and accent text contrast. Insights and Reminders use task data. A generated sound is user-initiated locally.|Historical overdue trends, notification history, closed-browser push, cross-device preferences and full theme audit.|
|L1206–1268, L1306–1344|display.py, touch.py, owner_browser.py, browser.py and local Lighthouse results in PROGRESS.md.|Hardware, manual screen reader, signed-in lab and field performance and full final preview regression.|

## Reproduce without live credentials

Use Node 24 and Python Playwright 1.62.0, with installed browsers. Run npm ci, npm test, npm run build, npm audit, python scripts/check-secrets.py and node scripts/recovery.mjs self-test. For browser tests build again with VITE_SUPABASE_URL=https://veylotest.supabase.co and VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock_test_only. Never place real credentials in these tests. Serve dist using vite preview on 127.0.0.1 port 3178. Export APP=http://127.0.0.1:3178, CHROMIUM pointing to the Chromium executable and AXE pointing to axe-core 4.10.3 axe.min.js.

- Run ENGINE=chromium python tests/owner_browser.py and repeat with firefox and webkit. The workflow installs browser dependencies. Locally only Chromium and Firefox were available.
- Run python tests/display.py chromium and python tests/display.py firefox. Use TOUCH_ENGINES=chromium python tests/touch.py for the Android profile suite, and webkit for iPhone emulation where installed.
- Run python tests/browser.py and ROLE_TEST=1 python tests/browser.py. The tests intercept the Supabase hostname and use fixture identities.
- Run Lighthouse 13.9.1 against the anonymous local page using --only-categories=performance,accessibility and then --preset=desktop. Review network and render-blocking opportunities even when scores reach 100.

A lockfile scan found 63 dependency entries including optional platform builds. There were 43 MIT, 13 MPL-2.0, three Apache-2.0, two ISC, one BSD-3-Clause and one 0BSD entry. Preserve notices and review source distribution obligations before shipping. This metadata inventory does not clear third-party assets or grant legal approval.

## Additional checks from checkpoint 5

- L0312, L0336–0345 and L0392. The optional picker requests calendar lists separately. providers.test.mjs rejects unknown selections and unexpected paths. exchange.test.mjs verifies scoped archive. Build a synthetic client with VITE_GOOGLE_CLIENT_ID=synthetic.apps.googleusercontent.com and run PROVIDER_TEST=1 ENGINE=chromium python tests/owner_browser.py to intercept the identity client and external read. No third-party login is used in this test.
- L0417–0428 and L0451–0473. coach.ts and LocalCoach.tsx supply editable templates and rule-based priorities. suggest.test.mjs checks duplicates, midnight, breaks, overlapping meetings and locks. These results are local calculations.
- L0927, L1037, L1087, L1111 and L1134. premium.test.mjs checks the recent list, recurrence conflict preview, observed counts and action history. Recent workspaces are limited to five per signed-in session. Only days with edits after installation contribute to trends. History covers up to 100 read, unread and snooze actions without copying message bodies. This does not record all deliveries.
