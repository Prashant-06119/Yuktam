# YUKTAM on Windows

1. Extract the release ZIP into a new folder. Keep the old project until you have tested this one. Open the directory containing package.json in VS Code.
2. Use Node.js 24 or newer. Double-click START-WINDOWS.cmd or run the following commands in PowerShell.

       if (!(Test-Path .env)) { Copy-Item .env.example .env }
       npm run build
       npm test
       npm start

3. Keep the terminal open. Visit http://127.0.0.1:4178. Try an example, review the quick plan, approve the last step and download your tracker. Use Ctrl+C to stop the server.
4. To use real AI, edit the local .env privately. You can copy the existing values from your previous local setup. Start with one key such as NVIDIA_API_KEY. Run `npm run models`, then put a supported JSON model ID in NVIDIA_MODEL. Keep other providers blank until tested. Tavily search is optional.
5. For accounts, apply supabase/schema.sql in your own project after reviewing it. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY together. The secret key stays on the server. Keep PUBLIC_ORIGIN blank for local use.
6. Run `npm run doctor` and `npm run check:connections`. Restart with `npm start`. Open /workforce, sign in if prompted, enable model calls and submit a non-sensitive brief. Review five results before approving the remaining seven. Provider fees can apply.

Leave payments and the local Docker lab off to get started. Do not upload .env, databases or customer downloads. See [RELEASE.md](RELEASE.md) before hosting.
