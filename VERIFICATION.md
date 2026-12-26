# Release verification

Run npm run build and npm test in the extracted folder with Node 24+. This is a pilot build for connected testing.

- The suite includes 24 tests on Node 24.24.0 under Linux. It runs real HTTP handlers and SQLite, checks the 30 HTML routes, alias redirects, referenced local assets, private paths, CSP, compression, video ranges, cache validation, sitemap and a single-use idea transfer. The transfer test runs the sending and receiving functions against simulated storage.
- Browser checks during integration covered the uploaded homepage and the café blueprint example. The preview browser blocked the navigation check into Founder. The final site has not had a complete mobile, browser compatibility, accessibility or load audit. The earlier standalone workspace was exercised in Chromium with Life Pilot, approval and the tracker HTML export. Validate the integrated flow in staging.
- Supabase, model providers, Tavily, connection checks and Razorpay are tested with simulated responses. Tests cover account separation, cloud restoration, search references, malformed output, quota boundaries, cancellation, retries, app syntax, invalid billing signatures and duplicate webhook delivery.
- The JavaScript harness correctly distinguishes a deliberately wrong fixed case. The repair loop uses simulated results. No running Docker daemon was available. Run node docker-check.js on a machine with Docker for the container smoke test.
- No real project credentials were used. Outstanding checks include live JSON model compatibility, cost, Supabase migration, sign-in and email confirmation, Tavily results, Razorpay sandbox checkout and webhook delivery, a production host and Windows launcher execution.

## Before inviting users

1. Open the homepage, try Café orders, continue in Founder and check the imported idea. Add an audience. Run the offline tools and approve the draft. Export a report and a tracker. Check History after refresh.
2. Try the TutorLoop booking demo and its idea handoff, the menu on a narrow screen, the showreel, keyboard controls and reduced motion.
3. Configure staging secrets following START-HERE.md. Run npm run check:connections and one short connected run per selected model. Check tokens and costs on the provider dashboard.
4. Sign out, use another test account and verify isolation. Restore and remove the first account's test report. Check the deployment checklist in DEPLOYMENT.md.
