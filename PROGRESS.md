# VEYLO V4.9 stabilization history
Rollback reference: production V4.4 at 166286da10692855522eddfff59be04b21954eb2. No production migration or promotion authorized. Local build and tests per checkpoint, browser mocks in CI. Never put account IDs, secrets or backups in source.
The following V4.5–V4.9 preview notes are historical. The dated checkpoints below supersede them. Current release decision remains on hold.


### V4.5
Review and import tasks from CSV, basic ICS and JSON. Export CSV, ICS and JSON. Microsoft and Google first-page read adapters require live consent testing. No background sync, write-back, full workspace restore or recurring ICS expansion.

### V4.6
Local task parsing, priority scheduling, locks and manual carry-forward. Daytime work windows only. AI provider, usage controls, summaries and generative suggestions deferred. No model gets user data.

### V4.7
Optional task-backed modules, custom lists, profession presets, GPA, attendance, amount and hours totals, service desk SLA and last 20 form edits. These are personal trackers. No attachment storage, shared collaboration, dedicated billing or isolated multi-workspace databases.

### V4.8
Isolated SQL proposal for three restricted MFA-protected seats, account counts and notices. Security Center checks service availability. No grants or live migration. General login MFA, passkeys, recovery, login alerts and individual session revocation remain open.

### V4.9
Preview includes command search, widget width and drag controls, timer recovery within a tab, full-screen focus, rolling period analytics, notices, month navigation and optional palettes. Remaining: push delivery, recurring calendar editing, named dashboard layouts, full offline reconciliation, comprehensive accessibility and performance measurement. Requires security proposal review and provider testing before release.

### V4.9 follow-up
Added named Home layouts, break timer and stopwatch. Added staged optional MFA gate, workspace and self-delete MFA policies, server-side text assistant with consent and UTC account limits. Neither SQL proposal is installed. No external model requests have been sent. The earlier notes describe individual checkpoints. Outstanding requirements include provider setup, sync engine, complete restore, background delivery, admin recovery, specialized modules and field testing.

## Stabilization checkpoint 1 · 25 December 2026

GitHub main and the production alias matched 166286d. GitHub release/v4.9-premium at df56ff0 was ahead of all four preceding checkpoints and main. The working copy had different Git history. All 79 tracked blob IDs matched the remote V4.9 source. Six open dependency PRs were left unchanged. There was no current workflow result returned for the starting commit.

The isolated staging branch is release/v4.9-stabilization. See [scope](REQUIREMENTS.md) and [release dependencies](BLOCKERS.md). The register tracks source clauses and test targets. Its counts include overlapping instructions and do not represent unique features or a completion percentage. It is an initial inventory with open review work.

Local evidence on Node 24.24.0 with synthetic credentials and PGlite

- Baseline npm test passed 18 tests. After changes npm test passed 19 with no skips. npm run build passed including TypeScript. VERCEL_ENV=preview build omitted the live URL and public key. npm audit reported zero known vulnerabilities at baseline.
- tests/owner.test.mjs ran the proposed session transaction with rollback and reapplication, denied revoked and expired sessions, gated quota access by MFA and tested ownership. node scripts/recovery.mjs self-test compared contents, ownership, count and revision for one synthetic record.
- tests/owner_browser.py passed 185 mocked checks per engine on Chromium 158 and Firefox 153. axe-core 4.10.3 reported no violations in the five scoped Chromium panels. Local WebKit was missing GTK4 and Graphene. No physical hardware, hosted identity service, real account consent, model calls or live database changes.
- No promotion. Next work covers exchange, sync, planner and specialized modules. No feature has full release evidence yet.

## Stabilization checkpoint 2 · files and provider reads

