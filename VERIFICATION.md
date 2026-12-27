# Verification

Run `npm run build`, `npm test` and `npm run doctor` with Node 24. The release suite includes 72 tests. Hosted tests use simulated service responses. No real accounts, purchases or vendor inference are needed. GitHub Actions additionally builds the Docker image and exercises the optional isolated runner.

## Staging exercise

- On desktop and mobile try the homepage examples, keyboard navigation, reduced motion, Studio video and the Founder draft handoff. Confirm the actual HTTPS domain and no console or CSP errors.
- Run an offline quick plan, approve, reload Projects, download the report, landing page, HTML tracker and source ZIP. Run the exported tests and server. Add and reopen a record.
- Register separate users A and B. Check email confirmation, expiry, logout and sign-in. Verify B cannot access A's project by ID. Check cloud restoration and deletion. Confirm only authorized admins see aggregate metrics.
- Run both models of planning with a real provider. Review 5 of 12 roles, restart at review, then approve. Check citations against Tavily sources when opted in. Test invalid model output, timeout, cancellation, retry and quota exhaustion. Compare reported usage to vendor logs.
- Exercise the entire billing sandbox described in RELEASE.md. Verify that paid access only follows a confirmed paid cycle, and wrong amounts and invalid webhooks fail.
- Rehearse backup restoration in isolation. Check health and readiness, storage alerts, provider budgets, request throttling, service restart and rollback. Record evidence for the release commit.

- Build an automatic 12-role web MVP, verify the extra step persists, try the interactive preview, edit and delete a record, search and export data, then inspect the product ZIP. The compiler validates the schema and checks CRUD logic and JS syntax; this is not a claim of exhaustive browser or security testing.

- Hosted publishing tests cover account import, explicit publish, safe public metadata, customer cookie separation, cross-origin denial, customer data isolation, stale write rejection, paused access, aggregate activity, feedback consent and owner-only review. Background tests advance a full workforce with a private worker request and stop at the product approval gate. SQL migrations were verified with rollback-only checks against the connected database. Live auth and model inference still require credentials.

## 0.7 verification

Automated coverage includes an independent generated full-stack package with real HTTP signup, hashed sessions, private SQLite records, stale revision rejection and a typed record-trigger automation. Simulated cloud tests cover scope authorization, background auto-publication, refusal of unauthorized links, AI-consent thresholds, growth draft, approval and copy rollback. Database RPCs were exercised inside a rollback-only transaction; no customer projects were created. Vendor model calls, customer email delivery, real public hosting flow and external checkout still need credentialed testing.
