# Veylo preview checkpoints
Rollback reference: production V4.4 at 166286da10692855522eddfff59be04b21954eb2. No production migration or promotion authorized. Local build and tests per checkpoint, browser mocks in CI. Never put account IDs, secrets or backups in source.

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
