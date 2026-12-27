# Veylo 4.1

Based on V4 (28127f7). The v4 branch is the rollback reference.

- Added optional personal details, private profile preferences, local birthday greetings, Home, widget ordering, quick capture and a single removable example outside the task list.
- Added mobile cards, bottom controls, touch swaps, custom dropdowns, week and month ranges, personal spaces, layouts, focus history, daily review and in-app reminders.
- Preserved the existing owner-scoped JSON workspace and revision checks. No record backfill. Reset copied subtasks, batch yesterday’s copy, and keep example dismissal outside undo.
- Added install metadata, a network-only app with a generic offline fallback, security headers and data export. Updated Vite to 8.4.6.
- Self-deletion requires explicit approval of the separate SQL migration and fresh authentication. Third-party tools remain external links and drafts.

## 4.1 launch hardening

- Require verified active sessions for workspace access. Validate writes, revisions and avatar data on the server.
- Added browser cooldowns, optional Turnstile, safer error messages, idle timeout and response headers.
- Added weekly dependency checks, credential scanning and an isolated workspace recovery drill.

## Profession workspaces

Profile previews profession-specific navigation and editable category suggestions. Suggestions require an explicit save and never reclassify existing work. The IT workspace pins Tickets with open, critical, unassigned and resolved filters. Done tickets count as resolved. Other professions retain access to existing tickets. New daily tasks use the profession's suggested space unless explicitly overridden. Run the browser suite again with ROLE_TEST=1 to exercise this flow.

## 4.2 · Responsive workspaces

- Added profession shortcuts, suggested categories and a dedicated IT ticket queue. Sign-in and sign-up now require an explicit terms checkbox for email and Google.
- The planner listens for viewport changes and preserves the user's separate card and spreadsheet preferences. Wide landscape phones use compact navigation. Narrow controls wrap, form fields have larger text, and dialogs fit the dynamic viewport.
- Replaced the tilted sample task styling with a flat editable form. No database migration is needed.

## 4.3 · Mixed professions

- Combine student, IT, non-IT, freelance, professional and personal presets. Change the primary role, edit the heading, override individual sidebar shortcuts and filter suggested and saved categories.
- Optional Microsoft Teams setup in Profile with organizational sign-in and a read-only joined-teams list. No message sending or background sync.

## 4.4 · Owner Control Center (preview)

- Single database-pinned owner identity, live authenticated session and TOTP MFA required for privileged RPCs. No role assignment from browser metadata; no owner access to other users' workspace contents.
- Account directory, reversible cloud workspace suspension, real aggregate account counts, two UI visibility flags, read-only maintenance, plain-text announcements and append-only application audit history.
- Additive database migration, default switches preserve existing behavior. Admin actions on the shared Supabase backend affect existing users even when the UI is a preview. No production promotion.

### 4.4 workspace permissions

Replaced table-wide workspace reads with an explicit allowlist of owner, revision and board. Only board can be inserted. Updates remain limited to board and the next revision. Tests cover denial of new private columns for regular users and the elevated application owner. Tasks, profile and settings remain together in the user's private board document.

## V4.5
Review and import tasks from CSV, basic ICS and JSON. Export CSV, ICS and JSON. Microsoft and Google first-page read adapters require live consent testing. No background sync, write-back, full workspace restore or recurring ICS expansion.

## V4.6
Local task parsing, priority scheduling, locks and manual carry-forward. Daytime work windows only. AI provider, usage controls, summaries and generative suggestions deferred. No model gets user data.

## V4.7
Optional task-backed modules, custom lists, profession presets, GPA, attendance, amount and hours totals, service desk SLA and last 20 form edits. These are personal trackers. No attachment storage, shared collaboration, dedicated billing or isolated multi-workspace databases.

## V4.8
Isolated SQL proposal for three restricted MFA-protected seats, account counts and notices. Security Center checks service availability. No grants or live migration. General login MFA, passkeys, recovery, login alerts and individual session revocation remain open.

