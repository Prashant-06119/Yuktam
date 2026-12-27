# Yuktam on Vercel

This deployment uses build-web.js for the site and api/dispatch.js for the backend. The Docker deployment in RELEASE.md is an alternative. Vercel never uses a local SQLite file to store accounts, subscriptions or project data.

## Connect a private beta

1. In your Yuktam Supabase project, review and run [schema.sql](supabase/schema.sql), then [serverless.sql](supabase/serverless.sql). If schema.sql is already installed with the original permissions, only the second file is required. Enable email confirmation and set the Auth site URL to the public site. Configure rate limits on Auth and at the edge.
2. In Vercel → yuktam → Settings → Environment Variables, scope settings to Production. Add SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY. Set BETA_EMAILS to your email for the pilot. Restrict Supabase signup as well. Set NVIDIA_API_KEY and NVIDIA_MODEL to a valid pair with JSON chat support. Other supported pairs use the GEMINI, GROQ or OPENROUTER prefixes. Optional TAVILY_API_KEY enables search. Use Secret or Sensitive for private keys. Never prefix them with public client variable names.
3. Set MAX_DAILY_RUNS to a small site-wide UTC cap, initially 3 for a solo test. Configure separate spending limits at each vendor. An AI run uses up to 12 calls for Quick plan or 36 for Workforce. Only enable providers allowed to see your data. Set ADMIN_USER_IDS to authorized Supabase user UUIDs for aggregate daily stats.
4. Redeploy the exact tested founder-saas-rc commit to Production. A push to this branch normally builds a preview. Keep production secrets out of unrelated previews. Check /health and /ready. A 503 on /ready means hosted AI prerequisites are missing. Readiness checks table visibility and configuration, not successful sign-in or inference.
5. Use /signup and /login, then /workforce. Keep the page open. Each POST claims a saved revision, performs one role and checkpoints the result. Reopen an interrupted project in /dashboard. A claim that times out can take up to three minutes to become retryable. In-flight calls may still incur costs after a cancellation. Review the first five roles and confirm before the next seven and automatic MVP compilation. A generated product is a private browser-local prototype; review it before sharing. Review access with two accounts before widening the beta.

## Sandbox only

Use a separate staging Supabase project for payments. Vercel checkout requires a nonempty BETA_EMAILS list, BILLING_MODE=test and all four RAZORPAY variables from .env.example with a test key. Set the test webhook to /api/billing/webhook and verify signed raw delivery and plan refresh. Sandbox accounts with an active test cycle can consume real model quota. The sandbox tests use simulated vendors. No live charges are supported on the Vercel adapter. Complete the full vendor, backup, privacy, hosting eligibility and legal reviews before commercial launch.

## Recovery

Use Supabase database backups for this deployment. Verify account isolation and restore against an isolated copy. Guest mode stores up to 30 drafts per browser and relies on local exports for backup. To roll back, redeploy a previously verified commit and keep the database compatible. Never restore deleted user data without reconciling later deletions.

## Hosted products and bounded background jobs

Apply supabase/products.sql, supabase/feedback.sql and supabase/background.sql after the original schema and quotas. Publish through the Founder release dialog only after reviewing public copy. Customer workspaces use a separate HttpOnly session and the same Supabase identity service. Configure email confirmation, Auth Site URL and appropriate Auth/edge rate limits. The public product page is a shared Yuktam-hosted URL; it does not provision a separate Vercel project. Review abuse, backup, account deletion and privacy requirements before opening to customers.

For background work, configure a random 32-byte hex WORKER_SECRET in Vercel Production as Secret, then store the same value in Supabase Vault as yuktam_worker. Apply supabase/schedule.sql after the deployment. The cron selects opted-in jobs created in the last 24 hours and makes no request while idle. Each HTTP dispatch is HMAC-signed for a single job revision and expires in two minutes; the reusable secret never enters the HTTP queue. A compare-and-swap lease prevents parallel browser/worker execution and persists call reservations. Review pauses are respected. If a request times out, it marks the run failed when the lease expires; the user must explicitly retry. Disable the job with the named unschedule command in schedule.sql. Do not enable without vendor quotas.

For hosted pilot validation, exercise two customer accounts, two products, invalid fields, stale revisions, feedback consent, private founder notes and pause/republish. Test the background workflow by closing the tab and reopening at approval. The code tests simulate vendors; real inference and signup require secret configuration.

## Release 0.7

Apply supabase/autolaunch.sql and supabase/growth.sql after the products, feedback and background migrations. The existing signed scheduler selects running jobs and eligible feedback-driven drafts. Automatic publication requires explicit scope approval, validated spec and compiler checks. Growth is separately opt-in: minimum three newly consenting feedback responses, maximum two rounds over 30 days within the original run's 36-call cap. Draft copy changes require review and support rollback. Feedback submitted before the new separate AI consent defaults to excluded. Product-level checkout links are external merchant links, not integrated subscriptions or entitlement checks.

The independent full-stack ZIP uses a checked Node/SQLite template and is distinct from the managed serverless deployment. Its tests exercise real SQLite account isolation and record-transition automations; do not treat it as a fully audited commercial production system.

### Optional Google sign-in (production)
Create a Google Cloud OAuth Web application client, with this authorized redirect URI: `https://npqlddvudjkeyacjxpyw.supabase.co/auth/v1/callback`.
Enable Google in Supabase Authentication → Sign In / Providers with the client ID and secret. Set Supabase Site URL to `https://yuktam-zeta.vercel.app` and allow the exact app callback `https://yuktam-zeta.vercel.app/api/auth/google/callback`. For another custom production hostname set `GOOGLE_OAUTH_ORIGIN` to that HTTPS origin, update Supabase's URL allowlist, then redeploy. Do not put the client secret in client code. The login page checks the provider status; email/password stays available. Google OAuth is not configured by code alone. The callback honors the existing beta allowlist. Run a real sign-in before public launch.
