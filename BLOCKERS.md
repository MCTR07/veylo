# V4.9 release dependencies

All open rows inherit the dependency and priority below from REQUIREMENTS.md. No release approval or additional administrator grants are implied. Evidence is limited to the current checkpoint in PROGRESS.md.

## DB · P0 · 4.8 and all persisted features

The existing Veylo project is live. No staging branch was listed. Set a separate staging project's URL and public key as VEYLO_STAGING_URL and VEYLO_STAGING_PUBLISHABLE_KEY on the preview environment only. Review the exact staging hostname in the connect-src directive of vercel.json before a hosted test. Do not whitelist all Supabase hosts. Production VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are ignored in previews. Do not enter production accounts or secrets in preview tests.

On an isolated database, apply the five migrations in filename order. Test synthetic accounts first. Validate the three proposals together in a transaction in this order.

1. security.sql
2. ai_limits.sql
3. session_controls.sql

Set VITE_WORKSPACE_MFA=enabled with the policies. Check enrollment, sign-in, timeouts, recovery and access with synthetic regular, delegated and owner accounts. Confirm only one owner, workspace IDs, revisions and contents, and no access after blocking. The session block denies future Veylo data access. It cannot erase cached copies or terminate the underlying provider session. Recovery codes and passkeys still need an approved implementation and tests. Leaked-password protection was flagged by the project advisor. Verify availability and cost in Supabase Auth before changing settings. Review each executable definer function and its grants. Keep internal tables inaccessible to clients.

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

In isolation only, after the three security proposals apply spaces.sql transactionally. This additive owner-only table leaves all primary boards unchanged. It reuses the revision guard, session and MFA checks. Additional boards are separate cloud records. They are not shared team spaces. Export each workspace separately. Extend the operational backup and recovery drill to include additional workspaces before live rollout. Keep tasks and their date order together until migration, conflict reconciliation and performance are verified. Separate membership, attachment, integration and notification storage needs its own review before supporting shared access.