## V4.9
Preview includes command search, widget width and drag controls, timer recovery within a tab, full-screen focus, rolling period analytics, notices, month navigation and optional palettes. Remaining: push delivery, recurring calendar editing, named dashboard layouts, full offline reconciliation, comprehensive accessibility and performance measurement. Requires security proposal review and provider testing before release.
- Added saved Home configurations, break timer, stopwatch, optional staged login assurance and a disabled-by-default AI endpoint with isolated quota tests.

## Unreleased V4.9 stabilization

- Isolate the client and AI route from production in development and previews.
- Stage session access controls, versioned terms receipts, per-account AI metering and MFA checks. Add password and email controls.
- Expand isolated permission, recovery and browser coverage. Track release evidence separately from feature claims.

- Correct Graph /me endpoints. Review imported changes and cancellations, preserve unchanged records, and retain recent import counts.
- Support bounded calendar recurrence in a worker, print-friendly task lists, reviewed workspace restore and merge of independent draft edits.

- Add dependency-aware planning for overnight and multi-day work, deadline parsing, skip controls, editable suggestions and review before applying.
- Stage isolated personal workspaces. Add profession and sidebar controls, ticket activity, semester averages, attendance targets, habits, invoice printing and linked payment balances.
- Select file inputs by their accessible names and test the new restore dialog separately.

- Add a timeline, priority matrix, saved filters, frozen desktop fields, calendar overlays, repeat editing and local reminders with quiet hours.
- Include task-linked focus measures, session goals, optional local noise, theme contrast and sizing. Load the auth client on interaction or when a session or callback needs it.
- Add staged private image storage for tickets and extend the isolated restoration check to account for ownership of additional workspaces and images. Reject invalid optional backup sections.

- Let users choose individual calendars and task lists for one-time reads, and move a source's imported work to Archive without affecting external accounts.
- Preview local project steps and priority changes. Display actual free windows alongside timed commitments. Check conflicts before propagating a recurring edit.
- Add in-session shortcuts to recent workspaces, monthly progress, dated overdue counts and notification action history. Report missing observations instead of extrapolating.

- Stage five additional restricted permissions, separate submitted support and issue queues, scoped administrative activity, session recognition and in-app sign-in review. No hosted access changes.
- Add configurable grade weighting, timetables with conflict indicators, billing drafts from time entries, project metrics, objective progress and local approval history.
- Add automated checks for register IDs, all 25 acceptance widths, referenced test paths and count drift.

## V4.9 stabilization · checkpoint 7

- Added provider details, status, consent management links and separate saved import windows for Google and Outlook. Reject unreliable event clocks. Keep unknown provider data out of the workspace.
- Added an opt-in calendar creation flow for one timed task at a time with separate consent, preview, confirmation, duplicate protection and private attempt history. Production builds cannot enable this experimental path. Live service verification is outstanding.

## V4.9 stabilization · checkpoint 8

- Added limits and aggregate request counts for the verified owner. Hardened the text assistant with origin checks, stricter request validation, bounded responses and explicit consent renewal on edits.
- Added monthly revenue and expense statements with separate currency totals. Added optional archive review periods with selected cleanup, cancellation and stale-record protection.
- Added an isolated transaction rehearsal covering the eight proposals, a preflight for legacy data, and validation for invalid task IDs, group links and prerequisites.
- Fixed recovery of large valid workspace backups by checking their normalized database size. Retained the server's existing 2 MB limit.

## V4.9 stabilization · checkpoint 9

- Added staged passkeys, connected application review and consent revocation. Preserved terms, CAPTCHA when configured and MFA checks.
- Restricted third-party OAuth clients in the proposed session policy. Added separate owner switches, revision checks and audit records for new Google and Outlook event requests.
- Added a Chromium virtual authenticator exercise with a local verifier. No external accounts or production settings changed.

