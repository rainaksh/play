# RemoteDesk Live — GitHub Pages & Live Deployment Guide

**RemoteDesk Live** ek 100% client-side single-page app hai (`index.html`), isliye ise bina kisi backend, API key ya database ke kahin bhi instant live kiya ja sakta hai.

---

## 1. AI Studio Public Live URL (`ais-pre-...run.app`)

Agar `https://ais-pre-...run.app` par **404** aa raha hai, toh iska matlab app abhi **Publish** nahi hua hai. Niche diye **Publish** button par click karke app ko publish karte hi public share URL turant live ho jayega.

---

## 2. GitHub Pages Auto-Deploy (100% Free & Instant)

1. Apne GitHub repository me is project ko `main` ya `master` branch me push karein (ya sirf `index.html` aur `.github/workflows/deploy.yml` push karein).
2. GitHub Repo ke **Settings -> Pages -> Build and deployment -> Source** me **`GitHub Actions`** select karein.
3. `.github/workflows/deploy.yml` automatic chalega aur `https://<your-username>.github.io/<repo-name>/` par **RemoteDesk Live** bina kisi build error ke live ho jayega.

---

## 3. Netlify / Vercel / Cloudflare Pages / Local

- **Netlify Drop / Cloudflare Pages / Vercel:** Bas `index.html` upload ya deploy karein — turant HTTPS ke saath live ho jayega (WebRTC screen sharing ke liye HTTPS zaroori hota hai).
- **Docker / Cloud Run / Render:** Maujooda `Dockerfile` (`PORT=3000`, `npm run start`) se bhi deploy ho jata hai.
