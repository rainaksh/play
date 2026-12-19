# IOIS SYSTEM + RemoteDesk Live — GitHub Auto-Deploy & Live Guide

Is repository me ab **dono systems** ready hain:
1. **Main Site (`/`):** **IOIS SYSTEM** (Real Gold Coins Wallet, Gold Shop + UPI `8877490845@spicepay`, KBC IOIS Champion, Gaming Arena, 7-Photo Slider, Voice Rooms, aur `RAINAKSH` Admin Panel).
2. **RemoteDesk Live (`/remote-desk.html` & Navbar `RemoteDesk` tab):** AnyDesk-inspired 100% client-side PeerJS P2P Screen Sharing, Live Chat, aur 25MB File Transfer.

---

## 1. GitHub Pages (`https://rainaksh.github.io/play/`) Par Live Karne Ke Steps

> **Important (White Screen Fix):** Screenshot me `rainaksh.github.io/play/` white screen isliye aa rahi thi kyunki GitHub Pages me **Source = Branch** set tha (jisse browser bina Vite build ke raw `src/main.tsx` load karne ki koshish kar raha tha).

1. Apne GitHub repo (`rainaksh/play`) me **Settings -> Pages -> Build and deployment -> Source** ko **`GitHub Actions`** par set karein (Sirf 1 baar).
2. AI Studio se latest project ko apne `rainaksh/play` repository ke `main` branch me push karein.
3. `.github/workflows/deploy.yml` automatic `npm run build` chalakar `dist/` (`index.html` + `remote-desk.html`) ko `https://rainaksh.github.io/play/` par live kar dega:
   - Gaming System: `https://rainaksh.github.io/play/`
   - RemoteDesk Live: `https://rainaksh.github.io/play/remote-desk.html`

---

## 2. AI Studio Cloud Run Publish (`ais-pre-...run.app`)

AI Studio chat me diye **Publish** button par click karke deployment complete karein taaki full-stack Express backend (`server.ts`, WebSockets, Gold Shop APIs, Admin Desk) aur frontend dono `https://ais-pre-...run.app` par sabhi users ke liye live ho jayein.
