# Internal model evaluation (2026-12-30)

No direct NVIDIA inference is performed by this evaluation. The existing model family is represented by its separate free OpenRouter endpoint (not a measurement of the deployed NVIDIA API latency). All tasks use synthetic data and the actual Yuktam custom-code system prompt, token limit and validator. No generation results are claimed until a live run exists.

| Exact OpenRouter ID | Native response_format |
| --- | --- |
| z-ai/glm-5.3:free | Yes |
| nvidia/nemotron-3-ultra-550b-a55b:free | No |
| nvidia/nemotron-3.5-lightning:free | No |
| particle-ai/particle-1:free | Yes |
| recursive/flint-v1.1:free | Yes |

Verify the live catalog before running; free availability changes. References: https://openrouter.ai/docs/guides/routing/model-variants/free and https://openrouter.ai/docs/guides/routing/provider-selection. Free inference is quota-limited; do not buy credits or enable paid fallback. Use a fresh unfunded account/key with a zero credit limit, no BYOK or paid plugins. NVIDIA trial service terms (https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-api-trial-terms-of-service/) restrict trial use to evaluation; underlying model licenses and hosted API terms are separate. Do not assume free endpoints permit commercial use. Check OpenRouter's terms (https://openrouter.ai/terms), each endpoint/provider terms and data policy. The operator must explicitly permit any production use; no new models are automatically enabled.

## Run

1. Add only OPENROUTER_API_KEY to GitHub Actions secrets (an unfunded account, zero credit limit). No NVIDIA secret is needed. In Actions, select Free model evaluation, run/rerun the workflow on founder-saas-rc. If manual dispatch is unavailable on a non-default branch, rerun its initial push-triggered run. The metadata check is the default. The inference job requires repository variable RUN_FREE_MODEL_EVALUATION=yes and fails if the secret is absent.
2. Alternatively, with the free key securely in local environment, run npm run benchmark:models -- --live. Ten requests maximum per run, no retries or paid fallback. Do not run a second benchmark until quota permits.
3. Run node benchmark-browser.js in a disposable test environment without API keys, with Playwright and sandboxed Chromium installed. Block outbound network except local loopback. The separate CI browser job uses synthetic isolated SQLite and browser request interception; it has no provider credentials.
4. Inspect results.json and the desktop/mobile screenshots in the model-evaluation-report artifact. Never execute the generated JS in Node or on your normal machine.

### Evaluation rubric
- Functionality: fixed independent add action, displayed count, real persisted count, reload and cross-account isolation, plus zero uncaught browser errors. Pass/fail.
- Reliability: valid multi-file output and browser success across two distinct tasks; record truncation, quota, timeout and HTTP failures, including failed attempts in the denominator.
- Latency: end-to-end request time for each attempt; compare successful attempts (not model-provider headline throughput). Two samples per model are preliminary, not SLA evidence.
- Visual quality: inspect desktop/mobile screenshots, assign 0–2 each for original audience-specific direction, typography, layout hierarchy, cohesive color/spacing, responsive usability; count browser overflow separately. Do not score screenshots that do not exist. This is a human review, not a fabricated AI aesthetic score.
- Commercial suitability is a separate prerequisite; a higher quality score cannot override usage terms.

After verified results and provider terms, set OPENROUTER_FREE_MODELS to a comma-separated list of at most three tested exact IDs, OPENROUTER_FREE_APPROVED=yes, and role preferences such as ROUTE_DEVELOPER=OPENROUTER:<exact-model-id>,OPENROUTER:<another-exact-model-id>. The new routes force free price caps, no provider fallback, no paid add-ons, no training and zero-retention providers. Restrictions may make endpoints unavailable, which is preferable to leaking founder data. When approved strict-free mode is enabled, legacy providers are excluded from routing entirely; an invalid candidate list leaves AI unavailable. Without opt-in, legacy routes remain unchanged. Existing usage ceilings apply. Roll back by clearing these variables; do not enable a paid legacy OpenRouter model by accident.

## Run 52588057218, attempt 2 (2026-12-30 India)
The completed report contained ten failed attempts, no project files, no browser
checks and no screenshots. GLM 5.3, Ultra, Particle and Flint returned HTTP 404
twice each; Lightning returned HTTP 200 headers but timed out at 90 seconds twice
before usable content. No token usage or cost was reported. None is eligible for
production routing on this evidence. Green job status only reflected execution
of the harness, not successful generation.

The updated workflow runs a public metadata-only catalog check by default; it
makes **no inference calls** without the explicit repository Actions variable
RUN_FREE_MODEL_EVALUATION=yes or a deliberate push commit message marker [free-model-recheck], and the secret. Enable the variable only after
reviewing the free catalog and account cap, then rerun the new workflow. Missing
free variants are skipped rather than silently falling back to paid IDs. The
inference job fails if zero validated projects are produced, and browser job
fails if zero projects pass. Failed reports remain downloadable. Do not switch
production routes merely because a catalog entry exists.

Live catalog inspection corrected the GLM identifier to z-ai/glm-5.3:free (the dated ID was an endpoint name, not the public catalog ID). The Ultra endpoint reported status -5 and 0 recent uptime in the public endpoint metadata. Particle, Flint, and Lightning were listed, but previous generation failures remain disqualifying until a new benchmark passes. Public status metadata is not a guarantee of account-specific access or SLA.

Commercial checks (public terms, not account-specific legal authorization): OpenRouter leaves model-specific terms and customer-facing use to the operator (https://openrouter.ai/terms). Decart API terms restrict onward distribution of API/model/output without consent (https://docs.platform.decart.ai/resources/api-terms); confirm applicability and permission for generated startup exports through OpenRouter. Particle free services are provided for testing (https://particle.ai/terms). Recursive hosted terms include training and data restrictions (https://recursive.com/legal/model-terms); confirm any OpenRouter-specific terms and zero-retention evidence before customer use. NVIDIA direct trial access is evaluation-only; the distinct OpenRouter NVIDIA-hosted variants still need applicable provider terms established. Do not activate any of these models solely because it is free.