## V4.9 stabilization · checkpoint 10

- Removed navigation, private search results and global shortcuts from hidden Home. Added arrow navigation in command search.
- Added exact keyboard swaps, assistive activation, focus retention, cancellation and spoken position changes. Cleared pending holds on view changes.
- Fixed narrow sign-in wrapping. Extended release-branch CI with provider simulations, virtual passkeys, the full layout suite, touch profiles, exact priority swaps and larger text checks.

## V4.9 stabilization · checkpoint 11

- Added review of conflicting titles, other fields, additions, deletions and ordering. The conditional save keeps the draft until the server accepts the reviewed revision.
- Protected drafts against stale acknowledgments and interleaved changes in another tab. Added warnings and export options for limited storage.
- Required a current session check before opening the staged MFA workspace and rechecked it after focus, reconnect and session changes. Added denial, retry and offline regression coverage.
- Distinguished implemented items awaiting verification from partial requirements and expanded the status counts.

## V4.9 stabilization · checkpoint 12

- Added reviewed one-way task refresh for Google Tasks, Microsoft To Do and Planner. Supported separate Google scheduled dates and deadlines, a modified-since date, reported removals, completion and reopening.
- Added per-field conflict decisions, retained independent local edits and blocked ambiguous links. New copies and local recurrences no longer inherit the provider identity.
- Validated provider history during restore and changed import-size checks to the normalized database byte limit.

## V4.9 stabilization · checkpoint 13

- Limited large list rendering to visible rows and a buffer, keeping active edits and drag sources mounted. Added accessible position information, full rendering for print and a user-controlled full-list option.
- Grouped filtered work in one pass, indexed bulk selections, delayed filtering while typing and stopped building hidden command results.
- Replaced quadratic position menus on long dates with paged spreadsheet and card views. Preserved full-date numbering and keyboard exchanges.
- Added a deterministic mixed-height list test and a 1,900-task interaction scenario to release CI.

## V4.9 stabilization · checkpoint 14

- Added optional task updates with separate authorization for Google Tasks, Microsoft To Do and Planner in isolated builds. Standard imports keep their existing read permissions.
- Added a fresh comparison of linked tasks, field selection, final confirmation, short review lifetime, provider version checks and read-back validation. Duplicate links, changed snapshots and missing versions stop the update.
- Added application and provider simulations for cancelled, stale, denied and uncertain updates. No unattended write or live configuration was enabled.

## V4.9 stabilization · checkpoint 15

- Added an opt-in server authorization path for Google Tasks, Microsoft To Do and Planner with PKCE, session-bound state, separate callbacks, narrow read permissions and encrypted grant rotation.
- Added a ninth staging proposal with server-only access, versioned updates, check intervals, expiry and removal. Rehearsed the combined proposal set in an isolated database.
- Added manual and timed checks with review before import, cancellation, disconnect and optional Google revocation. The selected integration must remain open.
- Added role and account tests, server request simulations and a Chromium authorization callback exercise under the existing virtual MFA flow.

## V4.9 stabilization · checkpoint 16

- Added configurable work time zones, a protected daily break that can fall after midnight, and optional workload balancing for multi-day plans. The preview avoids skipped or ambiguous shift boundaries.
- Kept task times and deadlines in the device's local time. Added planning and restore validation, SLA constraints, overdue critical ticket filtering and a required-name review for untitled requests.
- Restored keyboard focus as soon as a swap replaces the position input in a large daily plan.

## V4.9 stabilization · checkpoint 17

- Separated scheduled dates, deadlines and ticket SLA times. Combined reminders for the same event and respected per-type switches.
- Paged the inbox and removed a 1,000-item read limit. Snoozed items return unread after an hour. History keeps up to 100 actions without titles.
- Limited desktop alerts to permissioned browsers, grouped them by count, and guarded against retry duplicates when tab storage fills. Checked reminder settings on restore and the board size before saving reminder actions.