Checkpoint 1 [57d8ad1](https://github.com/MCTR07/veylo/commit/57d8ad1f4159deda8cba3eadd4a19f4b316f68d9) passed [CI](https://github.com/MCTR07/veylo/actions/runs/51803286093) including WebKit. [Its preview](https://veylo-hvfg76yfu-mctr1.vercel.app) returned HTTP 200 for both document and application script. The script did not reference the production project hostname.

This checkpoint adds reviewed conflict handling, file recovery, calendar recurrence tests, print output and paginated provider reads. Node tests cover mocked provider responses including 401, 429, paging, a weekly series crossing DST, excluded dates, duplicate detection, malformed backups and conflicting edits. Local Vite build passed. Reviewed ical.js 2.2.1 (MPL-2.0, no runtime dependencies) for bounded calendar expansion. Live OAuth, write-back, unattended sync, all-day multi-day blocks and delivery when the browser is closed remain open. The device draft path only reconciles edits when both versions and a common base are available. The app does not yet support full offline cold starts.

## Stabilization checkpoint 3 · planning and professional workflows

[Checkpoint 2](https://github.com/MCTR07/veylo/commit/209ddbd7d5c6d459cce8ba1ac1b2349a0e906d16) exposed an ambiguous file input selector in hosted browser tests. Reproduced the failure, targeted each input by name and added malformed-file and confirmation checks. The local 170-size display suite ran 1,870 checks each on Firefox and Chromium with zero problem groups at that checkpoint. Chromium touch checks passed 42 profiles. WebKit requires CI.

Checkpoint 3 passed npm run build and 30 Node tests including independent workspace isolation and rollback, appointment conflicts, task dependencies, overnight and multi-day scheduling, invoice balances, semester and attendance calculations, ticket reopening and habit streaks. No proposal installed on hosted Supabase. The professional features are still personal, with dedicated fields for many workflows and some unfinished processes. The invoice output is a basic printable record. No payment processing, model request or external message was initiated.

## Stabilization checkpoint 4 · calendars, controls and recovery

[Checkpoint 3](https://github.com/MCTR07/veylo/commit/ffd681727a6adb364e55203ccf2f118874f0777e) passed [all four jobs](https://github.com/MCTR07/veylo/actions/runs/51804856141). The [preview](https://veylo-qmax0pf3m-mctr1.vercel.app/) was ready. Live accounts and production remained untouched.

The current checkpoint adds a priority matrix, timeline, named filters, pinned desktop field, editable recurring time blocks, reminders while open, quiet hours, timer goals, generated noise, dashboard controls and linked focus reporting. Preview-only image storage needs the fifth proposal and an explicit flag. Images do not travel inside workspace JSON. The drill includes owner, revision, content and extended file data. It is separate from a full managed database recovery.

- Node 24.24.0, TypeScript and Vite build passed. 38 Node tests passed, zero skipped or failed. The dependency audit returned zero known issues. See [evidence](EVIDENCE.md) for qualifications.
- Browser automation found selector collisions with the Tickets label, a nested freeze selector and the dynamic All work count. Targeted the correct control by role and reran both Chromium workflows. Verified the exact D E C A B order after reload. The browser flows used a simulated identity provider and workspace API.
- Chromium 158 and Firefox 153 each passed 1,870 viewport checks across 170 sizes and 185 panel checks. Chromium passed 42 touch profiles. The extended panel tests cover named filters, creating three dates, workspace switching and injected CSS magnification and font size. Native zoom and real hardware are outstanding.
- Local anonymous Lighthouse 13.9.1 with Chromium and a synthetic configuration scored 100 performance and 100 accessibility for both mobile and desktop. LCP 0.762 s mobile and 0.210 s desktop. CLS 0 for both. Before deferred auth loading, mobile performance was 89 and LCP was 2.383 s. The entry script fell from 120.8 kB to 65.65 kB gzip. No field INP, signed-in Lighthouse or deployed performance claim.
- No production deployment, migration, administrator assignment or real provider calls. No exception accepted. This continues as a development preview. Keep all open rows in [the register](REQUIREMENTS.md) until their matching gates pass.

## Stabilization checkpoint 5 · 26 December 2026

[Checkpoint 4](https://github.com/MCTR07/veylo/commit/2d448c686b5a760dc25abece5639a272b7071853) passed [CI](https://github.com/MCTR07/veylo/actions/runs/51806958509) including Chromium, Firefox and WebKit. Its [preview](https://veylo-nlzj0yeij-mctr1.vercel.app/) returned HTTP 200 for the page and entry script. Neither a production project reference nor a publishable key was present in the entry script. Production still pointed to 166286d.

Changes cover selected calendars and task lists, archive by import source, editable local breakdowns, suggested priorities, explicit free windows, evening reviews, recent workspace shortcuts, observed overdue counts, notification actions and recurring series conflict checks. Sign-in on hosted preview remains disabled until isolated configuration. A local provider simulation selected just one Google calendar, imported its event, checked the token stayed outside the saved board and archived the imported event independently.

The first build after adding the recurring series guard failed TypeScript even with all 44 initial tests passing. The change result now carries the item ID explicitly. The subsequent combined build passed with 47 Node tests and no skips. Provider tests remain simulated. Live OAuth, durable sync, write-back, hosted MFA, real AI, push delivery, full recovery and the remaining gates in the register are still open.

The browser checks for the fifth checkpoint passed the added project selection and four-step confirmation, a recent workspace shortcut, priority suggestions, free windows and the evening review in both Chromium and Firefox. A passing synthetic run does not complete hosted acceptance.

## Stabilization checkpoint 6 · 26 December 2026

[Checkpoint 5](https://github.com/MCTR07/veylo/commit/5e2ad0b9db3270f947d20fd7e5f5ab428ff4bcbc) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51917532531). The [preview](https://veylo-1eb5t1fxl-mctr1.vercel.app/) returned HTTP 200 for the page and application script, with no live project reference or publishable key in the entry script. Production and main both matched 166286d. A new read-only check listed no Supabase staging branches.

This checkpoint adds dedicated student, business and professional workflows, restricted support controls and sign-in reviews. The support rollback test initially ran a schema check as a restricted user because the test rolled back the role reset too. Separated fixture setup from the rollback and repeated the check without changing database privileges. The database tests and browser flows in EVIDENCE.md use isolated identities. Optional providers and hosted migrations remain outstanding. No real assignments, messages, production changes or paid service use.

The combined build passed. All 55 Node tests passed with zero skipped. The register checks now cover all 25 named display widths and reconcile the inventory totals. The local owner and workspace runs passed 185 checks each in Chromium 158 and Firefox 153. Five Chromium axe-core panel scans returned zero violations. The separate display runs passed 1,870 layout checks per engine, plus 42 Chromium touch profiles and both Chromium browser.py modes. Hardware and independent hosted acceptance remain open.

## Stabilization checkpoint 7 · 26 December 2026

[Checkpoint 6](https://github.com/MCTR07/veylo/commit/7e7a29eaa67350d1c0189f5aa22e540b414d7efc) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51918794986). The [preview](https://veylo-4kjubgtzv-mctr1.vercel.app/) page and entry script returned 200. The entry script contained neither the live database reference nor the publishable key prefix. The production alias still served 166286d.

The next changes provide a scoped single-event calendar export and saved import windows. A synthetic database fixture initially omitted the required priority field. The database rejected it and the corrected fixture passed. An integration test initially expected the refresh label after archive cleared the import session. The test now explicitly reconnects and confirms that the new event is excluded on the next read. These are simulated confirmations. No live grant, API write or migration took place.

The checkpoint 7 default build passed all 63 Node tests with zero skipped. Both Chromium 158 and Firefox 153 passed 1,870 layout checks and 185 workspace and owner checks each. Chromium also passed five axe-core panel scans, the 42 touch profiles and both browser.py modes. A separate provider-enabled Chromium build passed the intercepted calendar scenario described in EVIDENCE.md.

## Stabilization checkpoint 8 · 26 December 2026

[Checkpoint 7](https://github.com/MCTR07/veylo/commit/46eacdafa0c9ae8ced24cae7a6d71d9b5bbc5b29) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51920018218). The [preview](https://veylo-3igxoxm7g-mctr1.vercel.app/) returned HTTP 200 for the entry page and application script. The entry script contained neither the production project reference nor a publishable key prefix. Production still served 166286d.

The 1,900-item rehearsal exposed a restore threshold below the server limit. It failed before the fix and passed after measuring normalized JSONB bytes. The first archive UI run timed out on an exact label match for the select element. Switched the test to the accessible combobox name and reran. Both default and simulated provider flows passed. The combined transaction preserved two isolated boards and rejected incompatible references. No hosted migration ran.

The production-mode build succeeded and npm test passed 70 tests with zero failures and zero skips. Chromium 158 and Firefox 153 each passed 1,870 display checks and 185 workspace and owner checks. Both browser.py modes, 42 Chromium touch profiles and five Chromium axe-core panel scans passed. npm audit reported zero vulnerabilities. The recovery self-test matched two primary boards, one secondary board and one attachment and rejected ownership and count mismatches.

Local Lighthouse 13.9.1 on the anonymous synthetic build measured 100 performance and 100 accessibility on mobile and desktop. Mobile LCP was 0.781 seconds, desktop LCP was 0.211 seconds and both CLS values were zero. Dependency-chain and mobile render-blocking diagnostics remain. These measurements cannot establish authenticated or field performance, INP, hardware behavior or screen-reader conformance. See EVIDENCE.md and BLOCKERS.md for the remaining release gates.

## Stabilization checkpoint 9 · 26 December 2026

[Checkpoint 8](https://github.com/MCTR07/veylo/commit/bc44f6ea54fedc835adab371eccb1c440726830c) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51955399260). The [preview](https://veylo-a6nfej520-mctr1.vercel.app/) returned 200 for the page and entry script without the live database reference or public key prefix in that script. The production alias remained at 166286d.

The staged sign-in controls passed virtual registration, verified local sign-in, rename, removal, revoked app consent and a rejected MFA challenge. An initial browser test used an incorrect field name. After selecting the email input by its actual accessible name, the test passed. Intercepted provider tests passed the owner-only calendar pause, cancellation, AI consent and usage controls. No provider grants, real devices or hosted accounts were used. The isolated database proposal denies OAuth client tokens access to workspace data and starts both calendar permissions paused.

The default production-mode build and all 71 Node tests passed with zero skips. Chromium 158 and Firefox 153 each passed 1,870 display checks and 185 workspace and owner checks. Both Chromium browser.py modes, 42 emulated touch profiles and five Chromium axe-core panel scans passed. npm audit reported zero vulnerabilities. The recovery self-test preserved the expected two primary boards, one secondary board and one attachment, and rejected owner and count mismatches. The register still has no fully verified rows. See EVIDENCE.md for reproduction and BLOCKERS.md for hosted, physical device and recovery requirements.

## Stabilization checkpoint 10 · 26 December 2026

[Checkpoint 9](https://github.com/MCTR07/veylo/commit/999fb78792c9069b62929c7c9a8044a7b37409b2) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51956886845). Its [preview](https://veylo-1kmg0nj76-mctr1.vercel.app/) and entry script returned HTTP 200. The script contained neither the live project reference nor the publishable key prefix. The secret scan found no candidate in 403 local Git blobs or the built files. Main and the production alias stayed at 166286d.

The next [CI expansion](https://github.com/MCTR07/veylo/commit/575d682fe4e143e4752ba27f63697a8b41ff2931) exposed the same narrow sign-in defect in Chromium, Firefox and WebKit. The Node job passed. The original failing run remains in EVIDENCE.md. Local reproduction with a wider font confirmed the button overflow. Wrapping removed the measured overflow, including the larger-text case. The new privacy and keyboard tests failed before the corresponding fixes and passed in local Chromium afterward.

The checkpoint 10 production-mode build passed and 71 Node tests passed with zero skipped. Both Chromium 158 and Firefox 153 passed 2,040 layout checks, eight font and CSS zoom checks, and 185 workspace and owner checks per engine. Both Chromium browser.py modes, the exact swap sequence, axe-core scans and 42 touch profiles passed. These results use synthetic accounts and an intercepted backend. Hosted and physical tests remain open.

## Stabilization checkpoint 11 · 26 December 2026

[Checkpoint 10](https://github.com/MCTR07/veylo/commit/83466035e9346bcc9c5cc1013c7add1886747849) passed [all four expanded CI jobs](https://github.com/MCTR07/veylo/actions/runs/51957808194). Its [preview](https://veylo-mopje1wws-mctr1.vercel.app/) returned 200 for the page and application script. The entry script contained neither the live database reference nor the public key prefix. The production alias and main remained at 166286d. The pattern scan found no candidates among the 420 local Git blobs or built files.

The hosted runners passed 71 Node tests, 2,040 layout checks and eight font and CSS zoom checks per browser in Chromium 151, Firefox 153 and WebKit 26.5. Chromium ran 42 touch profiles and WebKit ran 78. The Chromium job passed the isolated OAuth, AI, passkey, exact swap and MFA simulations. These results support 14 rows awaiting hosted verification. None has passed the contract's full verification gates.

Checkpoint 11 replaces the whole-board overwrite prompt for overlapping edits with a review of each conflict. An initial regression test timed out because the review action did not exist. The revised browser flow preserved a device title, an independent cloud note and a newer change made after review. Reload, cancellation and stale revision rejection passed. The staged session test initially stayed open after simulated revocation. The revised check closed the view, refused to read drafts on fresh starts with denied, missing or unreachable sessions, and recovered after successful verification.

The combined build and all 80 Node tests passed with zero skips. Chromium 158 and Firefox 153 each passed 2,040 display checks, eight font and CSS zoom cases and 185 workspace and owner checks. Both Chromium workflow modes, the intercepted session test, the axe-core scans and 42 Chromium touch profiles passed. The storage tests use isolated storage objects. They cannot establish atomic behavior across simultaneous physical devices or recover drafts after browser data is cleared.

## Stabilization checkpoint 12 · 27 December 2026

[Checkpoint 11](https://github.com/MCTR07/veylo/commit/7feed0c7d908b7012679bb51f0ae6d1d51c58cf9) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51959250379). The [preview](https://veylo-g17k3s5an-mctr1.vercel.app/) and entry script returned 200. The entry script contained neither the live project reference nor the public key prefix. Main and the production alias still matched 166286d. The pattern scan of that checkpoint returned zero candidates in 437 available Git blobs and built files. Rechecking Supabase found the live VEYLO project and no staging branch. No live settings or data were changed.

The first three new task-refresh tests failed on missing date filtering, completion changes and deadline review. The revised adapters and review flow passed those cases with simulated provider responses. The intercepted Google Tasks browser flow preserved an edited title while applying a deadline, cancelled a review without changes, skipped a repeated read and archived an explicitly removed task after confirmation. Three more failing tests found a copied link, a stale baseline after matching edits and ambiguous source identifiers. The fixes isolate copies and skip ambiguous records. The isolated tests now include malformed deadline and backup rejection.

The combined production-mode build passed with 87 passing Node tests and zero skips. Local Chromium 158 and Firefox 153 each passed 2,040 display checks, eight larger-text and CSS zoom scenarios and 185 application checks. The 42 Chromium touch profiles, both browser workflow modes and axe-core checks also passed. Only the hosted branch workflow exercises WebKit in this setup. No real provider consent or synchronization took place.

## Stabilization checkpoint 13 · 27 December 2026

[Checkpoint 12](https://github.com/MCTR07/veylo/commit/8929fac72ed3f20f03d068169500ac8cc3bbb606) passed [all four automation jobs](https://github.com/MCTR07/veylo/actions/runs/51992501434) with 87 Node tests. The [matching preview](https://veylo-9j398bisn-mctr1.vercel.app/) and its entry script returned HTTP 200. No live credentials were used. The checkpoint scan returned no candidates in 453 available Git blobs and the build.

The first large-list run against checkpoint 12 mounted all 1,900 task rows and failed the new limit of fewer than 75. Chromium recorded a 3,944 ms interaction sample and 4,433 ms automation-inclusive open time. The revised work list initially mounted 15 rows in each of three local runs at 1366 × 768 in Chromium 158. The highest web-vitals samples were 104, 96 and 88 ms. Elapsed times were 164, 132 and 161 ms. These are repeatable synthetic runs with a local test account and intercepted storage. Real-user INP remains unmeasured. Firefox 153 also passed the local scrolling, edit, group selection, mobile, paging, swap and reload checks during development.

Daily planner formerly produced a menu entry for every task in every row on a date. The long-day test now checks 40 rows on page one, 20 on the last page and under 1,000 spreadsheet options in total. It verifies exchanged positions 1 and 1,900, the keyboard boundary 1,880 and 1,881, and a card swap at 320 px. The smaller-date behavior remains unchanged.

The combined build and all 90 Node tests passed, with zero failures and zero skips. Chromium 158 and Firefox 153 each passed 2,040 layout checks, eight zoom and text cases, and 185 application checks. The 42 Chromium touch profiles, both browser workflows, automated accessibility scans, virtual authenticator and intercepted provider and AI scenarios passed. The dependency audit reported zero vulnerabilities. The local recovery drill matched two primary boards, one secondary board and one attachment, and rejected count and owner discrepancies.

Local Lighthouse on the anonymous loopback sign-in page scored 100 for performance and 100 for accessibility on mobile and desktop. LCP was 766 ms mobile and 209 ms desktop, CLS zero on both. The reports still flagged network dependency chains and mobile render blocking. Authenticated field measurements, physical devices, live identity and connected services require separate acceptance. The three affected common requirements remain partial. No release decision changed.

## Stabilization checkpoint 14 · 27 December 2026

[Checkpoint 13](https://github.com/MCTR07/veylo/commit/2ec9f23135e0927be1f0a6f03be572eac3083371) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51993798820) including the new long-list scenario in Chromium 151, Firefox 153 and WebKit 26.5. All three browsers mounted 15 task inputs initially. The hosted Chromium workflow recorded a peak interaction sample of 64 ms on its simulated work list. The [matching preview](https://veylo-h9t2z2df6-mctr1.vercel.app/) and its entry script returned 200. No production project reference or public key prefix appeared in the entry script. Main and the production alias still matched 166286d. The local pattern scan had zero candidates across 469 available Git blobs and built files.

The new independent task write option defaults off. Two-way task updates now have partial evidence for reviewed edits. They do not establish automatic synchronization or live account behavior. Initial testing exposed a selector that included dropdown options and a local change during the provider check. The revised test uses the accessible combobox name. The update now rechecks the local record immediately before sending. All 34 focused checks passed and the simulated Google task flow confirmed only the checked title, preserved other fields and prevented cancelled writes.

All 110 Node tests passed with no failures or skips. The combined production-mode build, 2,040 layout checks, eight zoom checks and 185 workspace checks per local browser passed in Chromium 158 and Firefox 153. Chromium also passed 42 touch profiles, both end-to-end modes, accessibility scans, separate provider and assistant simulations, the virtual authenticator, consent, denied sessions and staged MFA cases. The long-list regression and WebKit are part of the remote workflow. No external updates were sent.

## Stabilization checkpoint 15 · 27 December 2026

[Checkpoint 14](https://github.com/MCTR07/veylo/commit/cf172fa5d98100c9a74283f0821cb682d7f99644) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/51994766743) with 110 Node tests, no skips, 2,040 layout checks per engine, 42 Chromium and 78 WebKit touch profiles. The [preview](https://veylo-e7f8gzpfk-mctr1.vercel.app/) and entry script returned 200 without a live project reference or public key prefix in that script. Main and the production alias remained at 166286d. The local pattern scan returned no candidates across 486 available Git blobs and built files.

The isolated task check path now supports a separate read-only server grant per workspace and task service. It defaults to manual checks and can prepare changes every 15, 30 or 60 minutes while the service remains open. The scheduled read requires review before import. Account and session tests, a PostgreSQL-backed route test and a Chromium callback simulation passed. The new authorization and grant-storage tests initially failed on the missing route and SQL proposal. The combined database rehearsal now includes nine proposals, and retained both synthetic workspaces and their ordering on rollback and replay.

L0385, L0388, L0390 and L0396 moved to partial because the new code covers selected task services with an open client only. Other consent flows, hosted configuration, real renewals, account binding at the provider, inactive-account purge scheduling and a closed-client worker are outstanding. No server credentials or paid services were provisioned. The live database is unchanged.

The production-mode build and all 121 Node tests passed with zero failures and zero skips. In local Chromium 158 and Firefox 153 each engine passed 2,040 layout, eight text and zoom and 185 workflow and owner checks. The Chromium touch profiles, both browser modes, accessibility scans, simulated provider and AI cases, virtual authenticator and denied-session checks passed. Playwright was 1.62.0 and Node was 24.24.0. Remaining gates are in the updated register. No exception was accepted.

## Stabilization checkpoint 16 · 27 December 2026

[Checkpoint 15](https://github.com/MCTR07/veylo/commit/b7ddbc9bb5c009bcf0e674c7b0109c899d2a7c93) had [three passing CI jobs and one failure](https://github.com/MCTR07/veylo/actions/runs/51995991212). WebKit 26.5 completed the layout checks but failed the keyboard focus assertion after the large daily swap. Later steps in that job could not run. The [preview](https://veylo-4o44tym9r-mctr1.vercel.app/) and its entry script returned HTTP 200. No production project reference or publishable key prefix appeared in that entry script. Main and the production alias matched 166286d. The local secret pattern scan found no candidates in 510 available Git blobs and built files.

The new focus restoration passed the unchanged large-list assertions locally in Chromium and Firefox. The combined branch also adds work zones, optional split hours, workload balancing and deadline and SLA checks in Intelligence. These are deterministic local suggestions. No AI provider call or paid service was used.

A workspace restart interrupted the first local layout run. The complete repeat passed the build, 131 Node tests with no failures or skips, 2,040 layout checks, eight zoom checks and 185 owner and application checks per engine in Chromium 158 and Firefox 153. Both Chromium workflow modes, automated accessibility scans, 42 touch profiles, the simulated provider and AI suite, virtual passkeys, task callback and denied-session tests passed. Both hosted task callback pages returned 200 on checkpoint 15 and a GET to the POST-only task API returned 405. This did not exercise hosted OAuth.

The dependency audit reported zero vulnerabilities. All 63 dependency entries in the lock file declared a license, including 43 MIT, 13 MPL-2.0, three Apache-2.0, two ISC, one BSD-3-Clause and one 0BSD. The recovery self-test matched owners and contents of two primary boards, one additional board and one file. Both changed-count and changed-owner checks were rejected.

## Stabilization checkpoint 17 · 27 December 2026

[Checkpoint 16](https://github.com/MCTR07/veylo/commit/897a89043a0315bca86f05bb11cf9937f4541672) passed [all four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52048718203), including the WebKit keyboard focus regression. The 131 Node tests had zero skips. Chromium 151, Firefox 153 and WebKit 26.5 each passed 2,040 layout checks and eight zoom checks. The mobile profiles covered 42 Chromium and 78 WebKit cases. The [matching preview](https://veylo-l5z7il2mm-mctr1.vercel.app/) and entry script returned HTTP 200. Neither the live project hostname nor a publishable key prefix appeared in that script. Main and the production alias were still 166286d.

This checkpoint fixes lost read state, suppressed deadlines and missed snooze returns. A storage-quota regression test first reproduced two alerts for the same item and now passes with one. L1135, L1136 and L1137 move to awaiting verification. Hosted, cross-device and real permission tests are still open. Browser exit stops the local check. No push sender, live permission or production change was used.

The Vite build succeeded with two lucide-react module directive warnings. All 139 Node tests passed with zero skips. Local Chromium 158 and Firefox 153 each passed 2,040 layout checks, eight zoom checks, 185 workflow and owner checks, daily swaps and the 1,900-message inbox. Chromium also passed 42 touch profiles, both planner workflow modes, automated accessibility scans, the simulated provider and AI suite and the virtual authenticator and session checks. The local tests use synthetic accounts and a UTC clock for reminders. No change was deployed to production.

Local Lighthouse 13.9.1 on the anonymous QA page measured performance and accessibility 100/100 each on both presets. Mobile LCP was 768 ms and desktop LCP 205 ms, both with CLS 0. The reports flagged request chains and mobile render blocking. Chromium's scripted 1,900-row interaction reached 216 ms while other builds and browser suites were running. Three sequential repeats with no competing suites measured 80, 112 and 80 ms with 15 mounted rows. These lab results do not establish real-world INP or authenticated page performance.

## Stabilization checkpoint 18 · 27 December 2026

[Checkpoint 17](https://github.com/MCTR07/veylo/commit/d7ee5f41bb6e99569bc0ee1d4463be72a31426c3) passed [all four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52049479998). Each engine ran the new 1,900-reminder scenario, 2,040 layout checks and eight zoom checks. Chromium and WebKit covered 42 and 78 touch profiles respectively. The [preview](https://veylo-d6y0lxxl2-mctr1.vercel.app/) and its entry script returned 200. No reference to the live backend or publishable key prefix appeared in the entry script. Main and the production alias remained 166286d. The local scan of 541 available Git blobs and the build found no secret candidates.

L1178, L1190, L1192 and L1194 moved from pending to partial. The original desktop width and theme remain the defaults. The earlier editor failed the bottom boundary check. The new task editor passed the simulated visible viewport, focus, rotation, input preservation, keyboard expansion, reload and reset checks in Chromium and Firefox. A visual check at 390 pixels exposed a clipped focus ring near the action. Additional spacing now keeps the outline clear. Manual device and accessibility checks remain open.

The TypeScript and Vite build and 139 Node tests passed with zero skips. Chromium 158 and Firefox 153 each passed 185 workflow and owner checks, 2,040 display checks and eight zoom checks. Chromium passed both planner modes, the automated accessibility checks, 42 touch profiles, simulated calendar, AI and task provider scenarios and the virtual passkey, MFA and denied-session suite. The Vite build still reports two module directive warnings in lucide-react. Preview sign-in remains disabled without an isolated backend.

## Stabilization checkpoint 19 · 27 December 2026

[Checkpoint 18](https://github.com/MCTR07/veylo/commit/0b0360ab33874fd2bb2df05f3701bee06901714a) passed [all four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52050114954), including the new keyboard and panel tests, 139 Node checks and 2,040 display checks per browser. The [matching preview](https://veylo-bh21f9le0-mctr1.vercel.app/) and entry script returned 200, without the live backend hostname or a publishable key prefix in that script. Main and the production alias remained 166286d. The local scan of 554 available Git blobs and the build reported zero secret candidates.

A synthetic long-sleep test initially left the workspace open on page restoration. The corrected client closes it locally after seven days of inactivity and preserves the draft. A separate isolated build with the optional MFA flag omitted denied access before the first workspace read. These changes do not certify live revocation or hosted access policies. No permissions, accounts, live configurations or production aliases changed.

The production-mode build passed with the existing two lucide-react module directive warnings. All 142 Node tests passed with zero skips. Local Chromium 158 and Firefox 153 each passed the 1,900-item planner, reminder and focus workflows, 2,040 layout checks, eight zoom checks and 185 feature and owner checks. Chromium passed both planner modes, automated accessibility scans, 42 touch profiles, simulated provider and AI review, virtual authenticator, MFA, denied session, inactivity, draft recovery and missing-flag preview tests. The package audit reported zero known vulnerabilities. The recovery self-test matched owners and contents of two primary boards, one additional board and one file, and rejected count and owner mismatches.

Local Lighthouse 13.9.1 with Chromium 158 scored 100 performance and 100 accessibility on each anonymous preset. LCP was 764 ms mobile and 330 ms desktop. CLS was 0 on both. Request chains, mobile render blocking and desktop unused JavaScript appeared in diagnostics. Three standalone 1,900-row scripted Chromium interaction trials measured 80, 80 and 72 ms. A concurrent run with builds and other browsers reached 264 ms, over the 200 ms target. Actual user INP, slower devices and authenticated Lighthouse remain open gates.

## Stabilization checkpoint 20 · 27 December 2026

[Checkpoint 19](https://github.com/MCTR07/veylo/commit/efb74ff005a42bb29144ad8b80ad9ac017f306e6) passed [all four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52050652116). This included 142 Node tests, all three browser suites and the preview configuration check without the MFA interface flag. The [matching preview](https://veylo-4kswj4hl5-mctr1.vercel.app/) and entry script returned HTTP 200 with no live hostname or publishable key prefix in that script. Main and the production alias remained 166286d. The local secret scan checked 569 available Git blobs and the build with zero candidates.

The Home benchmark found a label mismatch and mobile LCP over target. Startup changes reduced the production-mode QA planner chunk from 266,989 to 148,864 bytes before compression. Daily loads separately. The first planner regression run read an empty list while that chunk was loading. Its reload check now waits for the daily input and then checks the same complete order immediately. The retry passed exact keyboard, mouse and touch swaps, date isolation, reload, offline conflict review, rejected stale saves and accessibility checks.

The same local Home lab test improved from 90 to 96 mobile performance and from 99 to 100 desktop. Both scored 100 for accessibility and the widget name warnings cleared. LCP changed from 3,693 to 2,720 ms mobile and from 895 to 673 ms desktop. CLS measured 0.017 mobile and 0.011 desktop. Mobile Home still misses L1246 by about 220 ms. These are synthetic local runs with 50 tasks on Chromium 158 using Lighthouse 13.9.1, outside hosted session verification. The real-device, hosted and field gates remain open.

The build and all 142 Node tests passed with zero skips. Local Chromium and Firefox each passed 2,040 layout checks, eight zoom checks, 185 owner and application checks and the synthetic widget size controls. Chromium passed 42 touch profiles, both planner workflow modes after the reload wait fix, accessibility scans, simulated provider and AI flows, the virtual authenticator and both session configurations. Firefox passed the 1,900-item planner and notification cases. Vite still warns about two lucide-react module directives.

The first anonymous measurement could not start because the Home preview already held the Vite lock. The standalone retry measured 100 performance and 100 accessibility for both sign-in presets. LCP measured 767 ms mobile and 250 ms desktop, with CLS 0. Diagnostics flagged request chains and mobile render blocking. The Chromium 1,900-item regression passed and reported a largest scripted interaction sample of 104 ms. Earlier runs with other suites competing for CPU exceeded 200 ms. This is not field INP.

## Stabilization checkpoint 21 · 27 December 2026

[Checkpoint 20](https://github.com/MCTR07/veylo/commit/c1da48c3fe150eaf9e7615a1a22cb6dcc8f9fa93) passed [four Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52051725054). The [preview](https://veylo-cokg3czb3-mctr1.vercel.app/) served HTML, entry and main JavaScript, the two task callbacks and the Teams callback with HTTP 200. GET on both POST-only APIs returned 405. The entry contains the public key format check without a matching key or hosted Supabase URL. The previous secret check covered 593 available Git blobs. Main and production remained 166286d.

Added Service desk deadlines and checks described in [the evidence index](EVIDENCE.md#checkpoint-21). Initial tests failed on missing rule support and database checks. The first browser test also needed to select the Priority dropdown by its exact role. Local synthetic Chromium 158 and Firefox 153 then each passed 2,040 layout checks, eight zoom checks, 185 application and owner checks including the lifecycle and the 1,900-item planner and reminder tests. Chromium passed 42 touch profiles, accessibility scans, regular and profession-specific planner workflows, the simulated provider and AI cases, virtual authenticator and both session configurations. No real provider consent or hosted mutation occurred.

A follow-up test proved one scheduled reminder was lost when the SLA fell in a second occurrence of the same local minute. Fixed this using stable UTC identifiers for new absolute deadlines, preserving legacy local dates. All 17 focused tests and all 147 Node tests passed with zero skips after the fix. The production-mode build passed with the two existing lucide-react warnings. The dependency audit found zero known vulnerabilities. The isolated migration rehearsal passed rollback and replay with the 1,839,357-byte fixture. The independent recovery self-test checked two primary boards, one additional board and one file and rejected count and owner mismatches.

Local Lighthouse 13.9.1 after the reminder fix measured synthetic Home at 97 mobile and 100 desktop for performance and 100 for both accessibility scores. LCP was 2,691 ms mobile and 663 ms desktop. CLS measured 0.017 and 0.011. Mobile Home remains over the 2,500 ms goal. Both anonymous presets scored 100 for performance and accessibility, with LCP 766 and 205 ms and CLS 0. Network chains and mobile render blocking remain in diagnostics.

Three standalone Chromium runs of the 1,900-row workflow after the fix reported peak scripted interaction samples of 64, 112 and 56 ms. Field INP and physical-device checks remain open.

## Stabilization checkpoint 22 · 27 December 2026

[Checkpoint 21](https://github.com/MCTR07/veylo/commit/65acb67150d2b96c37a6128d839ccabba0c336dd) passed [the four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52084388182) with 147 Node tests and zero skips. Chromium 151, Firefox 153 and WebKit 26.5 all passed the new Service desk workflow, 2,040 display checks each and the 1,900-item list and reminder workflows. Chromium reported scripted interaction samples of 16 and 48 ms. The [matching preview](https://veylo-1e88l70mo-mctr1.vercel.app/) served the application, entry and main scripts and all three callbacks with HTTP 200. The two POST-only endpoints returned 405 on GET. No actual publishable key or live project identifier was identified in the entry script. The local scan checked 613 Git blobs without a finding. Main and production remained 166286d.

Added the private sign-in record and Security Center flow in [checkpoint 22 evidence](EVIDENCE.md#checkpoint-22). Initial database tests failed because both the history API and later the inactive-account cleanup function were missing. The complete isolated set passed after adding the functions. The history exposes the timestamp, state and MFA flag for up to 20 sign-ins in 30 days. No scheduled job, hosted schema or account was changed.

Node 24.24.0 passed all 148 tests with zero skips. The build passed with both previously recorded lucide-react warnings. Chromium 158 and Firefox 153 each passed the new history workflow, 2,040 display checks, eight zoom checks and 185 application and owner checks. Chromium passed the accessibility, 42 touch profiles, both planner modes, virtual authenticator, preview guard and simulated provider and AI tests. Firefox passed the 1,900-item suite. The isolated recovery drill confirmed owner and content matches for two primary boards, one additional space and one file. Both deliberate mismatches were rejected. The staging database, MFA recovery and real provider checks remain outstanding.

Local Lighthouse 13.9.1 measured the 50-task Home fixture at 97 performance mobile and 100 desktop with 100 accessibility on both. LCP was 2,664 ms and 726 ms with CLS 0.017 and 0.011. Mobile remained above the 2,500 ms goal.

## Stabilization checkpoint 23 · 27 December 2026

[Checkpoint 22](https://github.com/MCTR07/veylo/commit/aad37daead47309187093f0d9e57778f60252dd0) passed [four GitHub Actions jobs](https://github.com/MCTR07/veylo/actions/runs/52085059610). All 148 Node tests and the three sign-in history browser scenarios passed. Chromium 151, Firefox 153 and WebKit 26.5 each passed 2,040 layout checks, eight zoom checks, 185 owner and application checks and the 1,900-row workflows. Chromium and WebKit passed 42 and 78 emulated touch profiles. Chromium recorded 16 and 48 ms scripted interaction samples. The [matching preview](https://veylo-2oy87ckwm-mctr1.vercel.app/) returned HTTP 200 for the shell, entry, main and three callbacks and 405 on GET for both POST-only endpoints. The entry contains a format check without an actual publishable key or live project ID. The local secret check covered 628 Git blobs with no finding. Main and production remained 166286d.

An experiment preloading the whole database SDK in a temporary QA build returned a 2,653 ms mobile Home LCP and a performance score of 94. It did not justify loading extra code on the sign-in screen. The retained changes load Profile, Teams and the comparison module on demand. The uncompressed QA planner chunk decreased from 148.19 to 123.63 kB. The build retained the two lucide-react warnings.

The first missing-profile-module test failed because there was no failure view. The updated Chromium test recovered by explicitly reloading before onboarding. The first full workflow run then found a missing main heading while Profile loaded. Added the heading to the loading screen and made both the layout and accessibility checks wait for the actual Profile heading. The draft test interrupts the comparison code download, verifies both JSON exports and continues with conflict, stale-write and merge checks. See [the failure scenarios](EVIDENCE.md#checkpoint-23).

Confirmed the five original branches still exist on GitHub. Their heads were [4.5 integrations](https://github.com/MCTR07/veylo/commit/62bf69fbd77561370b3ff38ee27a515993ab2cb9), [4.6 intelligence](https://github.com/MCTR07/veylo/commit/8713e2eb8ff15f312e15b9e28fd6604cd085dd85), [4.7 workspaces](https://github.com/MCTR07/veylo/commit/a93b9807cfc275ecb768fac42e5aa7480778fc8f), [4.8 security](https://github.com/MCTR07/veylo/commit/749c6ed37b04872ae0c3cb5ecb8eacfc2cf6c760) and [4.9 premium](https://github.com/MCTR07/veylo/commit/df56ff08a3bd0584a17358d39bda198893e21e19). Keep development on release/v4.9-stabilization. The only VEYLO backend listed was the existing live project in Mumbai, with no development branches. No hosted data was modified.

The updated build and all 148 Node tests passed with no skips. Chromium 158 and Firefox 153 repeated 2,040 layout checks each, including the rendered Profile page. The corrected Chromium accessibility and planner workflows passed along with 42 emulated touch profiles, both failure scenarios and simulated provider and AI settings. The 1,900-row Firefox regression also passed. The package audit reported zero known vulnerabilities across the resolved tree. All 63 dependency entries declared licenses, comprising 43 MIT, 13 MPL-2.0, three Apache-2.0, two ISC, one BSD-3-Clause and one 0BSD. Full distribution review remains open. The isolated recovery self-test preserved two primary boards, an additional board and a file, and rejected ownership and count mismatches.

Lighthouse 13.9.1 on Chromium 158 with 50 synthetic tasks recorded the following three Home runs. Mobile LCP stayed above the release target in all three. The smaller planner did not establish a speed improvement. Real authenticated and physical results remain open.

|Preset|Performance scores|Accessibility scores|LCP in ms|CLS|
|---|---|---|---|---|
|Mobile|96, 97, 96|100, 100, 100|2731, 2686, 2754|0.017, 0.017, 0.017|
|Desktop|100, 100, 100|100, 100, 100|658, 651, 653|0.011, 0.011, 0.010|

The separate sign-in page measured 100 performance and 100 accessibility on both presets, with LCP 763 ms mobile and 206 ms desktop. CLS was 0 and 0.003. Network request chains and mobile render blocking remain in the diagnostic report.

Three separate 1,900-item Chromium runs passed mixed height, edits, focus, daily paging, swapping and reminders. Peak scripted interaction samples were 72, 72 and 136 ms. Field INP remains unmeasured.

## Stabilization checkpoint 24 · 27 December 2026

[Checkpoint 23](https://github.com/MCTR07/veylo/commit/6d41ea85f9a9ab28089fb033f3a9ea82a6fd3511) passed 148 Node tests and Firefox and WebKit. [Chromium failed](https://github.com/MCTR07/veylo/actions/runs/52086128871) waiting for Saved after reminder changes. In two of three local reproductions the write succeeded but a refreshed session reopened Home. The [preview](https://veylo-f1gbuzlu9-mctr1.vercel.app/) served the shell and callbacks. Main and production stayed at 166286d.

The test now deliberately delays the planner until login has finished and triggers a token refresh during the reminder update. The previous build failed this test. The corrected build keeps the component identity stable for each signed-in account. Chromium 158 and Firefox 153 passed with 1,900 items and no extra workspace read. The virtual authenticator and isolated preview guard passed locally. No hosted database or production changes.

### Checkpoint 24 browser follow-up

[CI](https://github.com/MCTR07/veylo/actions/runs/52119232651) passed Chromium, Firefox and verification. WebKit passed 2,040 layout checks but timed out waiting for a transient loading label. The WebKit fixture now delays a requested planner script directly. A cached module may not issue a request. All engines must still renew the session, retain the screen, save the change and avoid a duplicate read. Chromium and Firefox also require the loading label.

## Stabilization checkpoint 25 · 27 December 2026

[Checkpoint 24 follow-up](https://github.com/MCTR07/veylo/commit/d9b634f826f53cdae5931a1a97815d0f0ddcd0de) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/52119770230). The [preview](https://veylo-emw16xufg-mctr1.vercel.app/) served HTML, scripts and callbacks. Main and production remained at 166286d.

A delayed valid session response masked a newer revocation when reconnect events arrived during the request. The original build failed the new four-second denial assertion. A pending refresh now triggers a follow-up after the in-flight check, and a denial stops polling until verification. The isolated Chromium test confirmed immediate closure on the denial, identical stored draft contents, no new board read before retry and recovery after a successful retry. Local builds, 148 Node tests with zero skips, simulated passkeys and MFA, task callback and preview session guard passed. No live accounts, permissions or database settings changed.

## Stabilization checkpoint 26 · 27 December 2026

[Checkpoint 25](https://github.com/MCTR07/veylo/commit/6f9d6732ca28ea7a9897eb2fc4e4d962cc475ef9) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/52120637292). Its [preview](https://veylo-hcqx2qz7x-mctr1.vercel.app/) served the shell, scripts and callbacks. Production remained at 166286d.

The first regression reproduced a mismatched draft and base after removing the old base failed. The second reproduced a readable draft blocked by a malformed base. Invalidate changed bases before storing a replacement, and allow export of a readable draft when its comparison base is unusable. A third test confirms quota failure writing the replacement base leaves the new draft without a stale base. Chromium 158 passed the new damaged-base scenario, both downloaded copies, existing comparison failure, cancellation, stale review rejection and merged reload. The separate role-mode browser workflow passed. TypeScript/Vite build and 151 Node tests passed with no skips. No hosted session or data verification is claimed.

The requested zero-cost Mumbai staging project was rejected by the free-plan active-project limit. The explicitly authorized temporary pause of the separate non-VEYLO project was rejected twice with a hibernation-state error. The listing still reports both projects active. There were no hosted database writes, billing changes or production promotion. Staging remains blocked until the provider resolves the project state or a free slot becomes available.

## Stabilization checkpoint 27 · 27 December 2026

[Checkpoint 26](https://github.com/MCTR07/veylo/commit/050961fc77235904b882adaf5bef8df4e0c2d243) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/52127676841). The [preview](https://veylo-918g95vzz-mctr1.vercel.app/) served the shell, scripts and all three callbacks. Both POST-only APIs rejected GET. Production remained at 166286d.

A controlled browser clock shift without interval delivery exposed stale pause behavior in the original build. The first reproduction used the wrong units in Playwright's clock API; the corrected test reproduced the failure against checkpoint 26. The corrected planner uses the absolute deadline on pause and reload, locks task selection for in-progress sessions, rejects invalid persisted timer values and keeps completed receipts until the workspace has a durable copy. A replay after a saved completion cannot add the same focus session twice.

The original break clock reset when leaving Focus. The additional regression failed before the fix and passed after adding a separate per-workspace tab clock with absolute timestamps and accumulated milliseconds. Paused and running clocks survive view changes and refresh; break completion does not generate focus statistics. The combined TypeScript/Vite build passed. All 156 Node tests passed with zero skips. Chromium 158 passed the full planning flow and the separate role-mode flow. No real hosted database or physical device was used.

Support acknowledged the staging capacity request, and the project list still reports both free slots occupied. Hosted authentication, actual browser suspension and other release checks remain open. No production settings or database records were changed.

## Stabilization checkpoint 28 · 27 December 2026

[Checkpoint 27](https://github.com/MCTR07/veylo/commit/2e61186b596f0601cd90f60e3a83d61f78d42745) passed [all four CI jobs](https://github.com/MCTR07/veylo/actions/runs/52144414021). The [preview](https://veylo-daync3k3v-mctr1.vercel.app/) was ready; production remained at 166286d.

The new service-worker tests initially failed because the worker did not handle reminder clicks. The click now opens a fixed same-origin Insights destination rather than navigating a potentially unsaved workspace. A new session-only tab requires the ordinary sign-in, and the route is consumed after the authenticated planner mounts. The open-tab fallback uses a separate window with no opener. No notification includes a task name, account ID or arbitrary destination.

Same-origin receipt coordination now uses Web Locks and local storage when supported. Migrate existing tab-local receipt identifiers and prune expired records on subsequent enabled checks; no titles are stored in the receipt. Existing unsupported-browser behavior remains tab-local. The local build and all 159 Node tests passed. Chromium 158 passed the 1,900-item regression, including the permission fixtures, two-tab duplicate prevention, reload, authenticated routing and slow-load renewal. Native notification interaction, closed-browser push, separate devices, storage failure and hosted identity still require further verification. The free staging project remains blocked; no hosted database or production change was made.
