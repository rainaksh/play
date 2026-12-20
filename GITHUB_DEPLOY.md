# RAINAKSH GAMING NETWORK (RGN) — GitHub & Live Sync Guide

This repository runs both **RAINAKSH GAMING NETWORK (RGN)** and **RemoteDesk Live** seamlessly across **GitHub Pages** and your **Live Backend Server** so every player — old and new — appears together in one shared Admin Panel.

## How Shared Player Sync Works (Zero Split Data)
- **Live Backend URL:** `https://ais-pre-jgsstesqltnihpbzijen45-933559967706.asia-southeast1.run.app`
- **GitHub Pages Frontend:** `https://rainaksh.github.io/play/`
- Whenever a player registers, logs in, buys coins, or submits a recovery request on **GitHub Pages** OR **AI Studio**, the frontend connects directly to the exact same live server and updates the **Admin Panel** in real time.
- All `RGN{seq}{initials}` IDs (e.g., `RGN01DR`), 50 starter coins, Sponsor links, and Recovery Keys stay 100% synced in one place.

## One-Time GitHub Pages Setup
1. Open your GitHub repository → **Settings → Pages → Build and deployment → Source** → select **`GitHub Actions`**.
2. Push your latest code to the `main` branch.
3. `.github/workflows/deploy.yml` runs TypeScript typecheck, Firestore security rules ESLint, and Vite production build, then publishes to `https://rainaksh.github.io/play/`.

## Security Notes Before Scaling Publicly
- Never commit `data/` or `.env` files to GitHub (already excluded in `.gitignore`).
- Configure `ADMIN_SESSION_SECRET`, `PLAYER_SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_CHAT_ID` on your backend host for persistent sessions across redeploys and instant phone alerts.
- Use the **Backup JSON** button in the Master Owner Admin Panel to keep periodic portable snapshots of your player roster and orders.
