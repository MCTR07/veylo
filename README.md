# VEYLO V4.9 stabilization

Development preview only. The [evidence index](EVIDENCE.md), [current checkpoints](PROGRESS.md), [acceptance register](REQUIREMENTS.md) and [staging instructions](BLOCKERS.md) take precedence over historical setup notes. No live migration or promotion has been approved.

Veylo task planner with Supabase authentication

This branch continues the existing Vite planner. Preview builds require a separate Supabase project. Home opens after first-run profile setup. Only the preferred name is required. A single example stays outside the planner until saved. Alt + N adds a task, Alt + H opens Home and Alt + T opens today. Matching legacy sample rows are moved out of the active board on load. Workspace settings can restore them. Rows changed only by date may also match, so the originals are retained. No bulk database changes are required.

## Development

Use Node 24. Run `npm ci`, `npm test`, `npm run build`, then `npm run dev -- --port 3000`. The tests run in an isolated PostgreSQL engine and do not touch the live service. Vite serves the compiled web app from dist. Copy .env.example to .env.local and set only VEYLO_STAGING_URL and VEYLO_STAGING_PUBLISHABLE_KEY for isolated development. Keep it out of Git. No service-role key is required.

## Authentication

The existing workspace migration is installed. Do not replay it. For a different empty project, apply the workspaces migration once and configure the variables in .env.example. Email verification and recovery use PKCE. Open links in the same browser that requested them. Add the frontend origin with a trailing slash and its /?flow=reset URL to Supabase Authentication URL Configuration. Set the Site URL to the final frontend origin before testing outbound email. Use http://localhost:3000/ during development.

Enable Google in Supabase with the dedicated OAuth client and configure its authorized redirect URI as https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback. The app detects Google's enabled status when it loads. Never add the Google client secret to the frontend.

## Release checks

Before production, verify signup, email confirmation, login, reset, provider return paths, logout, account switching and cloud reloads in two browsers. Use the Vite preset and set the two VITE_ variables for builds. The previous private site remains separate. Local drafts are keyed by user and retained after sync failures. On shared devices sign out and clear browser data after confirming sync.

## V4 daily workflow

Use the # selector to trade two ranks within a day. Range starts with five days and supports an inclusive end date up to 366 days. Tools saves date selections, adds optional template columns, moves unfinished tasks and exports a CSV. The calendar and message shortcuts open drafts and do not perform background synchronization. Never share private tasks without checking the selected dates. Large selections may exceed destination URL limits.

Use Node 24 for the test runner's native TypeScript support.

## V4.1 verification and deployment

The v4 branch preserves the previous implementation. Use isolated staging for every development deployment. Profile, sample dismissal, sessions and layout preferences live in the existing protected board. A successful sign-in with no existing profile prompts once for a name. A failed initial read without a local draft blocks editing. Check cloud status after saving. Conflicting drafts require manual review. Reload other open tabs before editing. Profile export includes sensitive information.

The optional self-delete migration requires production authorization. It is installed on the designated Veylo production project. Apply it before using this build on a new project. The RPC checks a fresh session and confirmation, derives identity on the server and accepts no target ID. Test it only with disposable accounts.

Run npm test and npm run build. To run tests/browser.py, install Python Playwright and Chromium. Serve dist on localhost:3178. Set CHROMIUM to the executable, optionally AXE to axe.min.js. The script uses mocked Supabase routes. It is separate from live credential tests. Complete Google and email callbacks with a test identity before relying on those flows.

The PWA caches only the generic offline document. The timer runs while the app is open. Reminders appear on Home. Calendar and Outlook links prepare events. Mail, Teams and WhatsApp links prepare drafts. Drive is a shortcut. Excel uses UTF-8 CSV. PDF uses browser printing. No provider sync is implied.

See [launch security checks](SECURITY-CHECKLIST.md) for V4.1 guard migration, authentication requirements and recovery procedures. Apply migrations in timestamp order for a new project.

## Mixed professions and Microsoft Teams

Select a primary profession in Profile. This determines where new tasks are filed. Mix professions & features adds extra space shortcuts, ticket access and suggested categories without duplicating or migrating data. Work-related roles share the Work space. Optional shortcuts and saved categories can be hidden from the sidebar. This is a display preference, never a permission boundary.

