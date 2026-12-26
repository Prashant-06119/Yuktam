# YUKTAM AI • Website and Founder workspace

Start with **START-HERE.md** for Windows. The server runs on Node 24+ with no npm dependencies. The frontend includes the supplied Framer runtime, fonts, images and motion scripts. The 3D homepage and Founder workspace share the same origin. Start with npm start, then open http://127.0.0.1:4178. Use 127.0.0.1 as shown. Requests with other Host headers are rejected.

## How the uploaded site fits together

The supplied HTML templates are in studio/. The packaged fonts, media and browser modules were split out of the original scripts. Keep studio/js, studio/media, studio/script.js, studio/style.css and studio/bridge.css together. Editable site text lives in the page markup and the hydration dictionary in studio/js/data.mjs. Keep both in sync. The root index.html is the workspace, served at /founder. npm run build rebuilds the optional self-contained offline workspace. The server serves the main site directly.

The blueprint and concept pages pass the idea through same-tab session storage. The workspace consumes that draft once and waits for the founder to confirm their audience, assumptions and execution mode. No project secrets are required for offline tools.

## What runs

- The home page at / contains the supplied animated hero, showreel, blueprint and a direct link to /founder. The original 28 pages are served individually. Visit /projects for 11 concepts, /journal for 12 articles, /about for the roadmap, /contact for a brief form and /privacy for data use. Descriptive aliases such as /concepts/tutorloop redirect to the original page. The ten-role team is a roadmap.
- Offline tools use local matching, a small library of plans, rupee calculations and a template app. Browser storage is local to the device. The offline example uses ₹149, ₹35 and ₹4,000 as hypothetical inputs. ₹114 contribution per user implies 36 customers to cover those fixed costs.
- Model mode uses separate prompts for research, product, pricing, pilot design and copy. Prior outputs become inputs for later roles. The first four roles wait for approval before copy generation. Run the developer separately after the report.
- Search is optional. A shortened idea and audience go to Tavily once per selected run. Excerpts and URLs appear with source IDs. The model may also search supplied notes or compare prices. Reference checks verify ID membership only. Inspect the original evidence yourself.
- The developer asks a model for a typed specification. A restricted compiler generates one standalone three-stage tracker app with search, totals, persistence and HTML export. Invalid specifications can be repaired once. This scope covers task, booking or lead trackers. It does not generate arbitrary full-stack products or publish sites. Landing pages are static drafts without lead collection.
- API calls use OpenAI-compatible chat completions with JSON output. Only enable models that support the requested response format. Configure role priorities in ROUTE_* and optionally PROVIDER_INPUT_RATE and PROVIDER_OUTPUT_RATE in USD per million tokens, replacing PROVIDER with GROQ, NVIDIA, GEMINI, OPENROUTER or OLLAMA. Input and output rate estimates require reported usage. Unknown cost does not imply zero. The custom MODEL_BASE route works if no named routes are active.
- Up to 12 model attempts per run across all roles, fallbacks, retries and builds. Fallback happens on provider call errors. Invalid output may require manual retry. Each configured provider may see the idea, audience, economics, matched sources and prior outputs. Provider timeouts and cancellation may still incur charges. Scope the enabled services and set independent vendor budgets.
- Account mode authenticates using Supabase email/password. Session cookies reference short-lived, in-memory server sessions lasting up to one hour. Sign in again after expiry or restart. Run snapshots sync at review, completion, cancellation and error. Reopen History to restore the most recent 30 runs on another device against the same server. Retry unsynced runs using Refresh cloud sync. Offline drafts remain device-local. Avoid shared computers.
- Per-owner access is checked in the server. Supabase service credentials have privileged access, so keep them secret. The SQL grants users read-only access to their own rows. The API applies the authenticated owner to every write. The local database holds plaintext cached results, usage limits and test billing state. Keep it private, backed up and on a single persistent host. Deleting a run in History removes the cloud copy and local record on this server. Exported files, backups and other independently deployed servers require separate handling.

## Local Code Lab

This optional operation generates **one pure JavaScript function and at least three model-proposed cases** for a completed AI report. The user starts it explicitly. It runs checks in a disposable Docker container, sends failed checks for one repair and offers the resulting source as text. It does not modify a repository. Model-proposed tests cannot establish complete correctness. Inspect code before using it.

Use a trusted personal development machine with a current isolated Docker setup. Do not expose the lab over a network. Keep ENABLE_DOCKER_LAB=no if the Docker engine is unavailable or untrusted. For local tests only, start Docker Desktop with Linux containers and run these commands.

    docker info
    docker pull node:24-alpine
    node docker-check.js

After a successful check, set ENABLE_DOCKER_LAB=yes and restart. Choose **Generate & test JS feature**. The runner has a fixed image name, non-root user, time, CPU, process and memory limits, no network and no host mounts. It expects a local image and will not pull at execution. Container isolation has residual risk. No Docker socket belongs in a hosted web service. The lab is disabled when PUBLIC_ORIGIN is set.

## Razorpay sandbox

1. Enable Supabase first. Create a test subscription plan. Use a short test interval you understand. The generated subscription requests 12 cycles. Review the hosted page before confirming.
2. Provide RAZORPAY_KEY_ID beginning with rzp_test_, RAZORPAY_KEY_SECRET, RAZORPAY_PLAN_ID and RAZORPAY_WEBHOOK_SECRET. Leave all four blank to disable billing. Never put a live key here.
3. Configure subscription events at the HTTPS path /api/billing/webhook, including activation, charge, cancellation, halt and completion. Signatures use the raw request body. The server fetches current subscription state before updating access and records event IDs to handle duplicates.
4. Open My account, create a test checkout and use the returned link. Refresh plan fetches status directly even if a local webhook is unavailable. The sandbox grants 3 AI runs per UTC day on the free plan and 30 with an active paid test cycle. A new workflow consumes one allowance at start. Retries use the per-run call budget. Cancellation requests immediate termination of the test subscription. The quotas are editable pilot defaults. Real charges, refunds, invoicing and production merchant onboarding are outside this build.
5. If creation timed out and the plan is marked reconcile, inspect the test dashboard for the owner reference in subscription notes before retrying. Avoid duplicate requests. Back up SQLite. Once the provider state is verified, reconcile the owner row in plans with the verified subscription ID and refresh, or remove the pending row only after confirming no subscription was created.

## Verification

Run npm run build after browser changes, then npm test. The application uses Node's built-in test runner. The included integration tests use fixtures for external APIs. See VERIFICATION.md for what was exercised. No accounts or payment credentials are embedded.

## Implementation map

| File | Purpose |
|---|---|
| studio/ | Main site, styles, motion, media, articles and startup concepts |
| web.js | Static routes, caching, security headers, sitemap, video ranges |
| index.html, ui.js, style.css | Founder workspace |
| engine.js, providers.js | Role orchestration, retrieval and inference routing |
| server.js, cloud.js | HTTP, checkpoints, identity, permissions, sync and sandbox billing |
| builder.js, lab.js | App generation and optional Docker lab |
| supabase/schema.sql | Idempotent migration and row policies |
| setup.js, verify-connections.js | Configuration, model catalog and opt-in connectivity checks |
| Dockerfile, .github/workflows/verify.yml | Container build and continuous tests |

Reference documentation for external integration checks

- https://supabase.com/docs/guides/api
- https://docs.tavily.com/documentation/api-reference/endpoint/search
- https://razorpay.com/docs/payments/subscriptions/
- https://razorpay.com/docs/webhooks/validate-test/
