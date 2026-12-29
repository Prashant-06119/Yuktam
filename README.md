# YUKTAM AI | Founder
 
For the Vercel deployment, use [VERCEL.md](VERCEL.md). The single-server instructions below describe the separate Node and Docker option.

Turn a startup idea into a pilot plan, pricing assumptions, a landing page and a small working tracker. This release candidate supports a single persistent Node 24 server. No npm packages are required.

- [Windows quick start](START-HERE.md)
- [Staging and launch gates](RELEASE.md)
- [Verification guide](VERIFICATION.md)

Run `npm start` and open http://127.0.0.1:4178. The local server checks this exact host. Use the homepage to describe the customer problem, then confirm your audience and costs in Founder. No keys are needed to try the offline example. Run `npm run build` after editing the workspace to regenerate YUKTAM-Founder.html for offline use.

## Website and workspace

The new homepage at / uses studio/home.html, home.css and home.js. The original animated experience remains at /studio. Keep studio/js, studio/media, studio/script.js, studio/style.css and studio/bridge.css together. The original Studio has a hydration dictionary in studio/js/data.mjs. Update both markup and that dictionary when editing its copy. /projects, /journal, /about and /privacy contain examples, articles, the role list and data use.

The homepage transfers the idea through session storage in the same tab. /founder and /workforce open the same workspace. A quick plan covers research, product, pricing, launch and copy. Review the first four outputs before generating copy. The 12-role workflow requires a model and pauses after the product scope. Approval unlocks design, engineering, QA, security, operations, marketing and growth plans. These roles prepare recommendations. Deployment and outreach remain manual.

## Capabilities and limits

- Offline tools use local matching, a small library of plans, rupee calculations and a template app. Browser storage is local to the device. The offline example uses ₹149, ₹35 and ₹4,000 as hypothetical inputs. ₹114 contribution per user implies 36 customers to cover those fixed costs.
- Search is optional. A shortened idea and audience go to Tavily once per selected run. Excerpts and URLs appear with source IDs. The model may also search supplied notes or compare prices. Reference checks verify ID membership only. Inspect the original evidence yourself.
- The developer asks a model for a typed specification. A restricted compiler generates one standalone three-stage tracker app with search, totals, persistence and HTML export. Invalid specifications can be repaired once. This scope covers task, booking or lead trackers. It does not generate arbitrary full-stack products or publish sites. Landing pages are static drafts without lead collection.
- API calls use OpenAI-compatible chat completions with JSON output. Only enable models that support the requested response format. Configure role priorities in ROUTE_* and optionally PROVIDER_INPUT_RATE and PROVIDER_OUTPUT_RATE in USD per million tokens, replacing PROVIDER with GROQ, NVIDIA, GEMINI, OPENROUTER or OLLAMA. Input and output rate estimates require reported usage. Unknown cost does not imply zero. The custom MODEL_BASE route works if no named routes are active.
- Up to 12 model attempts per quick plan or 36 per full plan across all roles, fallbacks, retries and builds. Fallback happens on provider call errors. Invalid output may require manual retry. Each configured provider may see the idea, audience, economics, matched sources and prior outputs. Provider timeouts and cancellation may still incur charges. Scope the enabled services and set independent vendor budgets.
- Account mode authenticates using Supabase email/password. Session cookies reference short-lived, in-memory server sessions lasting up to one hour. Sign in again after expiry or restart. Run snapshots sync at review, completion, cancellation and error. Reopen Projects to restore the most recent 30 runs on another device against the same server. Retry unsynced runs using Refresh cloud sync. Offline drafts remain device-local. Avoid shared computers.
- Per-owner access is checked in the server. Supabase service credentials have privileged access, so keep them secret. The SQL grants users read-only access to their own rows. The API applies the authenticated owner to every write. The local database holds plaintext cached results, usage limits and billing state. Keep it private, backed up and on a single persistent host. Deleting a run in Projects removes the cloud copy and local record on this server. Exported files, backups and other independently deployed servers require separate handling.

## Local Code Lab

This optional operation generates **one pure JavaScript function and at least three model-proposed cases** for a completed AI report. The user starts it explicitly. It runs checks in a disposable Docker container, sends failed checks for one repair and offers the resulting source as text. It does not modify a repository. Model-proposed tests cannot establish complete correctness. Inspect code before using it.

Use a trusted personal development machine with a current isolated Docker setup. Do not expose the lab over a network. Keep ENABLE_DOCKER_LAB=no if the Docker engine is unavailable or untrusted. For local tests only, start Docker Desktop with Linux containers and run these commands.

    docker info
    docker pull node:24-alpine
    node docker-check.js

After a successful check, set ENABLE_DOCKER_LAB=yes and restart. Choose **Generate & test JS feature**. The runner has a fixed image name, non-root user, time, CPU, process and memory limits, no network and no host mounts. It expects a local image and will not pull at execution. Container isolation has residual risk. No Docker socket belongs in a hosted web service. The lab is disabled when PUBLIC_ORIGIN is set.


