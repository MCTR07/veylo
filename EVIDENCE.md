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

## Checkpoint 6

- L0533–0703. workflows.test.mjs covers credit weighting, timetable overlaps across midnight, declining targets, decision validation, project focus totals and one invoice per billed time entry. owner_browser.py creates a 20-minute record at INR 500 per hour, checks the rounded INR 166.67 draft, saves an invoice and records a matching payment. No external invoice, payment or approval is sent.
- L0717–0791. owner.test.mjs runs the support proposal with rollback and reapplication. It checks synthetic anonymous and authenticated access, strong-session enforcement, expired or blocked sessions, owner protection, separate queues, stale replies, audit field restrictions and withdrawal. Session recognition is isolated to the reviewing sign-in. owner_browser.py includes a simulated permission prompt, cancellation, request submission, withdrawal and review of a second sign-in.
- L1206–1235. register.test.mjs checks the list of 25 required widths against the browser test and validates unique IDs, totals and evidence paths. The first run detected ten desktop widths grouped under a single ID. The original group remains, with individual checks added. The register includes cross-cutting clauses, aggregate rows and procedural instructions. It does not count unique product features. A line coverage check found no omitted numbered or dashed feature bullet outside the grouped position examples and section headings. This does not establish that every compound requirement is fully decomposed.

## Checkpoint 7

L0257–0269, L0310, L0313, L0339 and L0381–0387 have additional test coverage. Run node --test tests/calendar-write.test.mjs tests/providers.test.mjs tests/owner.test.mjs. Requests go to substitutes. Both provider request shapes, DST gaps and overlaps, selected date windows, expired authorization, rejection, uncertain results and duplicate suppression are tested. The SQL fixture exercises rollback and replay, wrong owner, inadequate MFA, stale task, invalid provider, duplicate attempt, rejected retry and unresolved delivery. The database cannot attest that an external provider received an event.

For the additional simulated Google browser flow, use the synthetic database build above with VITE_GOOGLE_CLIENT_ID=synthetic.apps.googleusercontent.com and VITE_CALENDAR_WRITE=enabled. Serve this build on localhost, then run PROVIDER_TEST=1 VITE_CALENDAR_WRITE=enabled ENGINE=chromium python tests/owner_browser.py. The test intercepts both Google hosts and the database. It selects one source, checks a seven-day import window, cancels an event, confirms one with no notes or attendees, reloads history and reimports without adding a duplicate. Live provider consent and all hosted account checks remain open.

## Checkpoint 8

- L0481–0499, L0730 and L0856. Run node --test tests/assist.test.mjs tests/assistant-safety.test.mjs tests/owner.test.mjs. Checks cover opt-in, allowed modes, JSON requests, wrong origins, invalid authorization, oversized or malformed responses, transport errors and private, shared and owner quotas. The provider is intercepted. No real requests, credits or grants were used.
- L0671–0679 and L0885–0892. Run node --test tests/retention.test.mjs tests/restore.test.mjs. The browser suite adds a synthetic revenue entry of 250.25 and expense of 50.10, verifies a difference of 200.15, reloads an archive preference, cancels cleanup and removes only the selected synthetic task after explicit confirmation.
- L0807–0846 and L0885–0892. Run node --test tests/rehearsal.test.mjs. See STORAGE.md for procedure and exclusions. The two accounts retained all 1,906 tasks and exact order after rollback and replay. The large input was 1,839,301 compact UTF-8 bytes. A local combined run timed its re-save at 141 ms in PGlite. The test checks a 2,000,000-byte normalized document and rejection at 2,000,001. No real database or production snapshot was used.
- To test the optional assistant UI alongside the Google simulator, add VITE_AI_PROVIDER=Sandbox to the test build and AI_TEST=1 to the Chromium command in checkpoint 7. The suite intercepts /api/assist, checks changes invalidate consent, renders a mock response as plain text and saves synthetic owner settings. Run the default build separately with provider settings unset.

## Checkpoint 9

