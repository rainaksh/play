# RAINAKSH GAMING NETWORK (RGN) — GitHub Pages Live Deploy Guide

This project is pre-configured so pushing to GitHub automatically builds and publishes the exact same live view you see here (relative `./` assets, Tailwind CSS bundle, SPA `404.html`, `.nojekyll`, and automatic cache refresh via `rgn-shell-v4`).

## 1. One-Time GitHub Pages Setting (REQUIRED)
If GitHub Pages is set to **"Deploy from a branch"**, GitHub shows the raw source HTML instead of the built app!
1. Open your GitHub repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, select **`GitHub Actions`** (NOT `Deploy from a branch`).
3. Push your code to `main` (or `master`).
4. Open the **Actions** tab and wait ~1–2 minutes for **"Verify & Deploy RAINAKSH GAMING NETWORK (RGN) to GitHub Pages"** to turn green.

## 2. Live Backend Sync (Same Admin Panel & Player List)
- **Live Backend URL:** `https://ais-pre-jgsstesqltnihpbzijen45-933559967706.asia-southeast1.run.app`
- **Optional Override:** Set GitHub Repository Variable `VITE_API_BASE_URL` under **Settings → Secrets and variables → Actions → Variables** if you host the Node backend elsewhere.
- **Note:** Remember to click **Publish** in AI Studio so the shared backend URL stays live for GitHub Pages logins, gifts, VIP activation, and Admin Panel sync.

## 3. Local Verification Command
```bash
npm run lint && npm run build:pages
```
This outputs the ready-to-host site inside `dist/` (with `dist/404.html`, `dist/.nojekyll`, and relative `./assets/*` links).
