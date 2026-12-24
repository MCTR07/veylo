# Veylo 4.1 launch checks

Scope covers the repository, release bundle and available Supabase and Vercel controls. These are engineering checks, not a penetration test or a guarantee. No production records were removed. No credentials are needed to read this report.

| CheckVibe item | Result and remaining action |
|---|---|
| 1, 4, 5. RLS, authentication, ownership | The single public table veylo_workspaces has read_own, write_own, create_own and active_reader. An active verified session is required. Restricted column grants and the guard_workspace trigger protect writes. Deletion requires the caller's own recent session and explicit confirmation. A privileged function remains intentionally callable by authenticated users. |
| 2, 3, 9, 25. Secrets | The client uses the project URL and public Supabase publishable key. Only the example environment file is tracked. Run python scripts/check-secrets.py after building and fetching history. No matching private credential was found. Pattern matching cannot establish that no credential was ever exposed. |
| 6, 7, 8. Checkout, webhooks, storage | No checkout, incoming webhook or storage bucket. |
| 10. Limits | Hosted Auth limits plus a local five-attempt cooldown per form in 15 minutes. Successful password login resets the local counter. Browser state is bypassable. Exact distributed IP and email quotas require additional provider controls. |
| 11–15. Credentials and admins | Passwords are handled by Supabase. No app admin panel, role assignment or admin API. Profile data grants no authority. No flagged admin or test login in aggregate check. No provider administrator MFA verification. Enable MFA separately on infrastructure accounts. |
| 16–18. Validation, escaping and SQL | Server checks workspace size, core shapes, revision, profile, photo, category and task constraints. Flexible custom fields are not individually schema-validated. React text rendering and parameterized PostgREST operations. |
| 19–20. Network | Static app without cookie-authenticated routes. Supabase controls CORS on its API. Bearer authorization and RLS are enforced independently. Vercel headers include HSTS, DENY, nosniff, no-referrer, CSP and Permissions Policy. |
| 21–22. Sessions | Browser SDK storage is readable by JavaScript. No HttpOnly token broker. Seven-day browser inactivity check and global logout on password reset. Configure a 1,800-second email OTP expiry and provider-enforced inactivity timeout where supported. Verify reset and reauthentication using an owned account. |
| 23–24. Verification and bots | Email auto-confirm is off. Turnstile support is dormant unless VITE_TURNSTILE_SITE_KEY is supplied. Configure the hostname and public key, test the widget, then enable matching server verification in Supabase Auth. Never ship a secret key. Verify sign-in, signup and recovery before relying on it. Enable leaked password protection if available. |
| 26–28. Errors | Production Vite build, no debug endpoints, no raw auth errors displayed, no application logging of tokens. Third-party log retention and redaction are separate provider settings. |
| 29. Photos | Input limited to PNG, JPEG or WebP under 5 MB. Re-encoded to a 128-pixel JPEG. Database checks data URL, byte markers and size. No public filenames. |
| 30–32. AI and agents | No AI endpoint, metered model or in-app agent. Development access is separate. No new privileged database agent or production credential created. Use isolated test databases for coding agents. |
| 33. Dependencies | Weekly npm and Actions Dependabot configuration. Run npm audit and npm test before each deployment. |
| 34. Recovery | Synthetic drill only. Confirm daily backups and at least seven days of retention with the project owner. No live backup was exported. |
| 35. Administrative audit | No application administrator mutations. Supabase, Vercel and GitHub retain their own control-plane records. No independent append-only log of those platforms is configured. |

## Workspace recovery drill

Use an isolated trusted host with Node 24, npm ci and psql. Configure PGHOST, PGDATABASE, PGUSER, a trusted root certificate and a protected password file for a dedicated read-only backup connection with permission to see all workspaces. Point VEYLO_BACKUPS to a private encrypted directory outside Git. The script never connects to a production write target. It stores sensitive workspace JSON, so protect the entire volume. Schedule snapshot daily and verify against the latest snapshot. Retain at least seven days using protected storage lifecycle rules.

- node scripts/recovery.mjs self-test uses only synthetic data.
- node scripts/recovery.mjs snapshot reads workspace records, validates a temporary restore and saves a dated snapshot.
- node scripts/recovery.mjs verify loads the newest snapshot into an empty in-memory PostgreSQL instance and compares its count with the live read-only source. Investigate changes since backup time before interpreting a mismatch.

This supplements provider backups. It does not restore Auth, secrets, schema, policies or provider configuration.
