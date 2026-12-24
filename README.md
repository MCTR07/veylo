# Veylo

Veylo task planner with Supabase authentication

This independent Vite build uses the Veylo planner interface and a dedicated Supabase backend. It does not access the private hosted edition, import its records or require any existing repository. V4 opens on an empty daily planner with a skippable tour. Matching legacy sample rows are moved out of the active board on load. Workspace settings can restore them. Rows changed only by date may also match, so the originals are retained. No bulk database changes are required.

## Development

Use Node 22.13 or later. Run `npm ci`, `npm test`, `npm run build`, then `npm run dev -- --port 3000`. The tests run in an isolated PostgreSQL engine and do not touch the live service. Vite serves the compiled web app from dist. Copy .env.example to .env.local and fill in the Supabase project URL and browser publishable key. Keep it out of Git. No service-role key is required.

## Authentication

The project already has the SQL migration in supabase/migrations. Do not replay it. For a different empty project, apply it once and configure the variables in .env.example. Email verification and recovery use PKCE. Open links in the same browser that requested them. Add the frontend origin with a trailing slash and its /?flow=reset URL to Supabase Authentication URL Configuration. Set the Site URL to the final frontend origin before testing outbound email. Use http://localhost:3000/ during development.

Enable Google in Supabase with the dedicated OAuth client and configure its authorized redirect URI as https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback. The app detects Google's enabled status when it loads. Never add the Google client secret to the frontend.

## Release checks

Before production, verify signup, email confirmation, login, reset, provider return paths, logout, account switching and cloud reloads in two browsers. Use the Vite preset and set the two VITE_ variables for builds. The previous private site remains separate. Local drafts are keyed by user and retained after sync failures. On shared devices sign out and clear browser data after confirming sync.

## V4 daily workflow

Use the # selector to trade two ranks within a day. Range starts with five days and supports an inclusive end date up to 366 days. Tools saves date selections, adds optional template columns, moves unfinished tasks and exports a CSV. The calendar and message shortcuts open drafts and do not perform background synchronization. Never share private tasks without checking the selected dates. Large selections may exceed destination URL limits.

Use Node 24 for the test runner's native TypeScript support.
