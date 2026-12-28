# BFA League

iPhone and Android app for the BFA golf league. Expo (SDK 58, Expo Router, TypeScript) with Supabase.

- `src/app` screens, `src/lib` data, golf rules and shared controls
- `supabase/migrations` the live database, in order. League rules are enforced there, not in the app
- `supabase/tests` database checks, run against a local Postgres
- Sign-in emails must include `{{ .Token }}` in both the Confirm signup and Magic link templates
