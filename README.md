# The Glow up Arc

A responsive, desktop-first dashboard for two people to track a 75-day fitness challenge starting **7 December 2026**.

## Features
- Two independent participant trackers
- Multi-select activities per person per day (workouts, active recovery, rest)
- Daily completion toggles and notes
- Dashboard KPIs, weekly activity chart, and recent activity
- Date navigation across all 75 days
- Browser localStorage persistence (data stays in that browser/device)
- Export/import JSON backup

## Run locally
```bash
npm install
npm run dev
```

## Deploy to Vercel
1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
4. Deploy.

You can also install the deployed site as an app from your browser's menu ("Install app" / "Create shortcut"). This is a web app with a desktop-friendly layout, not a native Windows/macOS executable.

## Shared data
Both participants' logs are stored online so each of you can see the other's progress. Each person can only edit their own log; the other person's tab is view-only.

Storage is an Upstash Redis database behind the `api/data.js` serverless function. To set it up on Vercel:
1. In the Vercel project, open **Storage → Create Database → Upstash (Redis)** and connect it to this project. Vercel adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` environment variables.
2. Redeploy.

If the database isn't reachable (or when running `npm run dev`, which has no API), the app falls back to saving in the browser and shows "Offline" in the footer. The first time you open the connected app, anything already logged in that browser is uploaded.

The login is a username only, with no password, so anyone with the link who knows a username can view or edit that person's log.