## Source export

The ZIP includes a single-user Node server, SQLite schema, tracker UI, tests and a project report. Unzip locally and run `npm test` and `npm start` in that folder. Review private project data before sharing files. The tracker uses a predefined application structure. It has no public hosting or user accounts.

## Hosted operations

See [RELEASE.md](RELEASE.md) for subscriptions, limits, backups and deployment. The main orchestration files are server.js, planner.js, workforce.js, workforce-model.js and providers.js. cloud.js manages identity, sync and billing. operations.js tracks quotas, rate limits and aggregate stats. builder.js and starter.js produce local exports. No keys or user databases belong in Git.

## Automatic startup builder

Choose **Startup builder** in Founder. With a configured provider, the 12-role workflow pauses for product-scope approval, then automatically compiles a web MVP in one additional model task (subject to the same 36-call budget). The product schema is validated, never executed as arbitrary model-written code. Products have a responsive landing page, 1–3 domain-specific record collections, editable data, search, overview counts and JSON export. Open the interactive preview or download the product ZIP with source, scope/report, explicit compiler-check results and a launch experiment. Quick plan can also generate one of the built-in offline product templates without a key.

The hosted workflow resumes one step at a time from Supabase; an optional authenticated scheduler advances opted-in runs even when the browser is closed, for up to 24 hours from project creation. It stops at approval and honors the same call budget. Reopen the project to resume afterward. Downloads remain single-user browser pilots. In the configured cloud service, a founder may publish the reviewed product at a Yuktam-hosted link with customer login and per-product, per-customer database storage. Current hosted products are bounded record-based MVPs, not arbitrary generated full-stack programs. Marketing assets are drafts; publishing, payments, outreach and other external actions remain under founder control. The development team, provider adapters and compiler can be extended with additional tested product types.

## Hosted pilot releases and feedback

After Supabase migrations and cloud account setup, complete an AI product or import a reviewed offline template to your account. Open **Publish / manage live product**. Publication is explicit, freezes the approved product spec, removes private launch notes, and creates a public link on the Yuktam domain. Separate customer sessions and revision-checked CRUD isolate each customer and product. Up to three hosted products per founder, five imported templates, and 120 records per collection per customer; no payments are initiated. Pause access without deleting data, then republish the same version. Founders can see aggregate workspace activity and optional customer-consented feedback; open Draft improved version to prepare a fresh brief for review. A changed data schema requires a new version rather than changing existing customer records in place. This is a hosted pilot service, not arbitrary deployment of model-generated code or isolated custom cloud infrastructure.

## Autonomous pilot release and improvement (0.7)

The product definition supports up to five collections with eight typed fields and up to three checked record-transition rules. A choice-field transition can atomically create a record in another collection using compatible field copies or constants. The engine does not execute model-written programs, access the network, or cascade rule-triggered creations. Collection metrics, sorting, and editing work in previews and hosted customer workspaces.

Download the independent full-stack source ZIP to run a Node 24 application with password hashing, short-lived sessions, isolated SQLite workspaces and revision checks. No keys or package installs are required. This is a single-server pilot; email is an unverified identifier and public hosting requires TLS, persistent storage, abuse monitoring, email verification/recovery, privacy and security reviews. The local standalone HTML ZIP remains available.

Opt in to automatic publishing when starting the connected Startup builder; scope approval explicitly confirms that a validated MVP may be made public. The durable worker finishes the release atomically, or reports a hosting-slot limit without losing the build. A separately enabled growth agent waits for three newer AI-consenting feedback responses, generates a copy/marketing draft within the existing model budget, and stops after two rounds or 30 days. Review to publish copy only, discard, or restore the previous copy. Records and schemas are never silently overwritten. Marketing drafts are not sent to anyone.

A founder may optionally configure their own official Stripe or Razorpay payment link on a hosted pilot. External checkout is visible to customers; no funds are moved automatically and payment is not an entitlement check. Yuktam's own live subscription billing, merchant onboarding, external marketing campaigns, arbitrary-code execution and independent cloud infrastructure provisioning are not implemented. Actual hosted inference/customer login still require credentials and live testing.

### Product Studio (versioned refinement)
Open a completed product from Founder or Dashboard, or visit `/product-studio?demo=1` for a zero-model-call demo. Edit product copy, themes, collections and fields, review the live design preview, run the interactive app in a separate tab, and export full-stack source. Choice fields enable board view, status filtering and state changes; date fields enable a month calendar and date-prefilled record creation. Analytics summarizes matching records (totals, averages, ranges, distribution and recent monthly counts). Field types include long-form text, contact email and yes/no checkboxes. CSV export neutralizes spreadsheet formulas. The visual data editor locks structural edits when indexed automations exist; advanced JSON editing validates the complete definition.

