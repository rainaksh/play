# 100% FREE Live Deployment Guide — RAINAKSH GAMING NETWORK (RGN)

Pura setup **₹0 / $0 (100% Free)** me chalta hai — koi paid publish ya credit card zaroori nahi.

---

## 1. Live Working Preview Links
- **Live Development App (Full Backend + Admin Panel):**
  `https://ais-dev-jgsstesqltnihpbzijen45-933559967706.asia-southeast1.run.app`
- **Shared App Link:**
  `https://ais-pre-jgsstesqltnihpbzijen45-933559967706.asia-southeast1.run.app`
- **GitHub Pages Site:**
  `https://rainaksh.github.io`

---

## 2. GitHub Pages par Admin Panel ID + Password Login (100% Free Permanent Setup)
GitHub Pages sirf static frontend host karta hai, isliye **Admin ID + Password login, Players Management, Payments Desk, Voice Rooms, aur Live Alerts** ke liye Express backend ko **Render.com Free Tier** par deploy karein:

1. Is repo ko GitHub par push karein (`main` branch).
2. [render.com](https://render.com) par free account banayein (no credit card).
3. **New → Blueprint** choose karke yahi GitHub repo select karein (`render.yaml` already ready hai, `plan: free`).
4. Environment variable **`ADMIN_LOGIN_PASSWORD`** me apna strong admin password set karein.
5. Deploy hone ke baad milne wala free URL (e.g. `https://rainaksh-gaming-network-api.onrender.com`) copy karein.
6. GitHub Repo **Settings → Secrets and variables → Actions → Variables** me **`VITE_API_BASE_URL`** variable banakar wo Render URL paste karein.
7. GitHub Repo **Settings → Pages** me koi bhi mode (**GitHub Actions**, ya **Deploy from a branch → `main` / `/docs`**, ya **`/root`**) choose karein — repo dobara push karte hi sabhi systems live chalenge!
   - **Important:** **Firebase Console** (`ai-studio-applet-webapp-88e4d`) → **Authentication → Settings → Authorized domains** me `rainaksh.github.io` add rakhna zaroori hai taaki Gift Wall aur Family Club Firestore sync bina error ke chale.
