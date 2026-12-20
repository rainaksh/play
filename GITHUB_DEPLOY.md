# RAINAKSH GAMING NETWORK (RGN) — All-Mode GitHub Pages Ready

This repository is pre-configured to work identically under **ALL 3 GitHub Pages settings** — zero broken CSS, zero blank screens, and automatic fresh builds:

1. **GitHub Actions (`Settings → Pages → Source: GitHub Actions`)**  
   `.github/workflows/deploy.yml` builds and publishes `dist/` automatically on every push.
2. **Branch `/docs` (`Settings → Pages → Branch: main, Folder: /docs`)**  
   The complete pre-built production app lives directly in `docs/` (`docs/index.html`, `docs/404.html`, `docs/.nojekyll`, `docs/assets/*`, `docs/sw.js`).
3. **Branch `/ (root)` (`Settings → Pages → Branch: main, Folder: / (root)`)**  
   Root `index.html`, `404.html`, and `.nojekyll` automatically detect raw static GitHub Pages serving and instantly redirect straight into the compiled `./docs/` app.

## Local Rebuild Command
```bash
npm run build:pages
```
This rebuilds `dist/` and syncs the complete production copy into `docs/`.

## Live Backend Sync
- Shared backend URL: `https://ais-pre-jgsstesqltnihpbzijen45-933559967706.asia-southeast1.run.app`
- Optional override: Set GitHub Actions variable `VITE_API_BASE_URL` if hosting the Node backend elsewhere.