Cloud drafts and founder memory persist inside the owner-scoped run JSON with compare-and-swap revision checks; no new database migration or credentials are required. Keep up to four previous product snapshots. The Launch tab keeps up to twelve experiments, founder-attested readiness checks and original research excerpts, with a private JSON export. Technical readiness checks reset after a spec revision; they do not certify a commercial launch. Manual business metrics (MRR, conversion, costs, break-even) are estimates based on founder-entered data, not payment or analytics integrations. The AI refinement agent uses the original model-call budget, validates and retries at most once; unsuccessful revisions preserve the last checked draft. The original product and existing hosted customer data never change from Studio. Create a separate private release project using the existing import limit, then explicitly review and publish through Founder. Studio's private memory is not exported into the generated product or public metadata; it is sent to the configured model only on explicit refinement confirmation.

This remains a constrained, record-based full-stack generator, not a general-purpose arbitrary-code execution service. Existing hosted pilot limits still apply; do not claim live billing, automatic marketing, unrestricted background execution or production-quality results for every possible application.

### Private autonomous builds and portable product data

In Workforce, explicitly opt into **Build a private product autonomously** to delegate the
scope checkpoint for the twelve-agent run. The same existing per-project model-call
budget and daily run caps apply. If the background worker is configured, the run
can continue without the open browser. Private mode never authorizes publishing
or feedback-based growth. Review the checked draft and publish separately if desired.

Generated number fields may use a validated formula over two ordinary numeric
fields in the same collection (`add`, `subtract` or `multiply`, zero-based field
indexes). The browser shows calculated values, but every server write recomputes
them. Formula fields and indexed automation structure can be changed in the
Studio JSON editor. This is a bounded declarative runtime, not arbitrary code
execution or a general-purpose financial engine.

Each generated app supports a validated append-only JSON import of 1–20 rows
per submission, using arrays in field order or a matching exported workspace
backup. Exact canonical duplicates are skipped; invalid rows or exceeded caps
reject the whole batch. No automation is fired by imports. Hosted and exported
products enforce private user data isolation and revision checks. Use small
batches for larger backups.

Before release the compiler reruns schema/data operations, import and calculation
checks and JavaScript syntax compilation. Exported full-stack ZIPs include a
product-specific `npm test` acceptance suite using a temporary in-memory SQLite
database and synthetic accounts: authentication, CRUD, invalid import, stale
revisions, isolation and logout. No third-party services or keys are needed for
these tests. This is not a substitute for real browser, accessibility, load,
or security testing. No arbitrary model-generated code is executed.

## Agency Agents and custom Code Studio

The cloud workforce uses adapted specialist playbooks from Agency Agents (pinned sources and license in `third-party/`). The 12 role graph and model call limits remain intact.

From the workforce, select **Also generate private custom code** (optional extra calls) or open **Code Studio** after completing a product. The connected AI writes original HTML, CSS and JavaScript against the product's validated record schema. The server validates bounded source files and retries invalid responses once. Source editing, AI revisions, revision restore and export are persistent in the existing owner-scoped project row. No database migration is needed.

Preview runs only when requested, inside an opaque-origin sandbox with temporary records and a restrictive content security policy. It is a browser isolation boundary, not a general-purpose compute container. Never enter secrets or real customer records; infinite loops may interfere with the browser tab. Runtime error detection can initiate a user-approved AI repair. Syntax/format checks alone are not proof of functionality.

The full-stack ZIP includes the original custom frontend and fixed Node/SQLite authentication and validated records API. Unzip, run npm test, then npm start; sign in at /workspace and open /custom. Review generated source and run acceptance tests before independently hosting it. Managed Yuktam publishing still publishes the structured Product Studio app, not unreviewed arbitrary code. No raw backend code, shell commands, external dependency installation or arbitrary code execution on the hosting server.

Optional browser release test: install playwright-core and Chromium in an isolated test environment, set PLAYWRIGHT_MODULE and CHROMIUM, then run `node custom-browser-smoke.cjs`. The smoke test exercises a fixture app, not live model generation.

### Modular Code Studio (production upgrade)
New AI custom builds can return a bounded project with up to ten files: one HTML body fragment, ordered CSS and classic JS modules, and 2–12 declarative browser checks. A trusted compiler validates paths, sizes, syntax and the records API contract without executing model code on Yuktam servers. Legacy three-file projects remain editable and restorable. The private preview uses an opaque iframe and synthetic data. Its checks are diagnostic only; arbitrary generated JavaScript can affect the iframe's reports or consume browser resources. The independent ZIP retains original modules under src/, compiled runnable code, the approved product runtime, SQLite, and an optional browser acceptance runner. Test it in an isolated environment using synthetic accounts; do not run untrusted code with host secrets or production credentials. Application-specific test steps run outside the generated page in Playwright and check real persisted records and tenant separation. Managed publishing still publishes the structured, checked product, not arbitrary custom backend code. No payment or marketing campaign is automatically activated. 
