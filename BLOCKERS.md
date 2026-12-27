# V4.9 release dependencies

All open rows inherit the dependency and priority below from REQUIREMENTS.md. No release approval or additional administrator grants are implied. Evidence is limited to the current checkpoint in PROGRESS.md.

## DB · P0 · 4.8 and all persisted features

The existing Veylo project is live. No staging branch was listed. Set a separate staging project's URL and public key as VEYLO_STAGING_URL and VEYLO_STAGING_PUBLISHABLE_KEY on the preview environment only. Review the exact staging hostname in the connect-src directive of vercel.json before a hosted test. Do not whitelist all Supabase hosts. Production VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are ignored in previews. Do not enter production accounts or secrets in preview tests.

On an isolated database, apply the five migrations in filename order. Test synthetic accounts first. Validate the following proposals together in a transaction in this order. Use a clean isolated schema with the matching branch versions of every file.

1. security.sql
2. ai_limits.sql
3. session_controls.sql
4. spaces.sql
5. attachments.sql
6. support.sql
7. calendar.sql
8. integrity.sql
9. task_grants.sql

Set VITE_WORKSPACE_MFA=enabled with the policies. Check enrollment, sign-in, timeouts, recovery and access with synthetic regular, delegated and owner accounts. Confirm only one owner, workspace IDs, revisions and contents, and no access after blocking. The session block denies future Veylo data access. It cannot erase cached copies or terminate the underlying provider session. Recovery codes remain blocked. See the staging controls below. Leaked-password protection was flagged by the project advisor. Verify availability and cost in Supabase Auth before changing settings. Review each executable definer function and its grants. Keep internal tables inaccessible to clients.

Dry-run with ROLLBACK before any staging commit. No live migration is prepared for unattended execution. Before a future release, obtain explicit approval and create a verified encrypted snapshot and matching schema backup. Test restoration on a disposable project. Abort on count, ownership, revision or content mismatch. For failure after deployment, stop writes, roll the app back to the previously verified deployment, reconcile newer changes and restore to isolation first. Never drop protections or overwrite live data as an automatic fallback. For sole-owner lockout, use verified organization recovery through Supabase support. Do not change the owner by email or grant another seat.

## OAuth · P0 · 4.5

Microsoft Entra app registrations use a single-page app with VITE_TEAMS_CLIENT_ID. Register the exact preview origin followed by /teams-callback.html and use only the delegated permission for the chosen service. Review organization consent separately. Google Cloud Console credentials use VITE_GOOGLE_CLIENT_ID with the exact authorized JavaScript origin for the browser token client. Add only the selected API's read scopes, separate from login. See src/providers.ts and src/teamGraph.ts for actual permissions. Both require isolated consent tests. Persistent background access and external changes require additional implementation and approval. Do not put confidential tokens into local storage.

## AI · P1 · 4.6

In Vercel preview settings, set VEYLO_AI_URL, VEYLO_AI_MODEL, VEYLO_AI_PROVIDER and VEYLO_AI_KEY server-side and set VITE_AI_PROVIDER to the same public display name. Use an approved HTTPS chat-completions endpoint. After DB verification, enable finite limits via verified owner controls. Use synthetic text with explicit consent and check daily and monthly reservations. No paid requests authorized.

## Web and Push · P1 · 4.7 and 4.9

Complete outstanding acceptance rows and check workspace switching, conflicts, task ordering and timer recovery on an isolated deployed preview. Push delivery needs a subscription service, delivery worker, key configuration and permission tests. In-app notices do not imply background delivery.

## Device and QA · P1 and P0

Run the final commit on all three engines and actual representative Android, iOS and folding hardware. Verify browser zoom, screen readers and keyboard navigation. Measure signed-in performance separately from login. Repeat database recovery and regression checks against the combined candidate.

## Release · P0

Preserve main. Only promote after all required rows are verified or exceptions explicitly accepted, rollback is rehearsed, no unresolved high-impact defects remain, and migration and promotion are separately approved. After approval, verify authentication, MFA, workspace writes and reads, ordering, notices and sign-out, then monitor error rate, failed saves, denied access and provider latency without logging personal content.