## V4.9 stabilization · checkpoint 18

- Anchored the mobile workspace editor to the visible viewport, kept active fields in view during keyboard resize and rotation, and placed the main action near the bottom. Very short screens use ordinary scrolling.
- Added a named editor dialog, keyboard-accessible desktop width controls, a workspace-specific width preference and reset. Reject invalid font, sidebar and editor dimensions during backup restore.

## V4.9 stabilization · checkpoint 19

- Made workspace session verification independent of the optional MFA interface flag for connected deployments. The local test fixture is narrowly identified.
- Rechecked idle workspaces when restored from sleep, on visibility or focus changes, and on interaction. Removed matching browser credentials on expiry and retained unsynced drafts. Added fresh sign-in and cross-account regression checks.
- Added a CI run of the isolated preview configuration with the optional MFA flag omitted.

## V4.9 stabilization · checkpoint 20

- Started returning-session downloads in parallel and removed a duplicate initial control request. Moved the daily view, tour and ICS parser off the initial Home download. Added a retry action if the main application cannot be downloaded.
- Corrected widget action names for voice and screen-reader access. Added a reproducible Lighthouse test for Home with synthetic tasks and regression checks for both width states.

## V4.9 stabilization · checkpoint 21

- Added per-workspace priority and severity overrides to the Service desk, with a visible fallback, manual adjustments and deadline history. Preserved the original deadline on reopen.
- Fixed a reminder collision when two events occur an hour apart in a repeated local minute. New SLA reminder identifiers follow the absolute deadline across time zones.
- Added restore checks and a staging integrity proposal for rule values. Covered invalid settings, time changes and the ticket lifecycle in automated tests.

## V4.9 stabilization · checkpoint 22

- Added on-demand sign-in history to Security Center. The proposed private table keeps a single record per verified session, including whether MFA was verified. It can distinguish a blocked session from one that ended.
- Added an account-scoped history read and a separate database maintenance routine for old receipts. Neither has been installed on hosted systems.
- Moved the session settings interface out of the initial planner download. Kept sign-in alerts available in the workspace.

## V4.9 stabilization · checkpoint 23

- Moved Profile, Teams and draft comparison code out of the initial Home download. Kept the draft export and size limit checks immediately available. Teams setup now waits for Profile and moves focus to the application ID.
- Added a loading heading and error recovery around each deferred planner screen. Suppressed the reload action when the board has pending changes. If comparison code is unavailable, retain both versions and allow separate downloads without enabling a merge.

## Stabilization checkpoint 24

Preserved the current planner screen through session renewal after a slow initial download. Switching accounts still creates a fresh workspace view.

- Adjusted WebKit timing in the renewal test without removing any saved-data assertions.

## Stabilization checkpoint 25

Recheck access after reconnects that overlap an earlier session request. A denied session closes the workspace while retaining its draft.

## Stabilization checkpoint 26

Preserve the readable device draft when its comparison base is damaged. Invalidate a changed base before replacing the draft so a failed storage operation cannot attach an unrelated prior base to new data.

## Stabilization checkpoint 27

Recover the focus countdown from its absolute deadline after refresh or timer throttling. Keep the linked task fixed during a running or paused session. Ignore malformed timer receipts, avoid recording the same completed timer twice after reload, and report when timer storage is unavailable.

The break timer and stopwatch also keep their elapsed time in the current workspace tab across view changes and refreshes. They never add to focus history.

## Stabilization checkpoint 28

- Desktop reminder clicks open a fixed Insights destination without putting task names, account details or redirect URLs in notification data. Authentication remains required; the original planner and unsaved editor are not navigated by the application.
- Supported browsers serialize delivery and shared receipt updates across same-origin tabs for the same workspace. Migrate existing tab-local receipts and prune expired records on enabled checks. Keep legacy per-tab behavior when Web Locks are unavailable.
