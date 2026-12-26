# Single-server pilot

Use one long-running Node process with persistent storage. Background work and SQLite require a persistent host. No account has been modified or deployment triggered by this archive.

1. Set up Supabase and apply the migration. Use an isolated staging project with restricted signups and confirm email verification. Set the auth site URL for the chosen domain.
2. Configure the host's secret manager with the necessary settings from .env.example. Set PUBLIC_ORIGIN to the canonical HTTPS origin, such as https://pilot.example.org with no path, and NODE_ENV=production. Provide a writable absolute DB_PATH on persistent storage. The container default is /data/yuktam.sqlite. Preserve the Host header at the HTTPS reverse proxy. Do not expose the internal HTTP port publicly.
3. Run tests and the Docker health check in staging. The following is a local operator example for a machine with a TLS proxy. Use a separate protected .env.staging with the above settings. Never commit that file.

       npm run build
       npm test
       docker build -t yuktam:pilot .
       docker volume create yuktam-data
       docker run -d --name yuktam --restart unless-stopped --env-file .env.staging -e PORT=4178 -e DB_PATH=/data/yuktam.sqlite -p 127.0.0.1:4178:4178 -v yuktam-data:/data yuktam:pilot

4. Route HTTPS to 127.0.0.1:4178. Require operator access for the pilot, limit requests at the proxy and enforce vendor spending caps. Keep the webhook path accessible to Razorpay if testing sandbox billing. Never mount a Docker socket. For a managed container host use one replica, PORT supplied by the host and a persistent writable volume at /data for UID 1000. A persistent Node host may also use npm start directly.
5. Check /health, the studio, Open Founder, two separate test accounts, approval, result restoration, deletion, search, quota fallback and sandbox cancellation. Confirm that private history is unavailable across owners. A successful health endpoint checks HTTP availability only.
6. Before updates, stop new jobs and back up the persistent volume and Supabase data. Tag the last known-good image. Roll back by restoring the prior image and compatible backup after review. Do not share one SQLite volume across replicas.

This is a pilot setup. Production needs external service verification, operational monitoring, stronger abuse controls, backup drills, privacy review, a tested billing lifecycle and a security assessment. Changing the private Framer preview or pushing to GitHub requires a separate release decision.

## Website launch checks

- Confirm commercial rights and required notices for the supplied template, scripts, video, fonts and images. Review /privacy with your actual data retention and contact details. Planned tiers are informational. The checkout only works with test credentials.
- Run npm run doctor, then npm run check:connections on staging with the final environment. Test a sample brief with two different accounts. Verify email confirmation, sign-out, cross-account isolation and cloud deletion. Configure an external uptime check on /health, alert on errors, disk space and spending, and rotate operator secrets without putting values in logs.
- Smoke test mobile and desktop navigation, reduced motion, video seeking, TutorLoop, the blueprint and profile sign-in on the intended HTTPS domain. Check /robots.txt and /sitemap.xml there. Local mode opts out of indexing. Keep any staging domain behind access controls.
- The private visual preview runs static tools only. Deploy the Node app for connected features. Use the extracted folder as the project root and keep .env, databases and backups outside the public site.