For file exchange, run tests/exchange.test.mjs, tests/restore.test.mjs and tests/providers.test.mjs. Confirm that restore fits the 2 MB database constraint on staging. Do not import an untrusted backup. The credential-free import adapters still need real consent and additional calendars tested.

## Private workspaces · P0 · 4.7, 4.8.3

In isolation only, after the three security proposals apply spaces.sql transactionally. This additive owner-only table leaves all primary boards unchanged. It reuses the revision guard, session and MFA checks. Additional boards are separate cloud records. They are not shared team spaces. Export each workspace separately. The local recovery check includes additional workspaces and file bytes. The hosted rehearsal is outstanding. Keep tasks and their date order together until migration, conflict reconciliation and performance are verified. Separate membership, attachment, integration and notification storage needs its own review before supporting shared access.

## Ticket images and recovery · P0 · L0560, L0807–0808, L0836, L0885–0892

After spaces.sql, dry-run attachments.sql and enable VITE_FILE_SERVICE=enabled on isolated staging only. It accepts a client-rendered JPEG copy of a PNG/JPEG, with server-side byte limits and marker checks, account quota and a ticket ownership check. The backend does not deeply decode images or scan for malware. Downloads use an opaque binary attachment. Keep the feature off until content validation, quota, isolation, retention and recovery pass on the target host. Trash is reversible. Automated retention and private document support remain open.

The recovery test now includes secondary boards and file bytes. Run node scripts/recovery.mjs self-test locally. Snapshot and verify require psql, an explicitly authorized read-only database connection with PGHOST, PGDATABASE, PGUSER, TLS certificate verification and a protected credential store. Use VEYLO_BACKUPS on an encrypted private volume with directory mode 0700. Independently secure all snapshots. The tool reads only workspace and image relations with a 128 MiB command buffer. It does not cover identities, schema, policies or administrative records. Larger sites need a managed or streaming backup and an independent restoration rehearsal. No hosted snapshot was taken.

## Configuration references

