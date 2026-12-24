# Veylo

Veylo task planner with Supabase authentication

This independent Vite build uses the Veylo planner interface and a dedicated Supabase backend. It does not access the private hosted edition, import its records or require any existing repository. New accounts see sample data that can be cleared from workspace settings.

## Development

Use Node 22.13 or later. Run `npm ci`, `npm test`, `npm run build`, then `npm run dev -- --port 3000`. The tests run in an isolated PostgreSQL engine and do not touch the live service. Vite serves the compiled web app from dist. Copy .env.example to .env.local and fill in the Supabase project URL and browser publishable key. Keep it out of Git. No service-role key is required.

## Authentication

The project already has the SQL migration in supabase/migrations. Do not replay it. For a different empty project, apply it once and configure the variables in .env.example. Email verification and recovery use PKCE. Open links in the same browser that requested them. Add the frontend origin with a trailing slash and its /?flow=reset URL to Supabase Authentication URL Configuration. Set the Site URL to the final frontend origin before testing outbound email. Use http://localhost:3000/ during development.

Enable Google in Supabase with the dedicated OAuth client and configure its authorized redirect URI as https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback. The app detects Google's enabled status when it loads. Never add the Google client secret to the frontend.

## Release checks

Before production, verify signup, email confirmation, login, reset, provider return paths, logout, account switching and cloud reloads in two browsers. Use the Vite preset and set the two VITE_ variables for builds. The previous private site remains separate. Local drafts are keyed by user and retained after sync failures. On shared devices sign out and clear browser data after confirming sync.
