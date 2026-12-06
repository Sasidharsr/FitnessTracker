# 75-Day Fitness Challenge Dashboard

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

## Data note
This starter version saves data in the browser's localStorage. It does not automatically sync between two different devices or users. For shared live syncing, add a database/authentication layer such as Supabase or Firebase.