- L0291–0320. Use [Microsoft Entra](https://entra.microsoft.com/) app registrations. The SPA redirect is https://STAGING_HOST/teams-callback.html. Request only the selected delegated read scope from Team.ReadBasic.All, Calendars.Read, Tasks.Read, Mail.ReadBasic or Files.Read. Check tenant consent, denied permission, expired tokens, multi-page results and removal of the grant before any live use.
- L0327–0348. Use [Google Cloud](https://console.cloud.google.com/apis/credentials) with the specific preview origin https://STAGING_HOST. The separate Google Identity Services client requests one scope at a time under https://www.googleapis.com/auth/ with calendar.events.readonly, tasks.readonly, gmail.metadata or drive.metadata.readonly. Login has its own client. The login callback is https://STAGING_PROJECT.supabase.co/auth/v1/callback. Allow the isolated app origin with trailing slash and the /?flow=reset return in [Supabase Auth](https://supabase.com/dashboard). Check each selected record, revoke consent, then verify renewal and safe failure. Default imports request no write permissions.
- L0451–0473. Configure the isolated server and public display name under [Vercel](https://vercel.com/dashboard) project environment variables for Preview. The string STAGING_HOST throughout represents the approved stable staging origin's host, and STAGING_PROJECT represents its Supabase reference. None is assigned yet. Put secret values only into provider consoles.
- L1206–1235. Arrange independent physical-device and assistive technology checks. Browser emulation does not exercise OS keyboard resizing, screen readers, actual touch hardware or system zoom.

For L0312 and L0344, the optional Google calendar chooser also requests calendar.calendarlist.readonly under the same API scope prefix. Review this additional permission in the OAuth consent screen. Use synthetic primary and secondary calendars with one recurring series and one cancelled item. Verify that only selected sources are read and that rejecting or cancelling the chooser leaves the board unchanged. Source archive moves local items to the workspace Archive. Revoking provider consent is independent.

## Restricted access and session review · P0 · L0717–0791

The sixth proposal depends on the security and session proposals in this commit. It separates explicitly submitted issue reports and support requests from private workspaces. Run the entire sequence on a fresh disposable database. Do not layer these files on earlier proposals or substitute live data. The revised delegation RPC has a fifth argument. Existing experimental schemas need a separately reviewed upgrade. No existing hosted installation is assumed.

On staging, use generated identities for an owner, two regular users and restricted seats. Test each permission in isolation with AAL1, AAL2, expired, suspended and blocked sessions. Confirm an unprivileged caller cannot read another person's request, delegated access disappears on revocation, write conflicts surface, and owner actions remain inaccessible. User review is limited to verified status for an exact address. The optional feature control covers category suggestions only. Restricted audit is scoped to the caller's actions. Include support data, administrative history and session receipts in the full encrypted backup process before promotion. Session review reports other active sign-ins. It is not device fingerprinting or out-of-band risk detection.

## Storage review · P0 · L0815–0846

The additive owner key and revision on private spaces separate boards while retaining the original primary record. Attachments and submitted support requests use separate, permission-checked relations. Operational terms, quota, controls and session review data never come from an editable board. For the current private workspace, task rank, categories, notes, schedules and focus sessions still move together during an undo or revision check. Keep the old board readable throughout any future split. No tested per-field sharing model exists for members. Block membership or delegated reads of private boards. Benchmark a large synthetic board near the 2 MB guard before approving a new split. A migration rehearsal must compare count, owner, stable row IDs, per-day order, references and values, then roll back and compare again. OAuth credentials and push subscriptions must remain outside exported boards.

## Calendar creation · P0 · L0015.4, L0310, L0313, L0339, L0381–0396

Use isolated staging only. Apply calendar.sql after the preceding proposals on PostgreSQL 15 or later. Inspect the partial unique index and confirm that ordinary users have no direct table privileges. Keep VITE_CALENDAR_WRITE unset until the staging identity, client and synthetic calendars are individually approved. Set it to enabled for the test build only. The build configuration suppresses this option on production and when no isolated backend is available.

- In [Google Cloud](https://console.cloud.google.com/apis/credentials), configure VITE_GOOGLE_CLIENT_ID for the exact test web origin, enable Calendar API and review https://www.googleapis.com/auth/calendar.events.owned as a separate optional permission. This browser token flow uses a popup with the authorized origin. The Supabase sign-in callback is unrelated.
- In [Microsoft Entra](https://entra.microsoft.com/), register the separate SPA redirect https://STAGING_HOST/teams-callback.html, set VITE_TEAMS_CLIENT_ID and review delegated Calendars.ReadWrite. Tenant policy may deny this permission. The existing read-only choices must keep their narrower permissions.
- With synthetic accounts, save a local timed task. Reject consent, cancel after consent, confirm once, reload, retry from another tab and import the primary calendar. Verify one event with the exact title, UTC instants and no attendees. Test provider refusal, expiry, clock changes, a dropped response, reordered tasks, account switching and consent removal. Recheck grants from the provider portal. Never put private keys in a VITE_ variable.
- This opt-in browser flow temporarily handles a short-lived delegated token. The calendar flow has no refresh tokens, durable provider grants or server-side synchronization worker. The journal stores only account, workspace, task, service, opaque request ID, timestamps and client-reported state. It is independent of planner undo and backup JSON. Include it in private database backup and recovery. A pending or uncertain attempt stays locked. Review the primary calendar manually before any operator reconciliation. Do not automatically release the lock on timeout. A restored or reused numeric task ID can conservatively block another request. A different provider account on the same service shares the same lock. Repeated or imported provider events, updates, deletes and invitations are outside this creation path. Suppression on reimport depends on the provider returning the event ID or transaction ID. Full server-managed grants, provider identity binding, reconciliation and automated retention remain open.

## Combined migration and recovery checks · P0 · L0807–0846 and L0885–0892

Use [the storage decision record](STORAGE.md) and test the nine proposals in the listed order. The AI settings function now takes optional shared caps. Test with a clean staging database, never an earlier partial installation. If the integrity preflight fails, roll back the entire transaction and reconcile incompatible legacy identifiers or missing references without deleting records. Check board bytes, ownership, exact order, attachments and all session and control paths. The 2 MB JSONB limit applies to database text after normalization.

Archive retention is off by default. The setting makes eligible local tasks available for explicit review and removal. Confirm each item, protect a backup, type REMOVE and confirm the prompt. Linked, imported and module records remain protected. This does not erase historical backups, undo snapshots, external files or service logs. Automated retention for these data classes remains open.

## AI verification · P0 · L0481–0499 and L0856

For isolated testing only, check that the browser sends the application origin and JSON with explicit consent to the same host as /api/assist. Verify reverse proxies preserve Host. Configure the approved model endpoint in the provider console and Preview environment as described above. No private keys belong in the browser. Test disabling requests and per-account and global caps across UTC day and month boundaries. A reservation counts even if the provider later fails. Limits are request counts, not a monetary ceiling. The endpoint returns text only. It cannot apply an action or attest that a model ignored an embedded instruction. Review representative untrusted input and actual provider behavior before enabling any paid use.

## Staging sign-in and calendar controls · L0731, L0773–0774, L0784–0787, L0793

Use the [Supabase Dashboard](https://supabase.com/dashboard) for a separate test project. Under Authentication, review passkey availability, pricing and the origin settings. Use a stable HTTPS staging hostname. Configure its bare hostname as the relying party ID and its exact HTTPS origin as the allowed origin. Avoid ephemeral deployment domains. Apply the access policies above in isolation, then set VITE_WORKSPACE_MFA=enabled and VITE_PASSKEYS=enabled for that staging build only. In two supported browsers, check account enrollment, cancellation, sign-in, a rejected MFA challenge, verification, rename and deletion. Retain an independent recovery method. Confirm on physical devices that VEYLO receives no raw biometric data.

Keep VITE_APP_GRANTS unset unless the isolated project already supports app consents through its OAuth server. With approved synthetic clients set VITE_APP_GRANTS=enabled on staging only. Review scopes and timestamps, cancel, revoke, reload and confirm refresh fails. Test that a client token cannot access private data, including while an older access token remains valid. This feature does not revoke upstream Google or Microsoft grants. Keep recovery codes disabled until a supported server API, enforced single use, replacement and account recovery are verified in isolation. No local recovery bypass is provided.

With VITE_CALENDAR_WRITE=enabled the initial event permissions still default to paused. In Security Center, the MFA-verified owner may allow each provider separately for controlled tests. Verify denied creation before enabling, a reviewed request while enabled, a pause from another session, denial of new requests and preservation of imports, pre-existing events and receipts. These switches cannot recall a request already issued or invalidate a third-party token.

## Physical and offline verification · L0940, L0980–1013, L1231, L1332

On isolated accounts, compare the same task order on a second device and repeat with a screen reader. Check larger system text, browser zoom, display cutouts, keyboard visibility and real long presses on the requested device families. Covering Home hides its content. Anyone with the signed-in device can still choose to reveal it or open the planner. Sign out before leaving a shared device unattended. Test cloud conflicts with separate sessions and compare the two complete copies before a release.

## Draft and session acceptance · L0018.4, L0776–0779, L0813 and L1332

Use two authenticated sessions of the same synthetic staging account and one unrelated account. Edit one task in both sessions, take one offline, change another field, reconnect, review and cancel. Make a new edit in the second session during review and verify that saving the stale review fails. Refresh the comparison, choose each field and verify both records and their revision on reload. Check a secondary board separately. Confirm that unrelated accounts cannot read the draft through VEYLO. A draft on the same device is browser storage, so it is unsuitable for a shared computer without a separate protected browser profile.

A missing common copy prevents automatic comparison. Review private exports manually in this case. Two newly created records with the same identifier require an explicit choice. Save the exports before resolving the collision. When the device storage area is full or a different local draft is already present, the new draft can be limited to one tab or to memory. Download it before closing that tab. Opening the app completely offline remains unavailable. Verify revocation, MFA, network loss, refresh and browser storage limits against real isolated Auth and Postgres before approval.

## Task refresh acceptance · L0277–0278, L0311, L0343–0346 and L0380–0396

Use the staging origins and clients above with Google Tasks read-only access or Microsoft Tasks.Read on disposable accounts. Compare task lists separately and together. Change a schedule, a deadline and completion status independently. Change the same title on the device and at the provider. Verify both choices, cancellation, reload, a second refresh and expired permissions. Check explicit removals separately from missing pages. Test Google changes from a UTC date and follow with a full read. Microsoft and Google account binding across reauthorization, durable server grants, unattended synchronization, general incremental cursors, full deletion handling and authorized task write-back still need work. No provider credentials belong in chat or source.

## Large-list verification · L0950–1013, L1248, L1254, L1257

On a separate staging account, repeat the 1,900-row exercise in list, ticket, card and spreadsheet views. Compare another authenticated session, print preview, assistive technology and real hardware at different scale settings. Recheck overflow, keyboard focus across page boundaries, edits during resizing, drag while scrolling and every row in exports. Measure field interaction latency and full signed-in performance separately. The local scenario uses intercepted storage. Kanban and alternate planner views still need large-data performance review.

## Linked task updates · P0 · L0278, L0311, L0343–0346 and L0378–0396

Keep VITE_TASK_WRITE unset outside a dedicated isolated preview. Enable it with the value enabled only after confirming the staging backend, synthetic identities and independent permissions. In [Google Cloud](https://console.cloud.google.com/apis/credentials) set the authorized JavaScript origin to https://STAGING_HOST, enable the Tasks API, configure VITE_GOOGLE_CLIENT_ID and review the optional scope https://www.googleapis.com/auth/tasks. The popup uses the originating page. The standard read flow continues to use tasks.readonly. In [Microsoft Entra](https://entra.microsoft.com/) configure VITE_TEAMS_CLIENT_ID with the SPA redirect https://STAGING_HOST/teams-callback.html. Review delegated Tasks.ReadWrite separately from Tasks.Read. The user-configured Microsoft client alone cannot enable writes. Never put a secret in a VITE_ variable.

Use a disposable task in a private list. For Planner use only a disposable plan and an explicitly assigned test task. Confirm the account at each prompt. Compare each list ID and version through the provider. Reject consent, cancel, choose only the title and verify every untouched field. Verify closing, reopening, Google dates, tenant restrictions, duplicate IDs, other accounts, stale local and remote versions, concurrent devices, conditional request rejection and lost responses. Check the remote record before a retry. Revoke through [Google connections](https://myaccount.google.com/connections) or [Microsoft My Apps](https://myapplications.microsoft.com/) and retest denied reads and writes. Removing a client permission cannot undo remote changes. Restore the disposable task manually if required.

The fresh review is limited to 20 lists and 1,000 records. It uses provider task IDs, the current list and imported comparison fields. It lacks a permanent verified external account binding. A missing or unsuitable version disables the action. A provider ignoring conditional updates could still race with another device. The browser holds a short-lived delegated access token in memory during this flow. The separate task check option handles read-only grant renewal. Unattended synchronization, durable write grants, provider-specific write guarantees and hosted consent remain open. Leave the feature disabled until these risks are tested.

## Scheduled task checks · P0 · L0015, L0264–0269, L0311, L0343 and L0378–0396

1. Use a separate disposable [Supabase project](https://supabase.com/dashboard) with only synthetic users and the nine proposals above. Test that only the server role can call veylo_task_grant. Inspect direct access as anon, authenticated and the owner. Verify the account and space checks and mandatory MFA policies. Never supply a production secret.
2. In [Vercel](https://vercel.com/dashboard) use a trusted, branch-restricted isolated Preview with a stable HTTPS hostname. Scope server credentials to reviewed code only. Set VEYLO_SYNC_ORIGIN to the exact origin without a trailing slash. Set VEYLO_SYNC_DB_SECRET to a dedicated staging-only Supabase secret. This key has broad staging privileges. Set VEYLO_SYNC_KEY to 32 independent random bytes encoded as unpadded base64url from a secure secret manager. Protect and rotate keys outside source control. Never prefix these with VITE_. A key change requires disconnecting and reauthorizing existing grants. Do not expose credentials to untrusted preview branches.
3. In [Google Cloud](https://console.cloud.google.com/apis/credentials) create an independent web application for test users, enable Tasks and allow https://STAGING_HOST/google-task-callback.html. Set VEYLO_GOOGLE_SYNC_ID and VEYLO_GOOGLE_SYNC_SECRET on the server. Review https://www.googleapis.com/auth/tasks.readonly with offline access. Keep Google sign-in and task updates separate. Google revocation may affect other services in the same project.
4. In [Microsoft Entra](https://entra.microsoft.com/) register an organizational web application with https://STAGING_HOST/microsoft-task-callback.html. Set VEYLO_MICROSOFT_SYNC_ID and VEYLO_MICROSOFT_SYNC_SECRET on the server. Review delegated https://graph.microsoft.com/Tasks.Read and offline_access. Do not reuse the SPA callback. Remove consent at [My Apps](https://myapplications.microsoft.com/) if withdrawing the provider grant. Inspect organization restrictions before testing.
5. Enable VITE_WORKSPACE_MFA and VITE_TASK_SYNC with the value enabled only on that isolated target. Verify the browser has no access or refresh token for this flow. Keep codes, state, secrets and callback query strings out of telemetry. Confirm the production build and an unconfigured preview reject the API. Test consent refusal, revoked sessions, different accounts, changed workspaces, simultaneous checks, clock skew, invalid grants, credential rotation, deletion and disconnect during a read. Test manual and scheduled actions and confirm no task is saved without review.
6. Disabling VITE_TASK_SYNC prevents new use. Before removing the staging service, disconnect test grants, revoke them at the providers and verify removal from the isolated database. The 10-minute pending state and 30-day grants expire server-side. Expired rows are removed on account access. Verify long-term cleanup and encrypted backup handling separately. A scheduled server worker for closed browsers, persistent change cursors and consent for other services are outstanding.

No staging secrets have been configured by this change. The ordinary one-time imports and conditional write previews are independent browser flows.

## Scheduled work acceptance · L0413–0441 and L0451–0473

Use two isolated devices with different system time zones. Verify that the displayed date, suggested time and accepted shift agree across reload and device changes. Repeat near daylight saving transitions, with overnight work, a break, simultaneous meetings, a locked item and an expiring ticket. Confirm the proposal before applying and compare the board after Undo. The current model stores local date and time strings. It does not preserve a universal timestamp for every appointment when the device time zone changes. One daily break is supported. More complex calendars and real provider time zone conversions still require acceptance.

## Reminder delivery · P1 · L1128–L1143

The open workspace now groups reminders, checks permissions and observes device-local quiet hours. Read state and snooze times travel in the board. With Web Locks and working local storage, same-origin tabs now coordinate delivery receipts for the same account and workspace. Other browsers retain tab-local receipts; separate devices and write failures still cannot coordinate reliably. Receipts contain identifiers and timestamps, not titles, and expired receipts are pruned on subsequent enabled delivery checks. A click opens the fixed Insights route and preserves the original tab; a session-only login will require fresh authentication in the new tab. The production browser notification service remains unconfigured. A separate staging origin needs private subscription storage, a server-side push sender, a scheduled worker, a user opt-in and a revocation flow. Verify delivery, duplicate prevention, permission denial, account switching, suspension, quiet hours, stale subscriptions and deletion in real browsers with the app open, backgrounded and closed. Keep subscription endpoints and private signing keys out of UI logs and source control. Do not send task titles to a notification service.

## Mobile and desktop panel checks · P1 · L1178, L1190, L1192, L1194

Run the editor tests on physical devices with the system keyboard and alternative keyboards, different input languages, text scaling and a screen reader. Include autofill, hardware keyboard, floating keyboard, rotation, browser toolbar expansion, screen cutouts, split screen and folding. Check every form beyond Quick Add. The emulated viewport result covers a scripted geometry change. It cannot verify thumb reach, platform keyboard rendering or screen-reader output.

## Hosted session verification · P0 · L0776–0779, L0791, L0861

The client now requires a verified current session before showing a locally saved planner on any connected deployment. Confirm that the staged session RPC is installed, grants are restricted and a verified owner can still complete enrollment. Test valid users with and without optional MFA, enrolled owners and restricted seats, revoked sessions, blocked accounts, expired access, offline tab restore, simultaneous tabs, fresh login and recovery after a failed local storage operation. Confirm that local credential removal and server-side revocation are independently observable. No staging or live auth policies have been changed. Keep production at its approved build.

## Performance on Home · P1 · L1244–L1249

Repeat both Lighthouse presets on the authenticated staging build with isolated accounts, then collect field measurements and test real phones. The local Home fixture isolates application work from real provider and session latency. Keep the mobile LCP gate open until reproducible authenticated runs meet the target. Review the network chain before changing the timing of workspace reads. Session verification must stay ahead of private data.

## Service desk acceptance · P1 · L0565–0568, L0570, L0577

On isolated staging verify concurrent edits to rules, earlier local-time tickets, missing legacy creation dates, copy, reopen and independent space settings. Confirm the new deadline at the same instant on two real devices with different zones. Check both instances of a repeated local hour, reminders after sleep and user editing of local date inputs. New manual inputs follow the browser's choice of the earlier instant during an ambiguous local hour. A time in a skipped hour is refused. Rules count continuous elapsed time. No external support escalation or closed-browser delivery has been verified.

The read-only hosted Supabase review still reports RLS without a policy, an executable security-definer function and leaked-password protection disabled. Review each affected object and required grants on an isolated database. No live SQL, auth settings, roles or billing were changed.

## Recent sign-in checks · P0 · L0776–0781, L0801–0804, L0811

Use the revised session_controls.sql as part of the clean isolated transaction. The session check now requires POST and a writable primary database. With generated accounts verify that a repeated check never changes the start time, MFA enrollment updates the same record and a second account, including the owner, cannot see that history. Test a revoked session, suspension, simultaneous refresh, account deletion and a fresh login after global sign-out. Validate retention with an aged staging fixture.

The database owner can run `select veylo_internal.prune_sign_ins()` in a maintenance job on that isolated installation. Each invocation removes at most 1,000 expired receipts. Repeat full batches until fewer than 1,000 rows are removed and monitor failures. No job has been scheduled. Establish the owner's approved retention period, maintenance schedule and backup retention before release. Sign-in history cannot identify suspicious attempts that never reached session verification.

## Connection loss during navigation · P1 · L1252–1253, L1261, L1264, L1332

Test cold navigation, an update between page loads, and recovery on isolated hosted accounts with slow or interrupted connections. Check that switching screens never clears a pending draft and no automatic reload occurs. If comparison is unavailable, save each copy separately before reloading. Include storage exhaustion, identical and conflicting edits on two devices, screen readers, Profile focus when opening Teams, and a live service-worker update. Do not import either backup as a shortcut around conflict review.

## Renewal after slow startup · L0777, L1260, L1332

Repeat the delayed planner test on staging with real token renewal, MFA, account changes, revoked sessions and unsaved edits. Local interception cannot verify hosted revocation.

Include warm and cold WebKit reloads on real devices.

## Concurrent revocation · L0777, L0778, L0813, L0861

Repeat checkpoint 25 with two real isolated sessions, a delayed request and an unsynced draft. Block one session from the other. Confirm denied cloud access, closure on recheck, and recovery only by the original account after fresh verification.

## Staging free-project capacity · P0

The authorized separate Mumbai project was quoted at zero monthly cost but creation was rejected because both free active project slots were occupied. The authorized temporary pause of the other project was rejected twice by Supabase as already hibernating, even though the project listing reported ACTIVE_HEALTHY. Resolve that state with Supabase support or wait for the free slot to be released. Do not delete a project, upgrade billing, or pause the live VEYLO project. There is no new staging project yet. No project settings, data or billing were changed.

## Unavailable comparison base · L0813, L0861, L1332

A readable draft with an invalid or absent base can be backed up along with its cloud copy. Do not automatically reconcile those copies. Complete the same scenario with isolated hosted accounts and storage failures.

## Focus countdown and completion · L1060, L1065, L1066, L1328

Repeat checkpoint 27 on isolated hosted accounts and physical devices. Verify a completed but unacknowledged session through real network loss, browser storage exhaustion, maintenance and session revocation. One tab's timer is usable with its existing authenticated workspace; it does not guarantee completion while the browser is closed. The independent break timer and stopwatch now recover in the same tab. Repeat those checks with actual mobile backgrounding, storage restrictions and account or workspace switching.
