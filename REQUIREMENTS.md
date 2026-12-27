# Veylo 4.9 acceptance register

Priority and next action come from BLOCKERS.md. Use the line ID in the 1,523-line completion contract. Decimal suffixes split clauses or viewport sizes. Sections 1–12 apply across all five builds. Rows retain the original intent, with private account details omitted. The leading contract takes precedence.

Each row inherits the matching section below, then its version or Other. Paths start at src/ and test names start at tests/. These are inspection and test targets. A path alone supplies no pass evidence. Last fully verified revision is unset for every open item. See [evidence index](EVIDENCE.md), [checkpoint evidence](PROGRESS.md) and [dependencies and next steps](BLOCKERS.md).

AWAITING means implemented and awaiting independent verification. For concurrent revocation see [checkpoint 25](EVIDENCE.md#checkpoint-25). For recent sign-ins see [checkpoint 22](EVIDENCE.md#checkpoint-22). For ticket SLAs see [checkpoint 21](EVIDENCE.md#checkpoint-21). For L1135–1137 see [checkpoint 17](EVIDENCE.md#checkpoint-17). See [the tested behavior](EVIDENCE.md#checkpoint-11) at [8346603](https://github.com/MCTR07/veylo/commit/83466035e9346bcc9c5cc1013c7add1886747849) and repeat with isolated hosted accounts, real devices and a screen reader. PENDING means implementation or evidence is still owed. PARTIAL indicates code or limited checks. CONFIG requires external configuration. BLOCKED needs independent access or approval. For each row implement the stated behavior, test its positive, denied and failure paths with isolated data, check persistence and accessibility, then verify on the same hosted build. Record the exact test and commit before changing the row to VERIFIED. For exclusions, require evidence that the prohibited behavior is absent. No exceptions approved.

|Section|Implementation or review target|Test family|Dependency|
|---|---|---|---|
|4.5|Connections.tsx, SourceInfo.tsx | owner_browser.py | OAuth|
|4.5.1|providers.ts, Teams.tsx, teamSettings.ts, Profile.tsx, CalendarPublish.tsx, calendarWrite.ts, ../supabase/proposals/calendar.sql, Connections.tsx, exchange.ts, taskRefresh.ts, modules.ts, TaskPublish.tsx, taskWrite.ts, TaskSync.tsx, taskCallback.ts, ../api/task-sync.js, ../lib/taskFeed.js, ../supabase/proposals/task_grants.sql | workspace.test.mjs, providers.test.mjs, calendar-write.test.mjs, owner.test.mjs, task-refresh.test.mjs, owner_browser.py, task-write.test.mjs, task-sync.test.mjs, grants.test.mjs, security_browser.py | OAuth|
|4.5.2|providers.ts, Connections.tsx, CalendarPublish.tsx, calendarWrite.ts, ../supabase/proposals/calendar.sql, exchange.ts, taskRefresh.ts, modules.ts, TaskPublish.tsx, taskWrite.ts, TaskSync.tsx, taskCallback.ts, ../api/task-sync.js, ../lib/taskFeed.js, ../supabase/proposals/task_grants.sql | providers.test.mjs, calendar-write.test.mjs, owner.test.mjs, owner_browser.py, task-refresh.test.mjs, task-write.test.mjs, task-sync.test.mjs, grants.test.mjs, security_browser.py | OAuth|
|4.5.3|exchange.ts, Connections.tsx, Daily.tsx | exchange.test.mjs | Web|
|4.5.4|providers.ts, exchange.ts, Connections.tsx, taskRefresh.ts, modules.ts, TaskPublish.tsx, taskWrite.ts, TaskSync.tsx, taskCallback.ts, ../api/task-sync.js, ../lib/taskFeed.js, ../supabase/proposals/task_grants.sql | providers.test.mjs, task-refresh.test.mjs, owner_browser.py, task-write.test.mjs, task-sync.test.mjs, grants.test.mjs, security_browser.py | OAuth|
|4.6|Assistant.tsx, Intelligence.tsx | assist.test.mjs | AI|
|4.6.1|Intelligence.tsx, WorkingHours.tsx, LocalCoach.tsx, coach.ts, workHours.ts, suggest.ts | work-hours.test.mjs, suggest.test.mjs, owner_browser.py | Web|
|4.6.2|Intelligence.tsx, WorkingHours.tsx, workHours.ts, suggest.ts, coach.ts, restore.ts | work-hours.test.mjs, suggest.test.mjs, owner_browser.py | Web|
|4.6.3|Assistant.tsx, ../api/assist.js, ../supabase/proposals/ai_limits.sql | assist.test.mjs, assistant-safety.test.mjs, owner.test.mjs, owner_browser.py | AI|
|4.7|Modules.tsx, ModuleDetails.tsx, WorkflowTools.tsx, Spaces.tsx, Personal.tsx, Profile.tsx, homeWidgets.ts, workspace.ts | workspace.test.mjs, workflows.test.mjs, modules.test.mjs, owner_browser.py | Web|
|4.8|Security.tsx, OwnerCenter.tsx | owner.test.mjs | DB|
|4.8.2|AccountAccess.tsx, RecentSignIns.tsx, SessionAlert.tsx, Security.tsx, SignInMethods.tsx, main.tsx, StepUp.tsx, ../supabase/proposals/session_controls.sql, limits.ts, ../lib/environment.js, ../vite.config.ts | owner.test.mjs, sign-ins.test.mjs, isolation.test.mjs, security_browser.py, owner_browser.py, session-guard.test.mjs, large_list.py | DB|
|4.8.3|../supabase, client.ts, draftStorage.ts, DraftReview.tsx, ../supabase/proposals/integrity.sql, ../STORAGE.md | rehearsal.test.mjs, owner.test.mjs, access.test.mjs, guard.test.mjs, draft-storage.test.mjs, conflicts.test.mjs, security_browser.py | DB|
|4.8.4|main.tsx, ../vercel.json, client.ts, ../api/assist.js, limits.ts, ../lib/environment.js, ../vite.config.ts | isolation.test.mjs, assistant-safety.test.mjs, owner.test.mjs, session-guard.test.mjs, security_browser.py | DB|
|4.8.5|../scripts/recovery.mjs, Connections.tsx, restore.ts, storedSize.ts, download.ts, DraftReview.tsx, ArchiveReview.tsx, retention.ts | rehearsal.test.mjs, recovery.test.mjs, retention.test.mjs, restore.test.mjs, conflicts.test.mjs, browser.py | DB|
|4.9|Planner.tsx, Personal.tsx, Profile.tsx, homeWidgets.ts, DraftReview.tsx, draftStorage.ts, restore.ts | daily.test.mjs, owner_browser.py, browser.py, draft-storage.test.mjs, conflicts.test.mjs | Web|
|4.9.2|Daily.tsx, Planner.tsx, PlanningViews.tsx, usePrioritySwap.ts, WorkRows.tsx, windowing.ts, usePrinting.ts | daily.test.mjs, premium.test.mjs, browser.py, display.py, large_list.py, windowing.test.mjs | Web|
|4.9.3|Command.tsx | owner_browser.py | Web|
|4.9.4|Daily.tsx, Planner.tsx, focusClock.ts, BreakClock.tsx, breakClock.ts, Ambience.tsx | focus-clock.test.mjs, break-clock.test.mjs, browser.py | Web|
|4.9.5|Daily.tsx, CalendarTools.tsx, premium.ts | premium.test.mjs, exchange.test.mjs, owner_browser.py | Web|
|4.9.6|Insights.tsx, Personal.tsx, premium.ts | premium.test.mjs, owner_browser.py | Web|
|4.9.7|Insights.tsx, notifications.ts, Reminders.tsx, ../public/sw.js | premium.test.mjs, notifications.test.mjs, notification-click.test.mjs, large_list.py, owner_browser.py | Push|
|4.9.8|Insights.tsx, studio.css | owner_browser.py | Web|
|5|personal.css, v4.css, Planner.tsx, Insights.tsx, editorViewport.ts | display.py, touch.py, owner_browser.py, restore.test.mjs | Device|
|6|bootstrap.ts, main.tsx, PageLoad.tsx, DraftReview.tsx, Planner.tsx, Personal.tsx, Profile.tsx, homeWidgets.ts, WorkRows.tsx, windowing.ts, ../vite.config.ts | browser.py, owner_browser.py, large_list.py, windowing.test.mjs, home-lighthouse.mjs, Lighthouse | Device|
|7|dailyModel.ts, Personal.tsx, Profile.tsx, homeWidgets.ts | daily.test.mjs, owner_browser.py | Web|
|8|../tests | all test suites | QA|
|4|personal.css, studio.css | display.py | Web|
|Other|../PROGRESS.md, ../README.md | review and CI | Release|
|4.7.1|Planner.tsx, Modules.tsx, Attachments.tsx, ModuleDetails.tsx, TicketRules.tsx, ticketSla.ts, modules.ts, ../supabase/proposals/attachments.sql, ../supabase/proposals/integrity.sql | modules.test.mjs, ticket-sla.test.mjs, rehearsal.test.mjs, owner.test.mjs, browser.py, owner_browser.py | DB|
|4.9.1|Personal.tsx, Profile.tsx, homeWidgets.ts, Planner.tsx, premium.ts | premium.test.mjs, owner_browser.py, display.py, home-lighthouse.mjs | Web|
|4.8.1|Security.tsx, Support.tsx, CalendarAccess.tsx, ../supabase/proposals/security.sql, ../supabase/proposals/support.sql, ../supabase/proposals/calendar.sql | owner.test.mjs, owner_browser.py | DB|
|2|../PROGRESS.md, ../scripts/check-secrets.py | isolation.test.mjs, access.test.mjs | QA|
|9|../.github/workflows, ../PROGRESS.md | register.test.mjs, review and CI | Release|
|10|../.env.example, ../BLOCKERS.md | isolation.test.mjs | Release|
|12|../PROGRESS.md, ../EVIDENCE.md | register.test.mjs | Release|
|4.7.6|Modules.tsx, WorkflowTools.tsx, workflows.ts | retention.test.mjs, workflows.test.mjs, owner_browser.py | Web|

|Scope|Pending|Partial|Configuration|Blocked|Awaiting verification|Verified|Deferred|Not applicable|Total|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|4.5|0|61|32|0|0|0|0|0|93|
|4.6|0|61|1|0|0|0|0|0|62|
|4.7|0|128|0|0|5|0|0|0|133|
|4.8|0|113|4|1|1|0|0|0|119|
|4.9|0|144|1|0|17|0|0|0|162|
|Common|28|383|0|20|0|0|0|0|431|
|All|28|890|38|21|23|0|0|0|1000|

|ID|Section|State|Acceptance requirement|
|---|---|---|---|
|L0004.1|Contract|PARTIAL|READ THIS ENTIRE FILE BEFORE ACTING.|
|L0004.2|Contract|PARTIAL|The continuation brief and complete original requirements below are integral to this contract.|
|L0004.3|Contract|PARTIAL|This opening contract supersedes any conflicting execution instructions, not the feature scope.|
|L0004.4|Contract|PARTIAL|Do not start a new product or add V5.0 features.|
|L0004.5|Contract|PARTIAL|Work on the existing repository.|
|L0004.6|Contract|PARTIAL|The goal is actual implementation and evidence, not a plan or a cosmetic preview.|
|L0007.1|Contract|PARTIAL|Connect authorized GitHub, Supabase and Vercel accounts.|
|L0007.2|Contract|PARTIAL|Inspect current HEAD, all five release branches, main, open changes, CI, migrations, deployment aliases, actual source and configuration.|
|L0007.3|Contract|PARTIAL|Historical links and test counts below are not current proof.|
|L0007.4|Contract|PARTIAL|Preserve genuine data, existing behavior, ordering, accounts, settings, sole Super Admin and brand.|
|L0007.5|Contract|PARTIAL|Create a recoverable checkpoint and a new cumulative stabilization branch from the verified latest V4.9.|
|L0007.6|Contract|PARTIAL|Do not overwrite concurrent work.|
|L0007.7|Contract|PARTIAL|Never merge main, promote production, grant additional admins, incur charges or change live database/auth configuration without explicit approval.|
|L0007.8|Contract|PARTIAL|Use a separate staging backend and synthetic test accounts; if isolation cannot be provisioned safely, use local isolated services and mark hosted tests blocked.|
|L0007.9|Contract|PARTIAL|Do not copy production secrets or private data into staging.|
|L0007.10|Contract|PARTIAL|Keep previews from writing to production during testing.|
|L0010.1|Contract|PARTIAL|Read every numbered section and every feature bullet in the original brief embedded below.|
|L0010.2|Contract|PARTIAL|Create a durable REQUIREMENTS.md or machine-readable equivalent with one stable ID per atomic requirement (including existing features, negative requirements, device coverage, performance, security, testing and release gates).|
|L0010.3|Contract|PARTIAL|Cross-reference source section and exact requirement, version, priority, dependencies, current implementation path, migration/configuration, acceptance criteria, test IDs and evidence, last verified commit, status, blocker and next action.|
|L0010.4|Contract|PARTIAL|Include all previously reported completed, partial, staged, pending, unverified and configuration-dependent features.|
|L0010.5|Contract|PARTIAL|Reconcile prior reports with actual source; never assume completed means verified.|
|L0010.6|Contract|PARTIAL|Audit coverage against the original brief before release; no silently omitted bullets.|
|L0010.7|Contract|PARTIAL|Maintain PROGRESS.md, CHANGELOG and a blocker register at every checkpoint.|
|L0010.8|Contract|PARTIAL|Report counts by status derived from the inventory, not guessed percentages.|
|L0011.1|Contract|PARTIAL|Statuses: VERIFIED (all applicable gates passed); IMPLEMENTED/AWAITING VERIFICATION; PARTIAL; PENDING; CONFIGURATION REQUIRED; BLOCKED; NOT APPLICABLE (specific evidence and rationale, never a shortcut); DEFERRED (only with explicit owner approval).|
|L0011.2|Contract|PARTIAL|Ready for preview, ready for release and live are distinct deployment states, not feature completion states.|
|L0014.2|Contract|PARTIAL|V4.8 security foundation first: isolated staging; owner/admin/user RBAC, immutable UUID authorization, restricted seats, mandatory admin MFA, optional user MFA, passkeys/biometrics where supported, session/device management, login activity, recovery, alerts, account lifecycle, consent, audit trails, RLS/column/field access, storage, constraints, concurrent updates, API security, backup/restore, trash/retention.|
|L0014.3|Contract|PARTIAL|Evaluate and implement necessary reversible data normalization with compatibility and tested migration/rollback.|
|L0014.4|Contract|PARTIAL|Do not apply to production without approval.|
|L0014.5|Contract|PARTIAL|Check all application security items in the original brief, including rate limits, leaked-password protection, headers, OAuth PKCE/state, upload validation, dependency audit and secret hygiene.|
|L0014.6|Contract|PARTIAL|Test negative permissions with anonymous, regular users A/B, restricted admins and owner, including AAL1/AAL2, direct API/RPC calls, cross-account access and privilege escalation.|
|L0014.7|Contract|PARTIAL|No extra admin grants.|
|L0015.2|Contract|PARTIAL|V4.5: finish every Microsoft and Google service in the brief, including optional consent services, not just first-page adapters.|
|L0015.3|Contract|PARTIAL|Implement secure server-side token lifecycle, least privilege, pagination, incremental/background sync, retries/backoff, rate limits, deduplication, recurrence/time zones, deletion/update handling, conflict resolution, connection history/health, manual fallback, disconnect/revoke and data retention controls.|
|L0015.4|Contract|PARTIAL|Implement authorized write-back with preview/confirmation and idempotency.|
|L0015.5|Contract|PARTIAL|Finish CSV/Excel-compatible, ICS/Apple, JSON complete restore, PDF/print and WhatsApp drafts.|
|L0015.6|Contract|PARTIAL|Test expired/revoked tokens, offline/network failure, duplicate imports, malformed files, cross-account access and real provider consent.|
|L0015.7|Contract|PARTIAL|No shortcut masquerading as a connected service.|
|L0016.2|Contract|PARTIAL|V4.6: finish all assistant commands, summaries, task breakdown, daily/weekly/monthly planning, deadline risk, dependencies, scheduling across work windows/time zones, locks, preview/edit/reject/undo, workload balancing, carry-forward and focus recommendations.|
|L0016.3|Contract|PARTIAL|Keep deterministic local fallback.|
|L0016.4|Contract|PARTIAL|Complete provider-independent server integration, opt-in, daily/monthly limits, monitoring, owner controls, request validation, prompt-injection defenses, action confirmation and privacy.|
|L0016.5|Contract|PARTIAL|Verify real provider calls only after authorized configuration; never send private data without consent or purchase credits without approval.|
|L0017.2|Contract|PARTIAL|V4.7: complete every profession and every bullet in the original scope.|
|L0017.3|Contract|PARTIAL|Replace insufficient generic trackers with dedicated workflows where required.|
|L0017.4|Contract|PARTIAL|Implement independent personal workspaces and membership isolation where applicable, role mixing/customization, full ticket lifecycle and SLA, secure attachments, academic timetable/attendance/GPA/DSA/research/placement, freelance clients/invoices/payments/billable hours/contracts, professional approvals/reports/documents, business goals/expenses/revenue/team planning, personal habits/journal/travel/reading/routines.|
|L0017.5|Contract|PARTIAL|Test data preservation when changing roles and switching workspaces.|
|L0017.6|Contract|PARTIAL|Do not expand into unrelated V5 collaboration features beyond the approved requirements.|
|L0018.2|Contract|PARTIAL|V4.9: complete all eight subsections (Home, planner, command center, focus, calendar, analytics, notifications, themes).|
|L0018.3|Contract|PARTIAL|Verify saved layouts, privacy, personalization, genuine metrics, full command coverage, all planner views and spreadsheet controls, exact swap semantics A B C D E -> A E C D B -> D E C A B, per-date isolation and persistence, mouse/touch/keyboard operation.|
|L0018.4|Contract|PARTIAL|Finish recurring events, calendar overlays, resizing, time blocking, push/background notifications, quiet hours, timer recovery, offline reconciliation, accessibility and responsive UI.|
|L0018.5|Contract|PARTIAL|Preserve original theme and settings.|
|L0018.6|Contract|PARTIAL|Verify clean onboarding, exactly one editable example task per original brief excluded from analytics and never resurrected after dismissal; no demo statistics or fake records.|
|L0019.2|Contract|PARTIAL|Cross-cutting QA and release candidate: audit every original requirement again, fix all discovered defects, run full regression and security suites on the final combined commit, deploy isolated preview, verify runtime and record evidence.|
|L0019.3|Contract|PARTIAL|No feature expansion until closure.|
|L0022.1|Contract|PARTIAL|For each feature: real functional UI and backend where applicable; persisted and isolated data; validation and authorization; loading/empty/error/retry states; accessibility and keyboard/touch support; responsive behavior; unit/integration/end-to-end and negative tests as applicable; reload and cross-session persistence; no regression; documentation; verified deployed preview at matching commit.|
|L0022.2|Contract|PARTIAL|Test real service behavior separately from mocks.|
|L0022.3|Contract|PARTIAL|A passing build, screenshot, mock, placeholder, disabled button, adapter, SQL proposal or successful deploy alone is not proof.|
|L0022.4|Contract|PARTIAL|Never fabricate tests, metrics or provider connections.|
|L0022.5|Contract|PARTIAL|Fix failures and rerun affected and final regression suites.|
|L0022.6|Contract|PARTIAL|Record exact commands, environment, test counts, failures/skips, CI links and commit IDs.|
|L0022.7|Contract|PARTIAL|Keep sensitive evidence redacted.|
|L0022.8|Contract|PARTIAL|For any non-applicable gate explain why.|
|L0025.1|Contract|PARTIAL|Execute all original testing requirements, including auth/MFA/session/role/RLS/column isolation, imports/exports, OAuth expiration/disconnect, offline conflicts, calendar DST/recurrence, notification permissions, focus recovery, backup restoration, accessibility and performance.|
|L0025.2|Contract|PARTIAL|Test all listed viewport widths in Chromium, Firefox and WebKit; cover zoom, font scaling, touch, orientation, safe areas and virtual keyboard.|
|L0025.3|Contract|PARTIAL|Distinguish emulation from physical hardware; do not claim physical device coverage without devices.|
|L0025.4|Contract|PARTIAL|Run automated accessibility checks plus manual keyboard/screen-reader review where available; measure Lighthouse performance >90, accessibility >95, LCP <2.5s, CLS <0.1, INP <200ms where measurable; report actual environment and values, not targets as results.|
|L0025.5|Contract|PARTIAL|Audit dependency licenses/vulnerabilities, secrets, logs, storage and deployment configuration.|
|L0025.6|Contract|PARTIAL|Run migration dry run and recovery drill in isolation; compare counts, ownership and integrity.|
|L0025.7|Contract|PARTIAL|Release candidate must have no unresolved critical/high security defects, no known data-loss defects, no failed required tests, and all original requirements verified or explicitly accepted exceptions.|
|L0025.8|Contract|PARTIAL|A blocked requirement is not finished.|
|L0025.9|Contract|PARTIAL|Production release requires explicit owner approval even if all gates pass.|
|L0025.10|Contract|PARTIAL|Provide migration order, rollback plan, monitoring and post-release smoke tests.|
|L0028.1|Contract|PARTIAL|Continue all independent engineering without repeated minor approvals.|
|L0028.2|Contract|PARTIAL|For credentials/consent/physical devices/paid services/production approval, give exact provider portal, environment variable names (not values), callback URLs, scopes, setup and verification steps, owner action and affected requirement IDs.|
|L0028.3|Contract|PARTIAL|Never ask for private secrets in chat.|
|L0028.4|Contract|PARTIAL|Keep unavailable features safely disabled and honestly labeled.|
|L0028.5|Contract|PARTIAL|Do not bypass security or use fake services to declare completion.|
|L0028.6|Contract|PARTIAL|If session limits interrupt work, commit safe changes, update inventory and progress, and give precise resume command/branch and next task.|
|L0028.7|Contract|PARTIAL|Do not claim background work unless actually supported.|
|L0028.8|Contract|PARTIAL|Do not stop at an audit or plan; implement, test, fix and repeat as far as authorized environment allows.|
|L0031.1|Contract|PARTIAL|Provide a per-version and per-requirement status register, completed evidence, pending/blocked/failed/skipped items, actual test and performance results, security and migration findings, real integration/AI status, branch/commit/CI/preview links, remaining owner actions, known limitations and decisions made independently.|
|L0031.2|Contract|PARTIAL|Distinguish preview from production.|
|L0031.3|Contract|PARTIAL|Do not declare V4.9 complete while any required item remains unresolved.|
|L0031.4|Contract|PARTIAL|Obtain explicit acceptance for exceptions; do not silently reduce scope.|
|L0031.5|Contract|PARTIAL|Deliver the final verified release candidate, not a new roadmap.|
|L0031.6|Contract|PARTIAL|Begin now with baseline audit, requirement inventory and actual implementation.|
|L0069|Scope|PARTIAL|Act as my senior full-stack software engineer, product architect, UI/UX designer, database architect, AI engineer, cybersecurity engineer, DevOps engineer and QA engineer.|
|L0073|Scope|PARTIAL|Your responsibility is to develop VEYLO into a premium, production-ready personal productivity platform.|
|L0076|Scope|PARTIAL|Complete development from V4.5 through V4.9.|
|L0078|Scope|PARTIAL|Take the necessary time. Prioritize quality, security, reliability, performance and functionality over speed.|
|L0081|Scope|PARTIAL|Do not stop after creating an implementation plan.|
|L0082|Scope|PARTIAL|Proceed with actual implementation and testing.|
|L0096|1|PARTIAL|React|
|L0097|1|PARTIAL|TypeScript|
|L0098|1|PARTIAL|Vite|
|L0099|1|PARTIAL|Supabase|
|L0100|1|PARTIAL|PostgreSQL|
|L0101|1|PARTIAL|Supabase Authentication|
|L0102|1|PARTIAL|GitHub|
|L0103|1|PARTIAL|Vercel|
|L0104|1|PARTIAL|Progressive Web App|
|L0110|1|PARTIAL|Preserve this account as the sole Super Admin.|
|L0114|1|PARTIAL|Inspect the actual GitHub repository.|
|L0115|1|PARTIAL|Inspect all existing branches and commits.|
|L0116|1|PARTIAL|Verify the current production deployment.|
|L0117|1|PARTIAL|Inspect Supabase tables, functions, policies and permissions.|
|L0118|1|PARTIAL|Inspect existing authentication configurations.|
|L0119|1|PARTIAL|Review existing features and unfinished work.|
|L0120|1|PARTIAL|Identify bugs, security concerns and technical debt.|
|L0121|1|PARTIAL|Establish a tested rollback point.|
|L0122|1|PARTIAL|Check whether I have made any changes since V4.4.|
|L0124|1|PARTIAL|Never create an unrelated replacement project.|
|L0125|1|PARTIAL|Continue from the existing working application.|
|L0131|2|PARTIAL|Preserve genuine user data.|
|L0132|2|PARTIAL|Preserve existing user accounts.|
|L0133|2|PARTIAL|Preserve existing authentication.|
|L0134|2|PARTIAL|Preserve existing layouts and settings.|
|L0135|2|PARTIAL|Preserve existing functionality.|
|L0136|2|PARTIAL|Preserve the Owner Control Center.|
|L0137|2|PARTIAL|Preserve profession-based workspaces.|
|L0138|2|PARTIAL|Preserve existing task and ticket ordering.|
|L0139|2|PARTIAL|Preserve existing integrations.|
|L0140|2|PARTIAL|Preserve desktop and mobile functionality.|
|L0141|2|PARTIAL|Never introduce demo productivity statistics.|
|L0142|2|PARTIAL|Never introduce fake users or fake meetings.|
|L0143|2|PARTIAL|Never overwrite another developer's changes.|
|L0144|2|PARTIAL|Never expose credentials or private API keys.|
|L0145|2|PARTIAL|Never silently enable paid services.|
|L0146|2|PARTIAL|Never perform destructive database migrations without explicit authorization.|
|L0148|2|PARTIAL|Never claim an integration works unless verified.|
|L0149|2|PARTIAL|Never claim a test passed without executing it.|
|L0150|2|BLOCKED|Never promote a release to production without my explicit approval.|
|L0153|2|PARTIAL|All new features should be modular, maintainable and independently configurable.|
|L0156|2|PARTIAL|Existing users should retain their current experience unless they choose to enable new features.|
|L0163|3|PARTIAL|Discover all available connected tools and installed development skills before starting.|
|L0168|3|PARTIAL|GitHub repository management|
|L0169|3|PARTIAL|Vercel deployment|
|L0170|3|PARTIAL|Supabase development|
|L0171|3|PARTIAL|PostgreSQL optimization|
|L0172|3|PARTIAL|React best practices|
|L0173|3|PARTIAL|TypeScript|
|L0174|3|PARTIAL|Frontend engineering|
|L0175|3|PENDING|Premium UI/UX design|
|L0176|3|PENDING|Figma|
|L0177|3|PARTIAL|Browser automation|
|L0178|3|PARTIAL|Playwright|
|L0179|3|PARTIAL|Accessibility testing|
|L0180|3|PARTIAL|Security auditing|
|L0181|3|PARTIAL|Performance optimization|
|L0182|3|PARTIAL|Progressive Web Apps|
|L0183|3|PENDING|GSAP|
|L0184|3|PENDING|Three.js|
|L0185|3|PARTIAL|AI integration|
|L0186|3|PARTIAL|API development|
|L0187|3|PARTIAL|Automated testing|
|L0188|3|PARTIAL|Systematic debugging|
|L0189|3|PARTIAL|Test-driven development|
|L0190|3|PARTIAL|Code review|
|L0192|3|PARTIAL|If additional open-source libraries or skills are necessary, inspect their source, maintenance status, permissions and licenses before installation.|
|L0196|3|PARTIAL|Prefer reputable, lightweight, production-ready dependencies.|
|L0199|3|PARTIAL|Do not install unnecessary packages.|
|L0205|4|PARTIAL|Preserve the original Veylo brand identity.|
|L0209|4|PARTIAL|Warm Cream: #EFE6D5|
|L0210|4|PARTIAL|Muted Seafoam: #9DBEB7|
|L0211|4|PARTIAL|Vermilion: #E73213|
|L0212|4|PARTIAL|Charcoal: #191C22|
|L0216|4|PENDING|Premium editorial aesthetic.|
|L0217|4|PENDING|Sophisticated and minimal.|
|L0218|4|PARTIAL|Elegant serif headings.|
|L0219|4|PARTIAL|Clean sans-serif body typography.|
|L0220|4|PARTIAL|Consistent typography hierarchy.|
|L0221|4|PENDING|Carefully balanced spacing.|
|L0222|4|PARTIAL|Refined icons.|
|L0223|4|PENDING|Smooth micro-interactions.|
|L0224|4|PENDING|Subtle depth and shadows.|
|L0225|4|PENDING|Lightweight animations.|
|L0226|4|PARTIAL|Excellent light mode.|
|L0227|4|PARTIAL|Excellent dark mode.|
|L0228|4|PARTIAL|System theme.|
|L0229|4|PARTIAL|Accessible contrast.|
|L0230|4|PARTIAL|Reduced-motion support.|
|L0234|4|PENDING|Avoid — Generic AI-generated dashboards.|
|L0235|4|PENDING|Avoid — Excessive gradients.|
|L0236|4|PENDING|Avoid — Decorative clutter.|
|L0237|4|PENDING|Avoid — Excessive glassmorphism.|
|L0238|4|PENDING|Avoid — Oversized cards.|
|L0239|4|PENDING|Avoid — Unnecessary animations.|
|L0240|4|PENDING|Avoid — Unnecessary 3D objects.|
|L0241|4|PENDING|Avoid — Excessive use of vermilion.|
|L0242|4|PENDING|Avoid — Changing layouts without a functional reason.|
|L0244|4|PENDING|Use subtle 3D interactions only where they improve the user experience and device performance permits.|
|L0251|4.5|PARTIAL|Create a dedicated section called Integrations.|
|L0253|4.5|PARTIAL|Build a premium integration management center.|
|L0257|4.5|PARTIAL|Service icon.|
|L0258|4.5|PARTIAL|Service name.|
|L0259|4.5|PARTIAL|Description.|
|L0260|4.5|PARTIAL|Connection status.|
|L0261|4.5|PARTIAL|Connect button.|
|L0262|4.5|PARTIAL|Disconnect button.|
|L0263|4.5|PARTIAL|Manage permissions.|
|L0264|4.5|PARTIAL|Synchronization settings.|
|L0265|4.5|PARTIAL|Last successful synchronization.|
|L0266|4.5|PARTIAL|Manual refresh.|
|L0267|4.5|PARTIAL|Error handling.|
|L0268|4.5|PARTIAL|Privacy information.|
|L0269|4.5|PARTIAL|Reauthorization option.|
|L0273|4.5|PARTIAL|External shortcuts.|
|L0274|4.5|PARTIAL|Sharing drafts.|
|L0275|4.5|PARTIAL|Import/export functionality.|
|L0276|4.5|PARTIAL|Authenticated API connections.|
|L0277|4.5|PARTIAL|One-way synchronization.|
|L0278|4.5|PARTIAL|Two-way synchronization.|
|L0280|4.5|PARTIAL|Never present a shortcut as a connected account.|
|L0286|4.5.1|PARTIAL|Implement Microsoft Graph integration using Microsoft Entra ID and secure OAuth.|
|L0291|4.5.1|CONFIG|Microsoft account connection.|
|L0292|4.5.1|CONFIG|Microsoft Teams.|
|L0293|4.5.1|CONFIG|Outlook Calendar.|
|L0294|4.5.1|CONFIG|Microsoft To Do.|
|L0295|4.5.1|CONFIG|Microsoft Planner, where authorized and supported.|
|L0296|4.5.1|CONFIG|Outlook Mail, with optional consent.|
|L0297|4.5.1|CONFIG|OneDrive, with optional consent.|
|L0301|4.5.1|CONFIG|Import upcoming meetings.|
|L0302|4.5.1|CONFIG|Display Teams meeting links.|
|L0303|4.5.1|CONFIG|Show calendar availability.|
|L0304|4.5.1|CONFIG|Import assigned tasks.|
|L0305|4.5.1|CONFIG|Import due dates.|
|L0306|4.5.1|CONFIG|Display meeting organizers.|
|L0307|4.5.1|CONFIG|Detect scheduling conflicts.|
|L0308|4.5.1|CONFIG|Show tasks beside meetings.|
|L0309|4.5.1|CONFIG|Allow users to convert meetings into tasks.|
|L0310|4.5.1|PARTIAL|Support calendar event creation.|
|L0311|4.5.1|PARTIAL|Allow optional task synchronization.|
|L0312|4.5.1|PARTIAL|Support selected calendar visibility.|
|L0313|4.5.1|PARTIAL|Handle time zones correctly.|
|L0314|4.5.1|PARTIAL|Handle recurring events.|
|L0315|4.5.1|PARTIAL|Detect deleted and changed events.|
|L0316|4.5.1|CONFIG|Prevent duplicate tasks and events.|
|L0317|4.5.1|CONFIG|Handle expired authorization.|
|L0318|4.5.1|CONFIG|Respect organization-level restrictions.|
|L0320|4.5.1|CONFIG|Do not send messages, emails or modify external events without the user's authorization.|
|L0327|4.5.2|PARTIAL|Implement secure Google OAuth integrations for:|
|L0329|4.5.2|CONFIG|Google Calendar.|
|L0330|4.5.2|CONFIG|Google Tasks.|
|L0331|4.5.2|CONFIG|Gmail.|
|L0332|4.5.2|CONFIG|Google Drive.|
|L0336|4.5.2|CONFIG|Import calendar events.|
|L0337|4.5.2|CONFIG|Display upcoming meetings.|
|L0338|4.5.2|CONFIG|Display Google Meet links.|
|L0339|4.5.2|PARTIAL|Create calendar events.|
|L0340|4.5.2|CONFIG|Import Google Tasks.|
|L0341|4.5.2|CONFIG|Convert selected emails into tasks.|
|L0342|4.5.2|CONFIG|Attach authorized Drive file links.|
|L0343|4.5.2|PARTIAL|Synchronize deadlines.|
|L0344|4.5.2|PARTIAL|Manage multiple calendars.|
|L0345|4.5.2|CONFIG|Prevent duplicate records.|
|L0346|4.5.2|PARTIAL|Optional two-way synchronization.|
|L0348|4.5.2|CONFIG|Google login and Google Workspace authorization must remain separate consent processes.|
|L0357|4.5.3|PARTIAL|WhatsApp sharing drafts.|
|L0358|4.5.3|PARTIAL|Microsoft Excel-compatible exports.|
|L0359|4.5.3|PARTIAL|CSV import and export.|
|L0360|4.5.3|PARTIAL|PDF export.|
|L0361|4.5.3|PARTIAL|Print-friendly views.|
|L0362|4.5.3|PARTIAL|ICS calendar import and export.|
|L0363|4.5.3|PARTIAL|Apple Calendar-compatible ICS.|
|L0364|4.5.3|PARTIAL|JSON workspace backup and restore.|
|L0366|4.5.3|PARTIAL|Do not add GitHub, Jira, Discord, Telegram, Tableau, Trello or n8n as end-user integrations unless I explicitly approve them later.|
|L0374|4.5.4|PARTIAL|Build a reusable synchronization architecture.|
|L0378|4.5.4|PARTIAL|External record mapping.|
|L0379|4.5.4|PARTIAL|Provider-specific identifiers.|
|L0380|4.5.4|PARTIAL|Incremental synchronization.|
|L0381|4.5.4|PARTIAL|Duplicate prevention.|
|L0382|4.5.4|PARTIAL|Conflict resolution.|
|L0383|4.5.4|PARTIAL|Retry handling.|
|L0384|4.5.4|PARTIAL|Rate-limit handling.|
|L0385|4.5.4|PARTIAL|Secure token management.|
|L0386|4.5.4|PARTIAL|Synchronization history.|
|L0387|4.5.4|PARTIAL|Connection health.|
|L0388|4.5.4|PARTIAL|Background synchronization where supported.|
|L0389|4.5.4|PARTIAL|Manual synchronization fallback.|
|L0390|4.5.4|PARTIAL|User-controlled sync frequency.|
|L0391|4.5.4|PARTIAL|Safe disconnection.|
|L0392|4.5.4|PARTIAL|Data deletion preferences upon disconnection.|
|L0394|4.5.4|PARTIAL|Use least-privilege OAuth scopes.|
|L0396|4.5.4|PARTIAL|Keep confidential tokens and secrets server-side.|
|L0402|4.6|PARTIAL|Build an optional AI-powered productivity assistant called Veylo Intelligence.|
|L0405|4.6|PARTIAL|AI must never be required to use the application.|
|L0411|4.6.1|PARTIAL|Support natural language requests such as:|
|L0413|4.6.1|PARTIAL|Add a task tomorrow at 10 AM.|
|L0414|4.6.1|PARTIAL|Schedule my assignment before Friday.|
|L0415|4.6.1|PARTIAL|Show unfinished tasks.|
|L0416|4.6.1|PARTIAL|Plan my week.|
|L0417|4.6.1|PARTIAL|Find free time between meetings.|
|L0418|4.6.1|PARTIAL|Break this project into smaller tasks.|
|L0419|4.6.1|PARTIAL|Summarize today's workload.|
|L0420|4.6.1|PARTIAL|Reschedule my pending work.|
|L0421|4.6.1|PARTIAL|Prepare my evening review.|
|L0422|4.6.1|PARTIAL|Find overdue critical tickets.|
|L0426|4.6.1|PARTIAL|Natural language task creation.|
|L0427|4.6.1|PARTIAL|Task breakdown.|
|L0428|4.6.1|PARTIAL|Suggested priorities.|
|L0429|4.6.1|PARTIAL|Suggested categories.|
|L0430|4.6.1|PARTIAL|Deadline extraction.|
|L0431|4.6.1|PARTIAL|Smart scheduling.|
|L0432|4.6.1|PARTIAL|Meeting summaries from authorized content.|
|L0433|4.6.1|PARTIAL|Daily planning.|
|L0434|4.6.1|PARTIAL|Weekly planning.|
|L0435|4.6.1|PARTIAL|Monthly planning.|
|L0436|4.6.1|PARTIAL|Productivity insights.|
|L0437|4.6.1|PARTIAL|Workload balancing.|
|L0438|4.6.1|PARTIAL|Deadline risk detection.|
|L0439|4.6.1|PARTIAL|Smart carry-forward.|
|L0440|4.6.1|PARTIAL|Focus session recommendations.|
|L0442|4.6.1|PARTIAL|Use deterministic local logic for simple functionality where possible, reducing unnecessary AI API calls.|
|L0451|4.6.2|PARTIAL|Working hours.|
|L0452|4.6.2|PARTIAL|Working days.|
|L0453|4.6.2|PARTIAL|Existing meetings.|
|L0454|4.6.2|PARTIAL|Task priorities.|
|L0455|4.6.2|PARTIAL|Deadlines.|
|L0456|4.6.2|PARTIAL|Estimated duration.|
|L0457|4.6.2|PARTIAL|Breaks.|
|L0458|4.6.2|PARTIAL|Personal preferences.|
|L0459|4.6.2|PARTIAL|Time zones.|
|L0460|4.6.2|PARTIAL|Dependencies.|
|L0461|4.6.2|PARTIAL|Available time.|
|L0463|4.6.2|PARTIAL|Provide a preview of proposed schedule changes.|
|L0467|4.6.2|PARTIAL|Accept suggestions.|
|L0468|4.6.2|PARTIAL|Reject suggestions.|
|L0469|4.6.2|PARTIAL|Edit suggestions.|
|L0470|4.6.2|PARTIAL|Undo changes.|
|L0471|4.6.2|PARTIAL|Lock selected tasks against rescheduling.|
|L0473|4.6.2|PARTIAL|Never silently rearrange important user commitments.|
|L0481|4.6.3|PARTIAL|Provider-independent AI architecture.|
|L0482|4.6.3|CONFIG|Secure server-side API requests.|
|L0483|4.6.3|PARTIAL|Explicit user opt-in.|
|L0484|4.6.3|PARTIAL|Per-user usage limits.|
|L0485|4.6.3|PARTIAL|Daily and monthly usage controls.|
|L0486|4.6.3|PARTIAL|Administrative AI feature flags.|
|L0487|4.6.3|PARTIAL|Usage monitoring.|
|L0488|4.6.3|PARTIAL|Request validation.|
|L0489|4.6.3|PARTIAL|Protection against untrusted instructions embedded in imported emails and documents.|
|L0491|4.6.3|PARTIAL|User confirmation for consequential actions.|
|L0492|4.6.3|PARTIAL|Clear AI availability status.|
|L0494|4.6.3|PARTIAL|Never submit private user information to an AI provider without appropriate authorization.|
|L0497|4.6.3|PARTIAL|Never expose AI API keys in frontend code.|
|L0499|4.6.3|PARTIAL|If no AI provider is configured, preserve all non-AI features and clearly indicate availability.|
|L0502|4.6.3|PARTIAL|Do not purchase API credits without permission.|
|L0508|4.7|PARTIAL|Expand the existing profession-based customization.|
|L0512|4.7|PARTIAL|Select multiple professions.|
|L0513|4.7|PARTIAL|Change their primary profession.|
|L0514|4.7|PARTIAL|Add a custom profession.|
|L0515|4.7|PARTIAL|Enable individual modules.|
|L0516|4.7|PARTIAL|Disable individual modules.|
|L0517|4.7|PARTIAL|Rename workspace sections.|
|L0518|4.7|PARTIAL|Rearrange sidebar sections.|
|L0519|4.7|PARTIAL|Create personal workspaces.|
|L0520|4.7|PARTIAL|Switch between workspaces.|
|L0521|4.7|PARTIAL|Save workspace configurations.|
|L0522|4.7|PARTIAL|Restore default configurations.|
|L0523|4.7|PARTIAL|Customize suggested categories.|
|L0525|4.7|PARTIAL|Changing a profession must never delete existing data.|
|L0533|4.7.1|PARTIAL|Dedicated Tickets section.|
|L0534|4.7.1|PARTIAL|Incident management.|
|L0535|4.7.1|PARTIAL|Service requests.|
|L0536|4.7.1|PARTIAL|Access requests.|
|L0537|4.7.1|PARTIAL|Bugs.|
|L0538|4.7.1|PARTIAL|Change requests.|
|L0539|4.7.1|PARTIAL|Sprint planning.|
|L0540|4.7.1|PARTIAL|Backlog.|
|L0541|4.7.1|PARTIAL|Release tracking.|
|L0542|4.7.1|PARTIAL|Daily stand-up notes.|
|L0543|4.7.1|PARTIAL|Meeting notes.|
|L0544|4.7.1|PARTIAL|Timesheets.|
|L0545|4.7.1|PARTIAL|Knowledge base.|
|L0549|4.7.1|PARTIAL|Editable ticket ID and title.|
|L0550|4.7.1|PARTIAL|Automatic ticket numbering.|
|L0551|4.7.1|PARTIAL|Editable categories.|
|L0552|4.7.1|PARTIAL|Subcategories.|
|L0553|4.7.1|PARTIAL|Custom labels.|
|L0554|4.7.1|PARTIAL|Priority.|
|L0555|4.7.1|PARTIAL|Severity.|
|L0556|4.7.1|PARTIAL|Status.|
|L0557|4.7.1|PARTIAL|Assignee.|
|L0558|4.7.1|PARTIAL|Reporter.|
|L0559|4.7.1|PARTIAL|Description.|
|L0560|4.7.1|PARTIAL|Attachments with secure storage.|
|L0561|4.7.1|PARTIAL|Comments.|
|L0562|4.7.1|PARTIAL|Internal notes.|
|L0563|4.7.1|PARTIAL|Dependencies.|
|L0564|4.7.1|PARTIAL|Linked tasks.|
|L0565|4.7.1|PARTIAL|Ticket history.|
|L0566|4.7.1|AWAITING|Ticket aging.|
|L0567|4.7.1|AWAITING|SLA countdown.|
|L0568|4.7.1|AWAITING|Escalation indicators.|
|L0569|4.7.1|PARTIAL|Resolution notes.|
|L0570|4.7.1|AWAITING|Reopen ticket.|
|L0571|4.7.1|PARTIAL|Archive and restore.|
|L0572|4.7.1|PARTIAL|Saved filters.|
|L0573|4.7.1|PARTIAL|List view.|
|L0574|4.7.1|PARTIAL|Kanban view.|
|L0575|4.7.1|PARTIAL|Calendar view.|
|L0577|4.7.1|AWAITING|Allow configurable SLA rules.|
|L0579|4.7.1|PARTIAL|Do not fabricate external ticket synchronization.|
|L0587|4.7.2|PARTIAL|Subject management.|
|L0588|4.7.2|PARTIAL|Semester planner.|
|L0589|4.7.2|PARTIAL|Class timetable.|
|L0590|4.7.2|PARTIAL|Attendance tracker.|
|L0591|4.7.2|PARTIAL|Assignment tracker.|
|L0592|4.7.2|PARTIAL|Examination countdown.|
|L0593|4.7.2|PARTIAL|Lab records.|
|L0594|4.7.2|PARTIAL|Coding practice tracker.|
|L0595|4.7.2|PARTIAL|DSA progress.|
|L0596|4.7.2|PARTIAL|Project milestones.|
|L0597|4.7.2|PARTIAL|Internship applications.|
|L0598|4.7.2|PARTIAL|Placement preparation.|
|L0599|4.7.2|PARTIAL|Certification tracker.|
|L0600|4.7.2|PARTIAL|Study sessions.|
|L0601|4.7.2|PARTIAL|Revision planner.|
|L0602|4.7.2|PARTIAL|GPA and CGPA calculator with configurable rules.|
|L0603|4.7.2|PARTIAL|Research paper tracker.|
|L0611|4.7.3|PARTIAL|Subjects.|
|L0612|4.7.3|PARTIAL|Timetable.|
|L0613|4.7.3|PARTIAL|Attendance.|
|L0614|4.7.3|PARTIAL|Assignments.|
|L0615|4.7.3|PARTIAL|Practical examinations.|
|L0616|4.7.3|PARTIAL|Internal assessments.|
|L0617|4.7.3|PARTIAL|Semester examinations.|
|L0618|4.7.3|PARTIAL|Notes.|
|L0619|4.7.3|PARTIAL|Revision timetable.|
|L0620|4.7.3|PARTIAL|Study goals.|
|L0621|4.7.3|PARTIAL|Academic calendar.|
|L0622|4.7.3|PARTIAL|Grade tracker.|
|L0623|4.7.3|PARTIAL|Research projects.|
|L0631|4.7.4|PARTIAL|Client management.|
|L0632|4.7.4|PARTIAL|Project tracking.|
|L0633|4.7.4|PARTIAL|Proposals.|
|L0634|4.7.4|PARTIAL|Deliverables.|
|L0635|4.7.4|PARTIAL|Revision requests.|
|L0636|4.7.4|PARTIAL|Invoice generation.|
|L0637|4.7.4|PARTIAL|Payment tracking.|
|L0638|4.7.4|PARTIAL|Billable hours.|
|L0639|4.7.4|PARTIAL|Project budgets.|
|L0640|4.7.4|PARTIAL|Contract reminders.|
|L0641|4.7.4|PARTIAL|Client deadlines.|
|L0642|4.7.4|PARTIAL|Portfolio management.|
|L0650|4.7.5|PARTIAL|Meeting management.|
|L0651|4.7.5|PARTIAL|Reports.|
|L0652|4.7.5|PARTIAL|Follow-ups.|
|L0653|4.7.5|PARTIAL|Work approvals.|
|L0654|4.7.5|PARTIAL|Project deadlines.|
|L0655|4.7.5|PARTIAL|Personal objectives.|
|L0656|4.7.5|PARTIAL|Timesheets.|
|L0657|4.7.5|PARTIAL|Performance goals.|
|L0658|4.7.5|PARTIAL|Document tracking.|
|L0666|4.7.6|PARTIAL|Projects.|
|L0667|4.7.6|PARTIAL|Objectives and key results.|
|L0668|4.7.6|PARTIAL|Business goals.|
|L0669|4.7.6|PARTIAL|Client tracking.|
|L0670|4.7.6|PARTIAL|Expense tracking.|
|L0671|4.7.6|PARTIAL|Revenue records.|
|L0672|4.7.6|PARTIAL|Invoice tracking.|
|L0673|4.7.6|PARTIAL|Team planning.|
|L0674|4.7.6|PARTIAL|Business calendar.|
|L0676|4.7.6|PARTIAL|Keep financial data private.|
|L0678|4.7.6|PARTIAL|Only display genuine user-entered data.|
|L0679|4.7.6|PARTIAL|Do not present financial recommendations as professional financial advice.|
|L0688|4.7.7|PARTIAL|Habit tracking.|
|L0689|4.7.7|PARTIAL|Personal goals.|
|L0690|4.7.7|PARTIAL|Daily routines.|
|L0691|4.7.7|PARTIAL|Shopping lists.|
|L0692|4.7.7|PARTIAL|Reading tracker.|
|L0693|4.7.7|PARTIAL|Travel planner.|
|L0694|4.7.7|PARTIAL|Important dates.|
|L0695|4.7.7|PARTIAL|Personal reminders.|
|L0696|4.7.7|PARTIAL|Journal.|
|L0697|4.7.7|PARTIAL|Gratitude notes.|
|L0698|4.7.7|PARTIAL|Personal projects.|
|L0699|4.7.7|PARTIAL|Digital notes.|
|L0701|4.7.7|PARTIAL|All profession-specific modules should be optional.|
|L0703|4.7.7|PARTIAL|Do not overcrowd the default interface.|
|L0709|4.8|PARTIAL|Strengthen existing V4.4 security.|
|L0717|4.8.1|PARTIAL|Exactly one Super Admin.|
|L0718|4.8.1|PARTIAL|Up to three additional restricted Admins.|
|L0719|4.8.1|PARTIAL|Regular users.|
|L0721|4.8.1|PARTIAL|Preserve the existing verified Super Admin account.|
|L0725|4.8.1|PARTIAL|Only the Super Admin can — Grant admin access.|
|L0726|4.8.1|PARTIAL|Only the Super Admin can — Revoke admin access.|
|L0727|4.8.1|PARTIAL|Only the Super Admin can — Change admin permissions.|
|L0728|4.8.1|PARTIAL|Only the Super Admin can — Manage maintenance mode.|
|L0729|4.8.1|PARTIAL|Only the Super Admin can — Manage global security settings.|
|L0730|4.8.1|PARTIAL|Only the Super Admin can — Configure platform-wide AI limits.|
|L0731|4.8.1|PARTIAL|Only the Super Admin can — Manage critical integrations.|
|L0732|4.8.1|PARTIAL|Only the Super Admin can — Access sensitive administrative configuration.|
|L0734|4.8.1|PARTIAL|Additional Admins may receive configurable access to:|
|L0736|4.8.1|PARTIAL|Additional Admins may receive configurable access to — User management.|
|L0737|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Support requests.|
|L0738|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Platform analytics.|
|L0739|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Announcements.|
|L0740|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Feature management.|
|L0741|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Ticket management.|
|L0742|4.8.1|PARTIAL|Additional Admins may receive configurable access to — Restricted audit history.|
|L0746|4.8.1|PARTIAL|Never allow Admins to — Promote themselves.|
|L0747|4.8.1|PARTIAL|Never allow Admins to — Remove or suspend the Super Admin.|
|L0748|4.8.1|PARTIAL|Never allow Admins to — Grant additional administrator access.|
|L0749|4.8.1|PARTIAL|Never allow Admins to — Read user passwords.|
|L0750|4.8.1|PARTIAL|Never allow Admins to — Read authentication tokens.|
|L0751|4.8.1|PARTIAL|Never allow Admins to — Browse private user workspaces without explicit, legitimate authorization.|
|L0754|4.8.1|PARTIAL|Build an Admin Management section.|
|L0756|4.8.1|PARTIAL|Allow the Super Admin to enter an existing verified email address, review the account and grant access after mandatory MFA confirmation.|
|L0760|4.8.1|PARTIAL|Use immutable account UUIDs for authorization.|
|L0762|4.8.1|PARTIAL|Do not automatically grant privileges to any new email address without my explicit confirmation.|
|L0771|4.8.2|PARTIAL|Optional authenticator-based 2FA.|
|L0772|4.8.2|PARTIAL|Google Authenticator compatibility.|
|L0773|4.8.2|CONFIG|Passkeys where securely supported.|
|L0774|4.8.2|CONFIG|Biometric authentication through supported platform authenticators.|
|L0776|4.8.2|PARTIAL|Active devices.|
|L0777|4.8.2|PARTIAL|Active sessions.|
|L0778|4.8.2|PARTIAL|Sign out of selected sessions.|
|L0779|4.8.2|PARTIAL|Sign out of all devices.|
|L0780|4.8.2|AWAITING|Recent login activity.|
|L0781|4.8.2|PARTIAL|Suspicious login notifications.|
|L0782|4.8.2|PARTIAL|Password change.|
|L0783|4.8.2|PARTIAL|Email change.|
|L0784|4.8.2|PARTIAL|Connected applications.|
|L0785|4.8.2|PARTIAL|Revoke application access.|
|L0786|4.8.2|PARTIAL|Secure account recovery.|
|L0787|4.8.2|BLOCKED|Recovery codes where securely implemented.|
|L0788|4.8.2|PARTIAL|Secure account deletion.|
|L0789|4.8.2|PARTIAL|Personal data export.|
|L0791|4.8.2|PARTIAL|Mandatory MFA for all administrative roles.|
|L0793|4.8.2|PARTIAL|Never store raw biometric information.|
|L0801|4.8.3|PARTIAL|Role-based access control.|
|L0802|4.8.3|PARTIAL|Row-level security.|
|L0803|4.8.3|PARTIAL|Column-level security.|
|L0804|4.8.3|PARTIAL|User-level data ownership.|
|L0805|4.8.3|PARTIAL|Workspace membership permissions.|
|L0806|4.8.3|PARTIAL|Field-level access where required.|
|L0807|4.8.3|PARTIAL|Private storage policies.|
|L0808|4.8.3|PARTIAL|Secure file uploads.|
|L0809|4.8.3|PARTIAL|Database constraints.|
|L0810|4.8.3|PARTIAL|Foreign keys.|
|L0811|4.8.3|PARTIAL|Audit logs.|
|L0812|4.8.3|PARTIAL|Input validation.|
|L0813|4.8.3|PARTIAL|Concurrent update protection.|
|L0815|4.8.3|PARTIAL|The current application stores much of its data inside a JSON workspace document.|
|L0818|4.8.3|PARTIAL|Evaluate a gradual migration toward normalized PostgreSQL tables for sensitive and independently managed resources.|
|L0824|4.8.3|PARTIAL|Consider separate tables for — Profiles.|
|L0825|4.8.3|PARTIAL|Consider separate tables for — Workspaces.|
|L0826|4.8.3|PARTIAL|Consider separate tables for — Memberships.|
|L0827|4.8.3|PARTIAL|Consider separate tables for — Tasks.|
|L0828|4.8.3|PARTIAL|Consider separate tables for — Tickets.|
|L0829|4.8.3|PARTIAL|Consider separate tables for — Categories.|
|L0830|4.8.3|PARTIAL|Consider separate tables for — Notes.|
|L0831|4.8.3|PARTIAL|Consider separate tables for — Calendar events.|
|L0832|4.8.3|PARTIAL|Consider separate tables for — Focus sessions.|
|L0833|4.8.3|PARTIAL|Consider separate tables for — User preferences.|
|L0834|4.8.3|PARTIAL|Consider separate tables for — Integration connections.|
|L0835|4.8.3|PARTIAL|Consider separate tables for — Notifications.|
|L0836|4.8.3|PARTIAL|Consider separate tables for — Attachments.|
|L0837|4.8.3|PARTIAL|Consider separate tables for — Administrative permissions.|
|L0838|4.8.3|PARTIAL|Consider separate tables for — Audit logs.|
|L0840|4.8.3|PARTIAL|Do not migrate blindly.|
|L0842|4.8.3|PARTIAL|Preserve compatibility with existing records.|
|L0844|4.8.3|PARTIAL|Use transactional, reversible migrations.|
|L0845|4.8.3|PARTIAL|Test record counts, ownership and data integrity.|
|L0846|4.8.3|PARTIAL|Keep a recovery path before changing live storage.|
|L0854|4.8.4|PARTIAL|XSS prevention.|
|L0855|4.8.4|PARTIAL|SQL injection prevention.|
|L0856|4.8.4|PARTIAL|CSRF protection where applicable.|
|L0857|4.8.4|PARTIAL|Content Security Policy.|
|L0858|4.8.4|PARTIAL|Secure response headers.|
|L0859|4.8.4|PARTIAL|Authentication rate limits.|
|L0860|4.8.4|PARTIAL|Abuse prevention.|
|L0861|4.8.4|PARTIAL|Session expiration.|
|L0862|4.8.4|PARTIAL|OAuth state and PKCE.|
|L0863|4.8.4|PARTIAL|Secure redirect handling.|
|L0864|4.8.4|PARTIAL|Private environment variables.|
|L0865|4.8.4|PARTIAL|Secure API endpoints.|
|L0866|4.8.4|PARTIAL|Dependency auditing.|
|L0867|4.8.4|PARTIAL|Safe error messages.|
|L0868|4.8.4|PARTIAL|File type and size validation.|
|L0869|4.8.4|PARTIAL|Protection against unauthorized role changes.|
|L0870|4.8.4|CONFIG|Leaked-password protection where available.|
|L0871|4.8.4|PARTIAL|Privacy policy.|
|L0872|4.8.4|PARTIAL|Terms and conditions.|
|L0873|4.8.4|PARTIAL|Consent tracking.|
|L0875|4.8.4|PARTIAL|Retain the mandatory Terms and Conditions checkbox before sign-in and sign-up.|
|L0882|4.8.5|PARTIAL|Implement or document supported functionality for:|
|L0884|4.8.5|CONFIG|Automated database backups.|
|L0885|4.8.5|PARTIAL|Workspace backup exports.|
|L0886|4.8.5|PARTIAL|Secure restoration.|
|L0887|4.8.5|PARTIAL|Recovery testing.|
|L0888|4.8.5|PARTIAL|Migration rollback.|
|L0889|4.8.5|PARTIAL|Soft deletion.|
|L0890|4.8.5|PARTIAL|Trash and restore.|
|L0891|4.8.5|PARTIAL|Configurable retention periods.|
|L0892|4.8.5|PARTIAL|Administrative recovery procedures.|
|L0894|4.8.5|PARTIAL|Do not enable paid database backup plans without my permission.|
|L0897|4.8.5|PARTIAL|Never store private backups in a public GitHub repository.|
|L0904|4.9|PARTIAL|Refine the entire application while preserving its existing identity.|
|L0913|4.9.1|PARTIAL|Personalized greetings.|
|L0914|4.9.1|PARTIAL|Birthday greetings.|
|L0915|4.9.1|PARTIAL|Today's priorities.|
|L0916|4.9.1|PARTIAL|Upcoming meetings.|
|L0917|4.9.1|PARTIAL|Upcoming deadlines.|
|L0918|4.9.1|PARTIAL|Weekly progress.|
|L0919|4.9.1|PARTIAL|Monthly progress.|
|L0920|4.9.1|PARTIAL|Daily workload.|
|L0921|4.9.1|PARTIAL|Focus time.|
|L0922|4.9.1|PARTIAL|Quick notes.|
|L0923|4.9.1|PARTIAL|Daily briefing.|
|L0924|4.9.1|PARTIAL|Evening review.|
|L0925|4.9.1|PARTIAL|Activity heatmap.|
|L0926|4.9.1|PARTIAL|Habit progress.|
|L0927|4.9.1|PARTIAL|Recently opened workspaces.|
|L0928|4.9.1|PARTIAL|Integration status.|
|L0929|4.9.1|PARTIAL|Unfinished tasks.|
|L0930|4.9.1|PARTIAL|Quick capture.|
|L0934|4.9.1|PARTIAL|Draggable widgets.|
|L0935|4.9.1|PARTIAL|Resizable widgets.|
|L0936|4.9.1|PARTIAL|Hide and show widgets.|
|L0937|4.9.1|PARTIAL|Custom widget order.|
|L0938|4.9.1|PARTIAL|Multiple saved dashboard layouts.|
|L0939|4.9.1|PARTIAL|Reset default layout.|
|L0940|4.9.1|AWAITING|Privacy mode.|
|L0941|4.9.1|PARTIAL|Compact and comfortable density.|
|L0943|4.9.1|PARTIAL|Keep the default homepage clean and minimal.|
|L0951|4.9.2|PARTIAL|Daily planning.|
|L0952|4.9.2|PARTIAL|Weekly planning.|
|L0953|4.9.2|PARTIAL|Monthly planning.|
|L0954|4.9.2|PARTIAL|Custom date ranges.|
|L0955|4.9.2|PARTIAL|Flexible spreadsheet.|
|L0956|4.9.2|PARTIAL|Task cards.|
|L0957|4.9.2|PARTIAL|Kanban board.|
|L0958|4.9.2|PARTIAL|Calendar.|
|L0959|4.9.2|PARTIAL|Agenda.|
|L0960|4.9.2|PARTIAL|Priority matrix.|
|L0961|4.9.2|PARTIAL|Timeline.|
|L0962|4.9.2|PARTIAL|Subtasks.|
|L0963|4.9.2|PARTIAL|Dependencies.|
|L0964|4.9.2|PARTIAL|Recurring tasks.|
|L0965|4.9.2|PARTIAL|Templates.|
|L0966|4.9.2|PARTIAL|Custom fields.|
|L0967|4.9.2|PARTIAL|Saved filters.|
|L0968|4.9.2|PARTIAL|Bulk editing.|
|L0969|4.9.2|PARTIAL|Archive and restore.|
|L0970|4.9.2|PARTIAL|Undo and redo.|
|L0971|4.9.2|PARTIAL|Search.|
|L0972|4.9.2|PARTIAL|Tags and labels.|
|L0973|4.9.2|PARTIAL|Custom categories.|
|L0974|4.9.2|PARTIAL|Row resizing.|
|L0975|4.9.2|PARTIAL|Column resizing.|
|L0976|4.9.2|PARTIAL|Column rearrangement.|
|L0977|4.9.2|PARTIAL|Hide and show columns.|
|L0978|4.9.2|PARTIAL|Freeze columns.|
|L0979|4.9.2|PARTIAL|Sorting.|
|L0980|4.9.2|PARTIAL|Keyboard navigation.|
|L0981|4.9.2|PARTIAL|Copy and paste.|
|L0982|4.9.2|PARTIAL|Duplicate tasks.|
|L0984|4.9.2|AWAITING|MANDATORY EXACT PRIORITY SWAPPING:|
|L0988|4.9.2|AWAITING|Initial order A B C D E|
|L0994|4.9.2|AWAITING|Swap 5 and 2.|
|L0995|4.9.2|AWAITING|Then swap 4 and 1.|
|L0999|4.9.2|AWAITING|Final result D E C A B|
|L1005|4.9.2|AWAITING|Unrelated positions must not shift.|
|L1007|4.9.2|AWAITING|Support mouse drag-and-drop, touch long-press, position selection and keyboard controls.|
|L1010|4.9.2|AWAITING|Changes must persist after reload.|
|L1012|4.9.2|AWAITING|Swapping tasks on one date must never change the ordering of tasks on another date.|
|L1019|4.9.3|AWAITING|Create a global command launcher.|
|L1023|4.9.3|AWAITING|Ctrl + K|
|L1024|4.9.3|PARTIAL|Command + K on macOS.|
|L1027|4.9.3|AWAITING|Dedicated search and command action.|
|L1031|4.9.3|AWAITING|Search tasks.|
|L1032|4.9.3|PARTIAL|Search tickets.|
|L1033|4.9.3|PARTIAL|Search categories.|
|L1034|4.9.3|PARTIAL|Search notes.|
|L1035|4.9.3|PARTIAL|Create tasks.|
|L1036|4.9.3|PARTIAL|Create tickets.|
|L1037|4.9.3|PARTIAL|Navigate between workspaces.|
|L1038|4.9.3|PARTIAL|Open calendar.|
|L1039|4.9.3|PARTIAL|Start focus timer.|
|L1040|4.9.3|PARTIAL|Change themes.|
|L1041|4.9.3|PARTIAL|Open integrations.|
|L1042|4.9.3|PARTIAL|Perform quick actions.|
|L1043|4.9.3|PARTIAL|Natural language input where available.|
|L1045|4.9.3|PARTIAL|Always respect the current user's permissions.|
|L1053|4.9.4|PARTIAL|Pomodoro timer.|
|L1054|4.9.4|PARTIAL|Custom timer.|
|L1055|4.9.4|PARTIAL|Stopwatch.|
|L1056|4.9.4|PARTIAL|Short breaks.|
|L1057|4.9.4|PARTIAL|Long breaks.|
|L1058|4.9.4|PARTIAL|Full-screen focus.|
|L1059|4.9.4|PARTIAL|Minimal distraction-free interface.|
|L1060|4.9.4|PARTIAL|Task-linked focus sessions.|
|L1061|4.9.4|PARTIAL|Session history.|
|L1062|4.9.4|PARTIAL|Focus statistics.|
|L1063|4.9.4|PARTIAL|Daily focus goals.|
|L1064|4.9.4|PARTIAL|Optional ambient sounds.|
|L1065|4.9.4|PARTIAL|Timer recovery after refresh.|
|L1066|4.9.4|PARTIAL|Accurate background time calculation.|
|L1067|4.9.4|PARTIAL|Optional notification permissions.|
|L1069|4.9.4|PARTIAL|Do not claim background browser behavior that cannot be guaranteed.|
|L1078|4.9.5|PARTIAL|Day view.|
|L1079|4.9.5|PARTIAL|Week view.|
|L1080|4.9.5|PARTIAL|Month view.|
|L1081|4.9.5|PARTIAL|Year overview.|
|L1082|4.9.5|PARTIAL|Agenda.|
|L1083|4.9.5|PARTIAL|Time blocking.|
|L1084|4.9.5|PARTIAL|Drag-and-drop scheduling.|
|L1085|4.9.5|PARTIAL|Event resizing.|
|L1086|4.9.5|PARTIAL|Multiple calendar overlays.|
|L1087|4.9.5|PARTIAL|Recurring events.|
|L1088|4.9.5|PARTIAL|Working hours.|
|L1089|4.9.5|PARTIAL|Time zones.|
|L1090|4.9.5|PARTIAL|Conflict detection.|
|L1091|4.9.5|PARTIAL|Meeting links.|
|L1092|4.9.5|PARTIAL|Color-coded categories.|
|L1093|4.9.5|PARTIAL|Task deadlines.|
|L1094|4.9.5|PARTIAL|Calendar import and export.|
|L1102|4.9.6|PARTIAL|Daily completion rate.|
|L1103|4.9.6|PARTIAL|Weekly completion rate.|
|L1104|4.9.6|PARTIAL|Monthly completion rate.|
|L1105|4.9.6|PARTIAL|Productivity trends.|
|L1106|4.9.6|PARTIAL|Time spent per category.|
|L1107|4.9.6|PARTIAL|Focus session history.|
|L1108|4.9.6|PARTIAL|Activity heatmap.|
|L1109|4.9.6|PARTIAL|Task completion streaks.|
|L1110|4.9.6|PARTIAL|Estimated versus actual duration.|
|L1111|4.9.6|PARTIAL|Overdue task trends.|
|L1112|4.9.6|PARTIAL|Ticket resolution statistics.|
|L1113|4.9.6|PARTIAL|SLA performance.|
|L1114|4.9.6|PARTIAL|Personal goal progress.|
|L1116|4.9.6|PARTIAL|Use meaningful charts and accessible labels.|
|L1118|4.9.6|PARTIAL|Every statistic must be calculated from real data.|
|L1120|4.9.6|PARTIAL|Show informative empty states for new users.|
|L1128|4.9.7|PARTIAL|In-app notifications.|
|L1129|4.9.7|PARTIAL|Task reminders.|
|L1130|4.9.7|PARTIAL|Deadline reminders.|
|L1131|4.9.7|PARTIAL|Meeting reminders.|
|L1132|4.9.7|PARTIAL|Ticket reminders.|
|L1133|4.9.7|PARTIAL|Administrative announcements.|
|L1134|4.9.7|PARTIAL|Notification history.|
|L1135|4.9.7|AWAITING|Mark as read.|
|L1136|4.9.7|AWAITING|Mark all as read.|
|L1137|4.9.7|AWAITING|Snooze.|
|L1138|4.9.7|PARTIAL|Quiet hours.|
|L1139|4.9.7|PARTIAL|Notification preferences.|
|L1140|4.9.7|CONFIG|Browser push notifications where supported and properly configured.|
|L1143|4.9.7|PARTIAL|Never send unnecessary notifications.|
|L1149|4.9.8|PARTIAL|Preserve the original Veylo theme as default.|
|L1153|4.9.8|PARTIAL|Warm Cream.|
|L1154|4.9.8|PARTIAL|Deep Charcoal.|
|L1155|4.9.8|PARTIAL|Seafoam.|
|L1156|4.9.8|PARTIAL|AMOLED Black.|
|L1157|4.9.8|PARTIAL|High Contrast.|
|L1158|4.9.8|PARTIAL|Custom accent colors with contrast validation.|
|L1159|4.9.8|PARTIAL|Font size controls.|
|L1160|4.9.8|PARTIAL|Interface density controls.|
|L1161|4.9.8|PARTIAL|Reduced motion.|
|L1162|4.9.8|PARTIAL|Sidebar width adjustment.|
|L1164|4.9.8|PARTIAL|Users must be able to restore the original theme.|
|L1170|5|PARTIAL|Build genuinely responsive interfaces.|
|L1174|5|PARTIAL|Adjustable sidebar.|
|L1175|5|PARTIAL|Advanced spreadsheet controls.|
|L1176|5|PARTIAL|Multi-column homepage.|
|L1177|5|PARTIAL|Keyboard shortcuts.|
|L1178|5|PARTIAL|Resizable panels.|
|L1179|5|PARTIAL|Wide monitor optimization.|
|L1183|5|PARTIAL|Task cards by default.|
|L1184|5|PARTIAL|Optional spreadsheet mode.|
|L1185|5|PARTIAL|Bottom navigation.|
|L1186|5|PARTIAL|Floating quick-add button.|
|L1187|5|PARTIAL|Swipe actions.|
|L1188|5|PARTIAL|Long-press rearrangement.|
|L1189|5|PARTIAL|Expandable cards.|
|L1190|5|PARTIAL|Bottom sheets.|
|L1191|5|PARTIAL|Large touch targets.|
|L1192|5|PARTIAL|One-handed navigation.|
|L1193|5|PARTIAL|Safe-area support.|
|L1194|5|PARTIAL|Virtual keyboard handling.|
|L1195|5|PARTIAL|Minimal horizontal overflow.|
|L1196|5|PARTIAL|Portrait and landscape support.|
|L1200|5|PARTIAL|Preserve mobile navigation — Home|
|L1201|5|PARTIAL|Preserve mobile navigation — Tasks|
|L1202|5|PARTIAL|Preserve mobile navigation — Quick Add|
|L1203|5|PARTIAL|Preserve mobile navigation — Calendar|
|L1204|5|PARTIAL|Preserve mobile navigation — Profile|
|L1206|5|PARTIAL|Test representative screen configurations covering:|
|L1208|5|BLOCKED|Samsung Galaxy S24, S25 and S26 families.|
|L1209|5|BLOCKED|Samsung Plus, Ultra and FE variants.|
|L1210|5|BLOCKED|Samsung Z Fold and Z Flip devices.|
|L1211|5|BLOCKED|OnePlus 13, 13R, 13s, 15 and 15R.|
|L1212|5|BLOCKED|iQOO flagship devices.|
|L1213|5|BLOCKED|iPhone standard, Plus, Pro and Pro Max.|
|L1214|5|BLOCKED|Small-screen iPhones.|
|L1215|5|BLOCKED|iPads.|
|L1216|5|BLOCKED|Android tablets.|
|L1217|5|BLOCKED|Foldable inner and outer displays.|
|L1218|5|BLOCKED|14-inch through 18-inch laptops.|
|L1219|5|BLOCKED|Full HD monitors.|
|L1220|5|BLOCKED|QHD monitors.|
|L1221|5|BLOCKED|4K monitors.|
|L1222|5|BLOCKED|Ultrawide monitors.|
|L1224|5|PARTIAL|Test these CSS viewport widths at minimum:|
|L1226.320|5|PARTIAL|Check 320 CSS px on Chromium, Firefox and WebKit.|
|L1226.360|5|PARTIAL|Check 360 CSS px on Chromium, Firefox and WebKit.|
|L1226.375|5|PARTIAL|Check 375 CSS px on Chromium, Firefox and WebKit.|
|L1226.390|5|PARTIAL|Check 390 CSS px on Chromium, Firefox and WebKit.|
|L1226.393|5|PARTIAL|Check 393 CSS px on Chromium, Firefox and WebKit.|
|L1226.412|5|PARTIAL|Check 412 CSS px on Chromium, Firefox and WebKit.|
|L1226.414|5|PARTIAL|Check 414 CSS px on Chromium, Firefox and WebKit.|
|L1226.430|5|PARTIAL|Check 430 CSS px on Chromium, Firefox and WebKit.|
|L1227.480|5|PARTIAL|Check 480 CSS px on Chromium, Firefox and WebKit.|
|L1227.540|5|PARTIAL|Check 540 CSS px on Chromium, Firefox and WebKit.|
|L1227.600|5|PARTIAL|Check 600 CSS px on Chromium, Firefox and WebKit.|
|L1227.768|5|PARTIAL|Check 768 CSS px on Chromium, Firefox and WebKit.|
|L1227.820|5|PARTIAL|Check 820 CSS px on Chromium, Firefox and WebKit.|
|L1227.912|5|PARTIAL|Check 912 CSS px on Chromium, Firefox and WebKit.|
|L1227.1024|5|PARTIAL|Check 1024 CSS px on Chromium, Firefox and WebKit.|
|L1228|5|PARTIAL|1280, 1366, 1440, 1536, 1600, 1728, 1920, 2560, 3440 and 3840 pixels.|
|L1228.1280|5|PARTIAL|Check 1280 CSS px on Chromium, Firefox and WebKit.|
|L1228.1366|5|PARTIAL|Check 1366 CSS px on Chromium, Firefox and WebKit.|
|L1228.1440|5|PARTIAL|Check 1440 CSS px on Chromium, Firefox and WebKit.|
|L1228.1536|5|PARTIAL|Check 1536 CSS px on Chromium, Firefox and WebKit.|
|L1228.1600|5|PARTIAL|Check 1600 CSS px on Chromium, Firefox and WebKit.|
|L1228.1728|5|PARTIAL|Check 1728 CSS px on Chromium, Firefox and WebKit.|
|L1229.1920|5|PARTIAL|Check 1920 CSS px on Chromium, Firefox and WebKit.|
|L1229.2560|5|PARTIAL|Check 2560 CSS px on Chromium, Firefox and WebKit.|
|L1229.3440|5|PARTIAL|Check 3440 CSS px on Chromium, Firefox and WebKit.|
|L1229.3840|5|PARTIAL|Check 3840 CSS px on Chromium, Firefox and WebKit.|
|L1231|5|PARTIAL|Include browser zoom and font scaling tests.|
|L1233|5|PARTIAL|Use Chromium, Firefox and WebKit where available.|
|L1235|5|PARTIAL|Clearly distinguish simulated viewport testing from real physical-device testing.|
|L1244|6|PARTIAL|Lighthouse performance above 90.|
|L1245|6|PARTIAL|Accessibility above 95.|
|L1246|6|PARTIAL|LCP below 2.5 seconds.|
|L1247|6|PARTIAL|CLS below 0.1.|
|L1248|6|PARTIAL|INP below 200 milliseconds where measurable.|
|L1252|6|PARTIAL|Route-level code splitting.|
|L1253|6|PARTIAL|Lazy loading.|
|L1254|6|PARTIAL|Virtualized large tables.|
|L1255|6|PARTIAL|Efficient database indexes.|
|L1256|6|PARTIAL|Pagination.|
|L1257|6|PARTIAL|Debounced search.|
|L1258|6|PARTIAL|Optimized image handling.|
|L1259|6|PARTIAL|Reduced unnecessary rendering.|
|L1260|6|PARTIAL|Efficient synchronization.|
|L1261|6|PARTIAL|Accessible semantic HTML.|
|L1262|6|PARTIAL|Keyboard navigation.|
|L1263|6|PARTIAL|Screen-reader support.|
|L1264|6|PARTIAL|Focus management.|
|L1265|6|PARTIAL|Reduced-motion preferences.|
|L1266|6|PARTIAL|WCAG 2.2 AA design targets.|
|L1268|6|PARTIAL|Treat these as measurable targets.|
|L1270|6|PARTIAL|Report actual results honestly.|
|L1276|7|PARTIAL|Preserve the existing onboarding flow.|
|L1280|7|PARTIAL|A clean workspace.|
|L1281|7|PARTIAL|Personalized onboarding.|
|L1282|7|PARTIAL|Optional profession selection.|
|L1283|7|PARTIAL|Optional feature selection.|
|L1284|7|PARTIAL|A concise skippable walkthrough.|
|L1285|7|PARTIAL|Exactly one editable example task.|
|L1289|7|PARTIAL|Task: Edit your first task|
|L1290|7|PARTIAL|Priority: Medium|
|L1291|7|PARTIAL|Status: To do|
|L1293|7|PARTIAL|Do not include example tasks in real analytics.|
|L1295|7|PARTIAL|Never restore a dismissed example automatically.|
|L1297|7|PARTIAL|Returning users must never lose existing data or be forced through onboarding again.|
|L1304|8|PARTIAL|For every version perform appropriate:|
|L1306|8|PARTIAL|TypeScript validation.|
|L1307|8|PARTIAL|Production builds.|
|L1308|8|PARTIAL|Unit testing.|
|L1309|8|PARTIAL|Integration testing.|
|L1310|8|PARTIAL|Regression testing.|
|L1311|8|PARTIAL|Browser testing.|
|L1312|8|PARTIAL|Responsive layout testing.|
|L1313|8|PARTIAL|Authentication testing.|
|L1314|8|PARTIAL|MFA testing.|
|L1315|8|PARTIAL|Session testing.|
|L1316|8|PARTIAL|Role authorization testing.|
|L1317|8|PARTIAL|Row-level security testing.|
|L1318|8|PARTIAL|Column-level security testing.|
|L1319|8|PARTIAL|Cross-account isolation testing.|
|L1320|8|PARTIAL|API permission testing.|
|L1321|8|PARTIAL|Integration disconnect testing.|
|L1322|8|PARTIAL|OAuth token expiration testing.|
|L1323|8|PARTIAL|Workspace switching testing.|
|L1324|8|PARTIAL|Task creation and editing testing.|
|L1325|8|PARTIAL|Exact priority swapping testing.|
|L1326|8|PARTIAL|Data persistence testing.|
|L1327|8|PARTIAL|Calendar testing.|
|L1328|8|PARTIAL|Focus timer testing.|
|L1329|8|PARTIAL|Notification testing.|
|L1330|8|PARTIAL|AI permission testing.|
|L1331|8|PARTIAL|Import and export testing.|
|L1332|8|PARTIAL|Offline behavior testing.|
|L1333|8|PARTIAL|Error handling testing.|
|L1334|8|PARTIAL|Accessibility testing.|
|L1335|8|PARTIAL|Performance testing.|
|L1336|8|PARTIAL|Dependency security auditing.|
|L1337|8|PARTIAL|Backup and restoration testing.|
|L1339|8|PARTIAL|Use isolated test accounts and synthetic data.|
|L1341|8|PARTIAL|Never run destructive security or recovery tests against genuine production user records.|
|L1344|8|PARTIAL|Fix issues you discover and rerun relevant tests.|
|L1350|9|PARTIAL|Create or reuse suitable development branches.|
|L1354|9|PARTIAL|release/v4.5-integrations|
|L1355|9|PARTIAL|release/v4.6-intelligence|
|L1356|9|PARTIAL|release/v4.7-workspaces|
|L1357|9|PARTIAL|release/v4.8-security|
|L1358|9|PARTIAL|release/v4.9-premium|
|L1360|9|PARTIAL|Each successive version must include the verified work from previous versions.|
|L1365|9|PARTIAL|Inspect the latest repository state.|
|L1366|9|PARTIAL|Create a recoverable checkpoint.|
|L1367|9|PARTIAL|Implement outstanding functionality.|
|L1368|9|PARTIAL|Review the code.|
|L1369|9|PARTIAL|Run automated tests.|
|L1370|9|PARTIAL|Fix discovered issues.|
|L1371|9|PARTIAL|Run the production build.|
|L1372|9|PARTIAL|Commit meaningful changes.|
|L1373|9|PARTIAL|Push to GitHub.|
|L1374|9|PARTIAL|Deploy a Vercel preview.|
|L1375|9|PARTIAL|Verify the preview deployment.|
|L1376|9|PARTIAL|Update README and CHANGELOG.|
|L1377|9|PARTIAL|Continue to the next version.|
|L1379|9|PARTIAL|Maintain a development progress document so that work can resume safely if the session is interrupted.|
|L1382|9|BLOCKED|Do not merge into main or deploy to production without my explicit release approval.|
|L1385|9|BLOCKED|Do not change the existing production Supabase database in ways that affect existing users without my explicit approval.|
|L1389|9|PARTIAL|Prefer isolated database testing.|
|L1395|10|PARTIAL|I authorize development, repository inspection, new development branches, necessary code changes, testing, safe dependency installation and preview deployments within the existing project.|
|L1400|10|PARTIAL|If Microsoft, Google, AI providers, push notification services or other external services require credentials:|
|L1403|10|PARTIAL|Identify the exact credentials required.|
|L1404|10|PARTIAL|Explain where I can obtain them.|
|L1405|10|PARTIAL|Provide the correct redirect URLs.|
|L1406|10|PARTIAL|Explain required permissions.|
|L1407|10|PARTIAL|Prepare the integration code.|
|L1408|10|PARTIAL|Prepare secure environment variable configuration.|
|L1409|10|PARTIAL|Continue all independent work.|
|L1410|10|PARTIAL|Keep unavailable features safely disabled.|
|L1412|10|PARTIAL|Never ask me to paste private secrets into chat.|
|L1414|10|PARTIAL|Do not treat missing optional credentials as a reason to stop development of unrelated features.|
|L1417|10|PARTIAL|Do not incur charges without my approval.|
|L1423|11|PARTIAL|You have permission to make sensible engineering, design and architectural decisions independently within this approved scope.|
|L1427|11|PARTIAL|Do not repeatedly ask me about minor decisions.|
|L1429|11|PARTIAL|Do not stop after every feature seeking approval.|
|L1431|11|PARTIAL|Continue development from V4.5 through V4.9 as far as the available environment allows.|
|L1436|11|PENDING|Ask me only when — Essential account access is missing.|
|L1437|11|PENDING|Ask me only when — A private credential must be configured.|
|L1438|11|PENDING|Ask me only when — A paid service is required.|
|L1439|11|PENDING|Ask me only when — A destructive operation is required.|
|L1440|11|PENDING|Ask me only when — Production data could be affected.|
|L1441|11|PENDING|Ask me only when — A manual OAuth or MFA action is required.|
|L1442|11|PENDING|Ask me only when — A significant product decision cannot safely be made independently.|
|L1444|11|BLOCKED|Ask me only when — Production deployment requires approval.|
|L1446|11|PARTIAL|If any feature is blocked, document it and continue with all other independent features.|
|L1449|11|PARTIAL|If interrupted by an environment or session limit, leave the repository in a clean, recoverable state with an accurate progress document.|
|L1453|11|PARTIAL|Never claim to be working in the background unless an actual supported background process is running.|
|L1460|12|PARTIAL|After completing the available work, provide:|
|L1462|12|PARTIAL|Current completed version.|
|L1463|12|PARTIAL|V4.5 implementation status.|
|L1464|12|PARTIAL|V4.6 implementation status.|
|L1465|12|PARTIAL|V4.7 implementation status.|
|L1466|12|PARTIAL|V4.8 implementation status.|
|L1467|12|PARTIAL|V4.9 implementation status.|
|L1468|12|PARTIAL|New features added.|
|L1469|12|PARTIAL|Existing features preserved.|
|L1470|12|PARTIAL|Bugs fixed.|
|L1471|12|PARTIAL|Security improvements.|
|L1472|12|PARTIAL|Database migration status.|
|L1473|12|PARTIAL|Integrations actually connected.|
|L1474|12|PARTIAL|Integrations awaiting credentials.|
|L1475|12|PARTIAL|AI functionality and provider status.|
|L1476|12|PARTIAL|Automated test results.|
|L1477|12|PARTIAL|Mobile testing results.|
|L1478|12|PARTIAL|Desktop testing results.|
|L1479|12|PARTIAL|Accessibility results.|
|L1480|12|PARTIAL|Performance measurements.|
|L1481|12|PARTIAL|Known limitations.|
|L1482|12|PARTIAL|GitHub branches and commit links.|
|L1483|12|PARTIAL|Vercel preview links.|
|L1484|12|PARTIAL|Existing production website link.|
|L1485|12|PARTIAL|Required manual setup instructions.|
|L1486|12|PARTIAL|Production release readiness.|
|L1487|12|PARTIAL|Recommended next steps.|
|L1489|12|PARTIAL|Use a clear feature completion table with:|
|L1491|12|PARTIAL|Implemented and verified.|
|L1492|12|PARTIAL|Implemented but awaiting configuration.|
|L1493|12|PARTIAL|Partially implemented.|
|L1494|12|PARTIAL|Blocked.|
|L1495|12|PARTIAL|Deferred.|
|L1497|12|PARTIAL|Do not mark incomplete functionality as complete.|
|L1503|FINAL|PARTIAL|Begin now by inspecting the existing Veylo V4.4 production repository, database and deployment.|
|L1506|FINAL|PARTIAL|Proceed through V4.5, V4.6, V4.7, V4.8 and V4.9.|
|L1508|FINAL|PENDING|Build a genuinely premium productivity platform with strong privacy, reliable engineering, elegant design and excellent mobile usability.|
|L1512|FINAL|PARTIAL|Preserve everything that already works.|
|L1514|FINAL|PARTIAL|Complete the actual engineering work.|
|L1516|FINAL|PARTIAL|Take the necessary time.|
|L1518|FINAL|PARTIAL|Do not rush.|
|L1519|FINAL|PARTIAL|Do not fabricate results.|
|L1520|FINAL|PARTIAL|Do not silently remove existing features.|
|L1521|FINAL|BLOCKED|Do not deploy to production without approval.|
|L1523|FINAL|PARTIAL|START DEVELOPMENT.|
