# Founder 0.5 release runbook

## Staging

1. Select one long-running Node 24 process with a private writable persistent volume. [DEPLOYMENT.md](DEPLOYMENT.md) includes Docker commands. SQLite, sessions, rate limits and workers depend on this design. Avoid multiple replicas, ephemeral filesystems and static-only hosts.
2. Create a separate staging Supabase project or use an isolated existing staging environment. Review and apply supabase/schema.sql. Confirm row access with two accounts, email confirmation, callback URLs and delivery. Put the three Supabase settings and one JSON-compatible provider in the server secret store. Enable only providers allowed to receive project data.
3. Set NODE_ENV=production, PUBLIC_ORIGIN to the exact public HTTPS origin, DB_PATH to a writable persistent file such as /data/yuktam.sqlite, and ENABLE_DOCKER_LAB=no. Preserve Host and restrict direct access to the internal port. Only set TRUST_PROXY=yes if a trusted proxy overwrites X-Real-IP. Set request limits and TLS at the edge.
4. Set BETA_EMAILS to a comma-separated pilot list to limit application sign-in. Also restrict signup at Supabase. Set ADMIN_USER_IDS to authorized Supabase user UUIDs for the service overview. Leave empty to disable the dashboard.
5. Run `npm run build` and `npm test` from the source. In the host environment run `npm run doctor`, `npm run preflight` and `npm run check:connections`. Preflight checks configuration and filesystem permissions. The connection check reads named model catalogs, auth settings and table availability. Neither proves generation works. Run [the staging exercise](VERIFICATION.md).
6. Check /health for liveness and /ready for a local database query and model configuration. Alert on failures, storage, sync errors, provider usage and cost. Run one worker per account and up to eight in parallel. Account quotas are 3 starts daily or 30 with an active paid cycle. MAX_DAILY_RUNS defaults to 100 account starts across the service. Limits reset at UTC midnight. A full plan can use 36 model attempts, including retries and builds. Set independent provider budgets.

## Billing

Leave all Razorpay values blank to disable checkout. Staging uses BILLING_MODE=test and ENABLE_LIVE_BILLING=no. Configure test key ID, key secret, plan ID and webhook secret together with Supabase. Use a monthly test plan and HTTPS /api/billing/webhook for subscription events including activation, charges, failed renewals, cancellation, halting and completion. Verify signatures, duplicate delivery, interrupted checkout, refresh, cancellation and expiration in staging.

For a paid launch, get operator approval of pricing, support, refunds, privacy and terms first. Use a separate production database and credentials. Set BILLING_MODE=live and ENABLE_LIVE_BILLING=yes only when ready. Set MONTHLY_PRICE_PAISE to the exact monthly INR amount in paise and BILLING_TERMS_URL to the published HTTPS policy. The server checks the plan amount, currency and monthly interval before creating checkout. The subscription requests 12 cycles. Cancellation ends access immediately. A lost creation response can leave state reconcile. Stop retries and match the owner in the provider dashboard to the stored record before operator repair. Never delete an unresolved charge record to retry.

## Data and recovery

SQLite holds plaintext project data, usage and subscription mappings. Restrict and encrypt the volume. Use `npm run backup -- /private/backup-directory` to create an integrity-checked SQLite snapshot. The default folder is backups beside the database. Keep encrypted copies off-host, set retention and back up Supabase separately. Do not expose snapshots through studio/. Sessions expire on restart.

Before an upgrade, drain traffic, stop new jobs, take a verified snapshot and keep the previous image. Rehearse recovery by restoring the snapshot to a new empty directory on an isolated host. Point DB_PATH to that file, use compatible software and isolated services, and verify owners, pending approvals and quotas. Never mix in stale WAL files. Before restoring service, reconcile deletions and payment events since the snapshot. Backups and cloud records can diverge.

## Release decision

Keep public access and live payments off until staging passes. Confirm rights for the supplied media and template, publish operator identity, support and data policies, implement the agreed account recovery and deletion process, and review security and load results. Record the tested commit, environment and rollback owner.