- L0731 and L0773–0793. Run `node --test tests/isolation.test.mjs tests/owner.test.mjs tests/rehearsal.test.mjs`. Isolated claims cover rejected OAuth client tokens for both regular users and the owner. Calendar settings require owner authorization and MFA. Tests check default denial, independent services, stale revisions and pausing. The simulated Google browser flow from checkpoint 7 also tests cancelled confirmation and paused access.
- For isolated Chromium, install the pinned Playwright version from CI and `python -m pip install webauthn==2.8.0 PyJWT==2.15.1` in a disposable environment. Build with the synthetic URL and publishable placeholder from CI and VITE_PASSKEYS, VITE_APP_GRANTS and VITE_WORKSPACE_MFA all set to enabled. Serve this build at http://localhost:3181 and run `APP=http://localhost:3181 python tests/security_browser.py`. The virtual authenticator creates credentials and signs challenges. The test verifier checks both results locally. All hosted API calls, enrollments, sessions, grants and MFA responses are simulated. No hardware, hosted sign-in, real revocation or recovery code result is implied.

## Checkpoint 10

- L0940 and L1019–1045. Run `python tests/owner_browser.py` on each engine in the workflow. The regression first failed because the hidden Home still mounted the sidebar, mobile navigation and search dialog. It now checks names and private task text, blocked shortcuts, a reload, the 280px viewport and explicitly opening the planner. Command searches support arrow navigation, returning to the input, Enter and Escape. Home privacy covers this view within a signed-in session. Sign out to protect the account on an unattended device.
- L0980–1013 and L1325. Run `python tests/browser.py` on the isolated build. Before the fix Alt+ArrowUp left ABCDE unchanged. The test now checks task focus, a native mouse drag to AECDB, exact selection to DECAB, separate XY on the following day, a reload, keyboard activation and cancellation, emulated touch hold and a mouse hold. The browser checks use simulated storage. Hosted multi-device persistence is open.
- L0025.2 and L1231. The [first expanded run](https://github.com/MCTR07/veylo/actions/runs/51956982962) measured a 9px sign-in overflow in all three engines at 280px. Under DejaVu Sans the account creation button was 250px wide in a 241px form. It now wraps. Run `python tests/display.py chromium`, then repeat for firefox and webkit. Each engine checks 12 views including hidden Home, plus eight separate sign-in and registration scenarios with 18px text and CSS zoom at 100%, 125% and 200%. A reduced viewport and CSS zoom do not establish native keyboard, OS text size, browser zoom or safe-area support.

## Checkpoint 11

The following source rows reached implemented status awaiting hosted verification at [8346603](https://github.com/MCTR07/veylo/commit/83466035e9346bcc9c5cc1013c7add1886747849). Review [the matching run](https://github.com/MCTR07/veylo/actions/runs/51957808194) for the individual engines, then follow the physical checks in BLOCKERS.md.

|IDs|Acceptance evidence|Remaining verification|
|---|---|---|
|L0940|owner_browser.py and display.py exercise hidden Home, persistence and shortcuts in three engines|Hosted session, assistive technology and device review|
|L0984, L0988, L0994, L0995, L0999, L1005, L1007, L1010, L1012|daily.test.mjs and browser.py assert both exchanges, all five positions after reload, day isolation, mouse drag, position selection, keyboard controls and emulated touch|Physical touch, hosted persistence, independent device session and screen reader|
|L1019, L1023, L1027, L1031|owner_browser.py exercises the command dialog, task match, Ctrl+K and the mobile action in Chromium, Firefox and WebKit|Physical and assistive input and real accounts|

Updated the common register entries for the execution instructions, stack, responsive layout, access checks, storage, testing and report structure. These have partial evidence. They are not product completions. The server AI route needs provider configuration, and no credits were purchased. No exceptions were approved.

For L0018.4, L0776–0779, L0813, L0890 and L1332 run `node --test tests/conflicts.test.mjs tests/draft-storage.test.mjs tests/restore.test.mjs`. Run both the default Chromium flow and the separate authentication build from checkpoint 9. The draft tests use synthetic revisions, separate storage objects, a conditional-write rejection, reload, cancelled choices and a retry. The hosted session check is simulated. A previously authorized open view can keep editing across temporary network loss. A fresh staged sign-in must verify current access before mounting the workspace or reading its draft.

## Checkpoint 12

For L0277, L0304–0311, L0340–0345, L0380–0383 and L0386 run `node --test tests/task-refresh.test.mjs tests/exchange.test.mjs tests/providers.test.mjs tests/restore.test.mjs tests/modules.test.mjs`. The 24 focused checks use synthetic responses and data. The branch workflow also runs the Google task flow under the Chromium provider simulation. It verifies the read-only permission, UTC date filter, review cancellation, a local field choice and an accepted deadline, repeat imports, reported removals and absence of test credentials in saved workspaces.

An accepted refresh records the remote title, schedule date, deadline and completion state in the linked task. An unchanged provider value keeps a local edit. A different local and remote edit to the same field requires an explicit selection. A missing provider item alone never authorizes archiving it. Checkpoint 12 does not supply unattended sync, hosted OAuth evidence, provider-side task writes or durable server refresh tokens. The optional date restriction applies only to Google Tasks and only to the requested read.

## Checkpoint 13

For L0950–1013, L1248, L1254 and L1257 run `node --test tests/windowing.test.mjs tests/register.test.mjs`. The cases check exact mixed-height ranges, scrolling through 1,900 rows, pinned endpoints, paging after deletion, valid register paths and counts. Run `python tests/large_list.py` with APP set to the loopback build in the CI workflow. It generates 1,900 tasks with five heights in one category on one date. It checks the first and last edit, keeping an unfinished edit focused, search, clear, whole-category selection, keyboard scrolling, clamped positioning, spreadsheet and card swaps across pages, mobile overflow and reload. The job fails on behavior and row counts. Timing is logged for comparison, with no timing assertion on shared runners.

For interaction samples install web-vitals 5.1.0 in a temporary test directory and point VITALS at its dist/web-vitals.iife.js. With Chromium and LIST_DIAGNOSTIC=1, the page reports synthetic interactions through onINP with reportAllChanges. Wall time includes clicking All work, reading the diagnostic state, waiting for the first edit control and two animation frames. Browser timings and wall time are distinct. The probe starts just before the All work click, and the recorded series ends before reloading and testing the Daily planner. These measurements cannot establish field INP.

## Checkpoint 14

For L0278, L0311, L0343–0346 and L0378–0396 run `node --test tests/task-write.test.mjs tests/task-refresh.test.mjs tests/providers.test.mjs`. The 34 checks exercise intercepted HTTP requests, supported field mappings, unchanged local fields, ETag comparisons, duplicate local and remote links, expired reviews and aborts. Simulations cover 401, 403, 409, 412, 429, 503, offline errors and an unchanged record despite HTTP 200. One new test exposed a local edit arriving while the version check was pending. The implementation now checks the latest available task immediately before PATCH and the regression verifies zero writes in that case.

The Chromium provider build in .github/workflows/check.yml adds VITE_TASK_WRITE=enabled to the previously isolated calendar and assistant checks. The Google Tasks browser scenario uses a synthetic identity, cancels a review, declines confirmation, confirms only the title and expects exactly one conditional update with no private notes. It verifies the returned state before refreshing the local source snapshot. No real authorization, tenant policy or live write was exercised. Microsoft task writes are covered by request simulations only.

## Checkpoint 15

For L0015.3, L0015.6, L0264–0269, L0311, L0343 and L0378–0396 run `node --test tests/task-sync.test.mjs tests/grants.test.mjs tests/rehearsal.test.mjs tests/register.test.mjs` with Node 24. The API tests use a simulated token endpoint and task feeds. The separate PostgreSQL test exercises the server route against the actual staging functions through an intercepted request adapter. It checks a different user's empty state, a scheduled read, an early repeat rejection, a blocked session and absence of plaintext grant data. Fresh test roles in PGlite simulate the Supabase database. No managed database or real provider participates.

The Chromium authentication step in .github/workflows/check.yml now includes VITE_TASK_SYNC=enabled. The Playwright exercise uses a real popup returning to the local callback, an intercepted consent page and a stub API. It checks that a timed read alone adds no task, import requires selection, duplicate reads are skipped, disconnect cancellation preserves access and confirmed disconnect preserves accepted items. API and popup tests are separate layers. They do not prove real token rotation, provider redirects, the hosted database or uninterrupted background operation.

Real service acceptance must include the full staging procedure in BLOCKERS.md. The authenticated screen, browser changes, infrastructure and device checks are still required on one final commit. The staged read path does not replace consent for one-time imports, calendar writes or task writes.

## Checkpoint 16

For L0413–0441, L0451–0473 and L0984–1012 run `node --test tests/work-hours.test.mjs tests/suggest.test.mjs tests/restore.test.mjs`. All 21 focused checks passed locally. The time tests set a known device zone and cover a split Indian shift, overnight work, New York clock changes, Auckland date crossings, a protected break and existing appointments. They cover balances and dependencies, a same-day SLA, expired deadlines and invalid backup settings. The focused run initially exposed a missing date helper in priority recommendations. Restoring the import resolved that regression.

The browser suite exercises invalid zones and break ranges, checks saved hours without changing tasks, reopens Intelligence, verifies the missing-name review and checks an empty overdue ticket query. The 1,900-task test still asserts focus at position 1 following an exchange with position 1,900, and at position 1,881 after Alt + Down. No extra delay or skipped assertion was introduced. The page now restores focus when React commits the replacement input.

## Checkpoint 17

L1128–L1139 and L1143 have local tests with synthetic data. Run `node --test tests/notifications.test.mjs tests/premium.test.mjs` and `python tests/large_list.py` on the isolated client build documented above. The browser test sets a UTC clock, stubs both permission outcomes and intercepts the workspace endpoint. It never contacts a notification provider.

|IDs|Implementation and acceptance checks|Remaining verification|
|---|---|---|
|L1135, L1136|Read, unread and mark-all operate on a set of IDs across all pages. A 1,900-item inbox checks the previous 1,000-entry failure, full count in the stored board, action history cap, mobile width, last page and reload.|Hosted account isolation and concurrent edits across devices.|
|L1137|Snoozing a read item makes it unread, hides it for one hour and sends a single new summary on return in the open tab. A simulated clock and a reload check that the previous receipt does not suppress the new alert.|Background timer suspension, delivery after browser exit and native notification behavior on physical devices.|
|L1129–L1132, L1138–L1139, L1143|Independent dates and times for scheduled work, deadlines and ticket SLAs. Tests cover preferences, quiet hours across midnight, a failed display, a full store, overlapping calls, consent on restore, stale events and privacy of text in a browser summary.|Real permissions, multi-device deduplication, work-zone and device-zone differences and provider delivery remain open; see checkpoint 28 for supported same-origin tab coordination.|

## Checkpoint 18

L1178, L1190, L1192 and L1194 have implementation and synthetic coverage. Run `ENGINE=chromium python tests/owner_browser.py` against a local QA build and repeat with Firefox and WebKit. The browser fixture checks Home, Tasks, Quick Add, Calendar and Profile order. The editor opens at 390 × 844, adapts to a simulated visible height of 340 with a 40-pixel offset, rotates to 844 × 390 with a 210-pixel viewport, then returns to 320 × 640. Check the active field, bottom boundary, action height, retained typed text and cancellation without creating a record. Keyboard expansion at 1366 × 850 changes the editor from 455 to 760 pixels. A reload keeps the width and discards only the cancelled draft. The test restores 455 pixels. Use `node --test tests/restore.test.mjs` to check invalid text, sidebar and editor sizes. These checks simulate keyboard events in the task editor and cannot establish physical device ergonomics, real operating-system keyboard behavior, screen-reader quality or support in every dialog.

## Checkpoint 19

For L0776–L0779, L0791, L0804 and L0861 run `node --test tests/session-guard.test.mjs tests/daily.test.mjs tests/isolation.test.mjs`. Confirm stale, invalid and future activity records expire, small clock skew is tolerated, another identity's session stays intact and an inaccessible store does not prevent cleanup of the other store. The local fixture exception requires both the synthetic hostname and the exact dummy publishable key without a hosted environment.

The last two Chromium steps in [.github/workflows/check.yml](.github/workflows/check.yml) build separate local clients. In the first, `python tests/security_browser.py` advances the clock by eight days, simulates restoration from sleep with logout unavailable, and checks that the board is hidden, saved credentials removed and the unsent draft retained. Reopening the sign-in page alone cannot read the board. A new synthetic sign-in restores the same draft. For the second build, set VERCEL_ENV=preview, the synthetic staging URL and dummy publishable key shown in the workflow, and omit VITE_WORKSPACE_MFA. Run `GUARD_ONLY=1 python tests/security_browser.py` with APP pointing to the local preview. The intercepted denial must precede any workspace call, followed by a successful retry. No live accounts or provider sessions are involved.

Local inactivity is a client privacy measure. Real provider expiry, revocation, multiple tabs on different profiles, unsupported storage modes and hosted database policies still require isolated testing. The client does not remove unsent drafts on inactivity.

## Checkpoint 20

L0934–L0943 and L1244–L1249. The initial Chromium Home run measured 90 performance, 3,693 ms LCP and zero layout shift with the mobile preset. The desktop preset measured 99, 895 ms and 0.0104. Both accessibility scores were 100, but the unweighted label-content-name-mismatch audit flagged widget buttons. The visible action now begins each widget's accessible name. The owner suite tests both states. React code and the sign-in client can download together, but the session check still runs before a connected workspace read. A date-only import no longer pulls the ICS parser into Home. The daily view and tour load on demand.

Reproduce locally from the repository root with the regular, intercepted test build from the first browser step in the workflow, Node 24 and a disposable Chromium test environment. Only use the synthetic URL and dummy key in that job. Run the first command in a separate terminal. Set CHROMIUM to the test browser executable. Keep the temporary tools separate from the application's dependencies.

```sh
node_modules/.bin/vite preview --host 127.0.0.1 --port 3189 --strictPort
```

```sh
qa_dir=$(mktemp -d)
npm install --ignore-scripts --no-save --prefix "$qa_dir" lighthouse@13.9.1 puppeteer-core@26.3.0
cp tests/home-lighthouse.mjs "$qa_dir/home.mjs"
node "$qa_dir/home.mjs"
```

This harness uses an isolated browser, a local page, 50 synthetic tasks, an intercepted session and mocked workspace responses. It checks for the actual Home elements and a workspace read, and rejects unexpected test API paths and page errors. It cannot establish provider latency, hosted MFA performance, physical device experience or field INP. The authentication regression uses separate builds and checks failed permission before a read. The lab profile does not load the real Supabase project.

## Checkpoint 21

|IDs|Checks on synthetic records|Still required|
|---|---|---|
|L0566, L0567, L0568|Ticket age uses the recorded opening time, stops at resolution and resumes on reopen. Tests cover immediately after a deadline, a repeated hour during daylight saving time, invalid dates, an exact reminder and an overdue indicator.|Check legacy tickets with missing opening times, two device zones, suspended tabs and real assistive technology.|
|L0570, L0577|Create a ticket with a priority and severity override. Change rules, resolve, reopen and reload. Check the original deadline and history, then manually override it. Confirm an independently copied automatic ticket starts a new clock.|Verify isolated hosted writes and policy conflicts with two sessions. Check real device handling of local date inputs.|
|L0565, L0809, L0812, L0842–L0845|Prior SLA values are kept with ticket edit history. The restore validator and the staging integrity proposal reject negative, fractional, unknown and mistyped overrides. Rehearsal checks rollback, replay and preservation of a near-limit board with valid rules.|Run the complete transaction in an isolated hosted database. No live migration applied.|

Run `node --test tests/ticket-sla.test.mjs tests/modules.test.mjs tests/notifications.test.mjs tests/rehearsal.test.mjs`. Run `python tests/owner_browser.py` in each of the three CI browser jobs. These tests exercise the local private service desk. They create no external tickets.

A regression covered two different instants with the same local minute. It initially missed the earlier reminder. Both alerts now appear at the correct times, changing the device zone retains the deadline ID, and a manual change to the deadline produces a new ID. See the final test in ticket-sla.test.mjs.

## Checkpoint 22

|IDs|Implemented and tested in isolation|Still required|
|---|---|---|
|L0780, L0777, L0781|A session that passes account checks leaves one server-timed receipt. Security Center can show current, other active, expired, blocked and ended sessions. Upgrading to verified MFA updates the same receipt. Reopening the view refetches it.|Use separate hosted sessions and new synthetic accounts. Check sign-out, renewal, account changes, concurrent sign-ins, MFA, notification behavior and the actual retention job. Failed sign-in attempts and external alerts are outside this record.|
|L0801, L0802, L0803, L0804, L0811, L0812|The history endpoint has no user argument and returns three fields. Isolated checks cover owner separation, a second user, anonymous denial, missing assurance, a third-party session, direct table read and delete denial, expired access, blocking, cleanup and account deletion. Real role grants are unverified.|Verify against hosted Auth and PostgREST in staging, including two simultaneous tabs and the database maintenance role. Do not change production.|
|L1226.320–L1229.3840, L1261|The intercepted browser flow checks access denial, retry, empty, refresh, a second open and no session ID in the history list. The open list stays visible during the Security Center accessibility and width checks.|Complete device, screen-reader and network interruption checks on the hosted build.|

Run `node --test tests/sign-ins.test.mjs tests/owner.test.mjs tests/rehearsal.test.mjs tests/grants.test.mjs` with Node 24. The database tests use PGlite and generated identities. The maintenance test expires 1,001 synthetic receipts across two batches, then verifies an empty pass. Run `python tests/owner_browser.py` once for each CI browser. The interface tests intercept the database requests.

## Checkpoint 23

|IDs|Checks|Limits|
|---|---|---|
|L1252, L1253, L1259, L1264|A Chromium test interrupts the first Profile code download before onboarding. It checks the error and a clean reload without writing a workspace. On a later signed-in page it checks that Profile, Teams and the restore module were absent from the initial requests. Teams setup loads its connector and opens the correct Profile field after mount.|Simulated user, local production-mode build, intercepted server. Verify actual cold and warm caches, assistive technology and slow network return on staging.|
|L0813, L0885–0892, L1332|Interrupt the comparison module request during a draft conflict. The test downloads both separate files, parses the task title in each, checks the draft storage and cloud copy and confirms that no merge can be submitted. Reload and repeat the full stale-revision and successful merge scenarios.|Two synthetic snapshots. Confirm two simultaneous authenticated clients and backup encryption on a disposable system.|

Run `python tests/browser.py` followed by `ROLE_TEST=1 python tests/browser.py` with the Chromium QA configuration in CI. Use [the Home measurement instructions](#checkpoint-20) separately. The smaller initial file size is a build observation. It cannot establish loading time on real phones.

## Checkpoint 24

L0777, L1135–1137, L1260 and L1332. Run tests/large_list.py with the CI fixtures. The test requires an actual simulated token renewal, the saved reminder preference, one snoozed return, Insights remaining visible and no second board read. The separate sign-in keeps the fixed clock out of the interaction timing probe. Repeat on isolated staging with real session expiry.

WebKit delays any requested module directly on reload. A cached load may omit the transient loading message. The account and data assertions remain identical.

## Checkpoint 25

L0777, L0778, L0813, L0861 and L1332. In tests/security_browser.py hold a successful device check, simulate revocation, dispatch five reconnect events and release the stale response. Require closure before the periodic timer, compare the exact draft, check board read counts and reverify. Run with the virtual authenticator job settings. The server responses are simulated.

## Checkpoint 26

L0813, L0861 and L1332. Run `node --test tests/draft-storage.test.mjs` for failed base removal, failed replacement after quota exhaustion and invalid base shapes. Run both modes of tests/browser.py with the mock backend. Corrupt an existing device draft's separate base, reload, review cloud changes, confirm no save action is available and download both exact copies. Restore the original fixture base, then exercise the existing comparison download failure and reviewed merge. Repeat storage failures and recovery against the isolated hosted project when available. The checks use synthetic data and do not exercise real Supabase sessions.

## Checkpoint 27

L1060, L1061, L1065, L1066 and L1328. Run `node --test tests/focus-clock.test.mjs` for stale display correction, invalid stored timer values, recovered expiry, task selection locking and repeated completion receipts. Run tests/browser.py with the CI fixture. The test shifts the clock without delivering interval callbacks, pauses with approximately 25 seconds left, reloads, resumes and records one session. Replaying the expired timer receipt after the cloud write must not add a second session. Hosted sessions, actual device suspension and browser lifecycle behavior remain to be tested.

L1055–1057 and L1065–1066. Run `node --test tests/break-clock.test.mjs`. The separate break clock uses absolute timestamps and stored accumulated milliseconds, caps a finished break, handles invalid receipts and retains pause/resume state. The browser workflow starts a five-minute break, leaves Focus, returns, pauses, refreshes, resets and confirms no additional focus record.

## Checkpoint 28

Run `node --test tests/notification-click.test.mjs tests/notifications.test.mjs` and the isolated `tests/large_list.py` suite. The service-worker test executes the actual listener in a mocked worker environment; it checks its fixed relative destination, ignoring supplied notification data and unrelated tags. Chromium simulates the foreground callback, confirms no additional board read on the original tab, then signs in a second same-origin tab with the normal gate and verifies that the original 1,900 reminders are not repeated when Web Locks are available. The direct URL also requires sign-in in a new context. The query is consumed after authenticated planner mount. The unit test merges legacy and shared receipts and prunes stale ones without repeating delivery. This is not a native OS notification, real hosted auth or cross-device push test. Browsers without Web Locks retain tab-local deduplication.
