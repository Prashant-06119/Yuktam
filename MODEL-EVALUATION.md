# Internal model evaluation (2026-12-30)

No direct NVIDIA inference is performed by this evaluation. The existing model family is represented by its separate free OpenRouter endpoint (not a measurement of the deployed NVIDIA API latency). All tasks use synthetic data and the actual Yuktam custom-code system prompt, token limit and validator. No generation results are claimed until a live run exists.

| Exact OpenRouter ID | Native response_format |
| --- | --- |
| z-ai/glm-5.3-20260816:free | Yes |
| nvidia/nemotron-3-ultra-550b-a55b:free | No |
| nvidia/nemotron-3.5-lightning:free | No |
| particle-ai/particle-1:free | Yes |
| recursive/flint-v1.1:free | Yes |

Verify the live catalog before running; free availability changes. References: https://openrouter.ai/docs/guides/routing/model-variants/free and https://openrouter.ai/docs/guides/routing/provider-selection. Free inference is quota-limited; do not buy credits or enable paid fallback. Use a fresh unfunded account/key with a zero credit limit, no BYOK or paid plugins. NVIDIA trial service terms (https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf) restrict trial use to evaluation; underlying model licenses and hosted API terms are separate. Do not assume free endpoints permit commercial use. Check OpenRouter's terms (https://openrouter.ai/terms), each endpoint/provider terms and data policy. The operator must explicitly permit any production use; no new models are automatically enabled.

## Run

1. Add only OPENROUTER_API_KEY to GitHub Actions secrets (an unfunded account, zero credit limit). No NVIDIA secret is needed. In Actions, select Free model evaluation, run/rerun the workflow on founder-saas-rc. If manual dispatch is unavailable on a non-default branch, rerun its initial push-triggered run. The workflow skips without the secret.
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