Optional Teams setup uses Microsoft Entra organizational accounts. Register a single-page application for work or school directories, add the exact redirect URI shown in Profile (production https://veylo-roan.vercel.app/teams-callback.html), and add Microsoft Graph delegated Team.ReadBasic.All. Set only the public application ID in Profile, or use VITE_TEAMS_CLIENT_ID as a deployment default. Never enter a secret. Open Microsoft Teams in Veylo, click Connect and grant consent if authorized. A directory administrator may need to approve access. Veylo lists joined teams, not chats. This view uses in-memory MSAL storage and disconnects on exit. The existing schedule sharing link creates a draft separately. Leave the callback bridge free of Cross-Origin-Opener-Policy headers. Use the preview origin only if separately registered.

### V4.4 owner controls

Apply the additive owner-control migration only to an approved backend. The migration intentionally creates no owner. A trusted database operator must resolve the confirmed user's UUID, insert the singleton row into `veylo_internal.owner_account` and record assignment in `veylo_internal.owner_audit`; never commit the identity or expose an assignment endpoint. The owner opens Owner Control Center from the sidebar and verifies a TOTP factor. No other user can elevate, including users who enroll MFA. The registered owner cannot self-delete until the operator safely resolves ownership. Keep a verified recovery path in the Supabase dashboard.

Cloud suspension is reversible, does not ban sign-in, and cannot remove existing local copies. Maintenance prevents workspace cloud writes with restrictive RLS, including older clients; it does not disable authentication, external integrations or existing device drafts. Feature flags hide optional UI in V4.4 only. No private workspace details are exposed in owner RPCs. The directory is paged, audit view shows the latest 100 successful actions (not failed requests or sign-ins), and the five latest active announcements display to signed-in V4.4 users.

`npm test` exercises the migration in isolated PostgreSQL/PGlite with simulated Auth tables and claims. `python tests/owner_browser.py` exercises responsive owner screens against the local production build using mocked Auth/REST; real TOTP setup must be verified with the owner's account before production.

### Preview configuration
Register the exact preview origin in Google Identity Services as a web app and set VITE_GOOGLE_CLIENT_ID. Enable the Calendar, Tasks, Drive and Gmail APIs. Consent is separate from login and uses only the service selected in Integrations. For Microsoft register the preview origin plus /teams-callback.html as an Entra SPA redirect, set VITE_TEAMS_CLIENT_ID or configure Profile. Delegated scopes on demand: Calendars.Read, Tasks.Read, Mail.ReadBasic, Files.Read, Team.ReadBasic.All. Use test accounts. The browser follows bounded provider pages without saving access tokens in the board. Clearing the view does not revoke provider consent. File exports can contain personal data. Store them privately.

### Current preview scope

|Version|Built for review|Open gates|
|---|---|---|
|4.5|Reviewed task refresh, conditional field updates and scheduled task checks in isolation, printing, JSON restore, recurrence and opt-in calendar creation|Hosted consent, persistent synchronization, provider change tracking, verified writes and reliable offline starts|
|4.6|Local project checklists, priority suggestions, free windows, overnight planning and optional metered AI route|Live approved provider, advanced time zones, full conflict and command verification|
|4.7|Private space proposal, profession presets, grade scale controls, timetable overlaps, billing drafts, project metrics, decisions, ticket history and staged images|Complete workflows, protected documents, hosted account separation and restoration|
|4.8|Staged sign-in review, account controls, optional TOTP, passkey and app-grant controls, owner calendar switches and separate support queues|Hosted MFA and WebAuthn, recovery codes, provider revocation, operational retention and migration testing|
|4.9|Layouts, planning views, exact swaps, focus and analytics, themes, reminders, time blocks and recurrence tools|Closed-browser delivery, cross-device changes, hardware, accessibility and signed-in speed testing|

No verified release candidate is available. Use [the register](REQUIREMENTS.md) to inspect open requirements. Each version builds on the existing cumulative branch.

### V4.9 staged services

Use a separate staging Supabase project with matching redirect allowlists and CSP. Do not apply proposals to live data without approval. Review supabase/proposals/security.sql with a recovery plan, then test with VITE_WORKSPACE_MFA=enabled in a coordinated deployment. The restrictive policy affects all enrolled accounts, including older clients. Use a staging account to confirm enrollment, sign-out, challenge, lost-device recovery and revocation first. No general MFA rollout has taken place.

Optional assistant: review supabase/proposals/ai_limits.sql in staging. Configure VEYLO_AI_URL with a trusted HTTPS chat-completions compatible endpoint, VEYLO_AI_MODEL and server-only VEYLO_AI_KEY in Vercel. Set VEYLO_AI_PROVIDER and VITE_AI_PROVIDER to the same accurate provider label. The verified owner must enable requests and set limits under Intelligence. Reservations count attempted requests, even if the provider fails. Never enable billing without approval. No automatic access to notes or mail. User input only, explicit consent on every request.

### Stabilization branch

[Acceptance register](REQUIREMENTS.md) · [Checkpoint evidence](PROGRESS.md) · [Staging and recovery](BLOCKERS.md)

Local development and preview builds ignore production Supabase configuration. To exercise mocked UI tests, build with VITE_SUPABASE_URL=https://veylotest.supabase.co and VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_mock_test_only. Serve the result on 127.0.0.1 port 3178 with Vite preview and run tests/owner_browser.py using Playwright. Never use production users for these checks.

### Calendar creation in isolated development

The read-only import button never requests write access. Calendar creation has a separate build flag, staging schema, delegated scope and confirmation. See [the staging instructions](BLOCKERS.md) and [tests](EVIDENCE.md). The default build leaves it off. It does not send invitations, update or delete existing events, or synchronize in the background.

### Storage, retention and AI limits

Read [STORAGE.md](STORAGE.md) before isolated migration testing. In Security Center the archive review period defaults to keeping items indefinitely. Older records with no archive date are excluded. Cleanup requires explicit selection and confirmation. It cannot erase third-party records or existing backups. Monthly statements under Revenue and Expenses use first-party records by currency. The optional assistant has per-account and shared UTC request caps. All new database procedures still require staging validation.

### Recovering changes after a lost connection

Open the storage status and select **Review cloud changes**. Download both private copies if needed. Independent edits are combined. Choose the device or cloud value for each overlap, then use **Save reviewed merge**. If a newer cloud revision arrived during review, refresh the comparison. Cancelling keeps both copies unchanged. A missing shared base prevents an automatic merge. If a storage warning appears, download your latest changes before leaving the tab. The staged MFA build requires current session verification before it opens stored drafts.

### Reviewing tasks from connected services

Choose a task service in Integrations, authorize a read, then select the additions or changes to apply. A Google Tasks read can be limited by a UTC modification date. Leave the date blank for a full read. The planner distinguishes a scheduled day from a deadline. If the same field was edited in both places, choose the value to keep. Only selected changes are applied. Removed source tasks can be archived after review. This flow does not modify the external task or keep a background connection.

### Working with long lists

All work and Tickets render a small part of each list above 100 rows. Tab to the list and press Home or End to move to its boundaries. Use **Show all rows** for a continuous list, browser Find or an assistive reader. Category selection and exports cover the filtered set. Search runs after a short pause. Enter applies the query immediately and Escape clears it.

Daily planner dates with over 100 tasks have pages of 40. Select a range or use the previous and next buttons. To exchange positions, enter the number from anywhere on that date and press Enter. Alt + ↑ and Alt + ↓ move one position across page boundaries. Smaller dates retain their existing dropdowns.

### Sending selected edits back to a task service

The ordinary import stays read-only. In an isolated preview with task updates enabled, open Integrations and choose the service that supplied the task. After saving local edits, select a task under **Update a linked task**, authorize the separate review with the original account and check the title and list. Choose individual fields and confirm. Cancel at either step to leave the provider untouched.

Google Tasks supports changes to the title, completion, existing schedule and a nonempty deadline. Microsoft To Do and Planner support title and completion. Reopening resets completion to the provider's initial open state. Notes, assignees, date removal and Microsoft schedule changes are excluded. An expired review or changed record requires a fresh read. After any uncertain result, check the provider and refresh the import before deciding whether to retry. Clearing a review does not revoke permissions at the provider.

### Scheduled task checks in isolated staging

Choose Google Tasks, Microsoft To Do or Planner in Integrations. **Authorize read-only task checks** is a separate opt-in from signing in, one-time import and task updates. Choose manual, 15, 30 or 60 minute checks. A check reads the default Google list, up to 20 To Do lists or assigned Planner tasks. Checks are limited to 1,000 tasks and run only while the service stays open. The server keeps encrypted renewal credentials separately from your board. Pending reviews and failed reads pause automatic checks. Preview items before importing. The server limits manual reads to one per minute.

Use **Disconnect task checks** to remove the saved grant and keep previously imported items. **Clear session** clears the current preview and one-time browser authorization. It leaves the server grant intact. Google has an additional explicit revocation option. Review Microsoft consent in My Apps. See [staging configuration and verification](BLOCKERS.md) before enabling this option.

### Planning across time zones

In Intelligence, open **Work hours, time zone and workload**. Choose a city such as Asia/Kolkata or leave the zone blank to follow this device. Shift hours and the optional daily break use that work zone. Working days come from Profile. A shift can finish the next day. Saving these settings leaves existing appointments and task times unchanged.

Preview times and deadlines use this device's local time. Review dates when a shift crosses midnight or when changing devices. If a shift or break boundary has no unique time during a clock change, choose another time for that date. Optional balancing spreads flexible work over available days. It keeps the earlier plan when moving work would lose a proposed slot. Check the results, skip or lock individual items, then choose **Apply suggested times**. Use Undo in the toolbar to reverse that change.

### Reminders on the development branch

Open Insights to see current announcements and reminders, review an item, snooze it for one hour, or mark all pages as read. The first 40 messages appear on each page. Choose types, advance time and quiet hours in Reminder preferences. Times here follow the device clock. Browser alerts require permission and an open workspace. Alerts show a count and leave task details inside the app. An open tab tracks delivery separately from another tab. If a board would exceed the storage limit, the notification change is rejected before saving.

### Editing on a small screen

Use Quick Add in the bottom navigation. The editor follows the visible height and lets you scroll to the primary action when the keyboard leaves very little space. Escape or Close cancels the draft. On desktop, use Expand editor for a wider panel or set an exact width under Insights → Appearance. The setting belongs to this workspace. Returning to the original appearance also resets the editor to 455 pixels.

### Session checks before local data

Every connected deployment must support the session check in session_controls.sql before planner access. Install and test the complete migration sequence in BLOCKERS.md on isolated staging first. Set VITE_WORKSPACE_MFA=enabled for the matching account controls and alerts. Omitting this flag no longer skips the server check. Only the intercepted local browser fixture can run without it.

The browser closes an idle workspace after seven days without a pointer or keyboard action. Returning to a sleeping tab triggers another check. Use **Return to sign in** and verify the same account to recover an existing draft. Local expiry removes that account's cached credentials from accessible browser storage. It cannot confirm server-side revocation offline. Unsynced drafts remain on the device until a successful save. Use a trusted browser profile.

### Measuring Home

Use the [Home measurement steps](EVIDENCE.md#checkpoint-20) to check both Lighthouse profiles with 50 fake tasks. These local measurements are separate from sign-in page results. The daily planner and quick tour load when opened, and integrations load calendar import code only where needed.

### Ticket deadline rules

Open **My modules** and select **Service desk**. If it is hidden, expand **Customize modules** and enable Service desk or add the **IT employee** preset. Under **Ticket SLA rules**, set a default in hours or leave it blank. Add overrides in whole minutes for the priorities and severities you use. Select **Save SLA rules**. Blank overrides are ignored. The shortest matching override takes precedence over the default.

The clock runs through nights and weekends. A manual deadline takes precedence. New deadlines are stored as instants and shown in the current device's time zone. Existing local dates retain their original clock format. Changing a rule, resolving and reopening a ticket leave existing deadlines alone. An automatic deadline on a copy starts from the copy's creation time. The Service desk shows age, time remaining or overdue, escalation status and previous deadlines. These are private workspace reminders. No external help desk is notified.

### Recent sign-ins

On an isolated installation with the session proposal, choose **Security Center** and expand **Recent sign-ins**. Review the time, MFA indicator and session state. Select **Refresh sign-in history** to check again. To stop another active session from using Veylo cloud services, select **Block access** beside it in the active sessions list. Review your password and authenticator if you see an unfamiliar sign-in.

The history covers up to 20 sign-ins from the past 30 days that passed a Veylo session check. It cannot show failed attempts or reconstruct older sign-ins. A session missing from the provider's session table appears as ended. Blocking prevents further Veylo cloud requests. Previously saved offline copies can remain on that device.

### If a page cannot open

Check your connection. If your changes are saved, use **Reload to try again**. Otherwise, back up your changes before reloading or leaving. When the comparison tool cannot load, the draft review can still download the device copy and any available cloud copy separately. Store both privately. A comparison failure leaves the merge disabled.
