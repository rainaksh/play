# Live Public Links — RAINAKSH GAMING NETWORK (RGN)

Pura setup **100% Free** aur **Bina Google Login** ke live hai!

---

## Live Working Links
- **All-in-One Public Link (Frontend + Live API + WebSocket + Admin Panel):**
  `https://rainaksh-gaming-network-api.onrender.com`
- **GitHub Pages Public Link (Auto-connected to Render API):**
  `https://rainaksh.github.io/play/`

---

## Auto-Sync System
- GitHub Pages (`rainaksh.github.io/play/`) aur `.github/workflows/deploy.yml` dono automatically `https://rainaksh-gaming-network-api.onrender.com` se connected hain.
- Jab bhi aap naya code GitHub par push karenge:
  1. **Render** (`autoDeploy: true`) automatically live server & frontend update kar dega.
  2. **GitHub Pages** (`dist/` + `docs/` + GitHub Actions) bhi automatically update ho jaayega.
- **Note:** Render free tier 15 minute idle rehne par sleep ho sakta hai — pehli request par ~20–40 second lag sakte hain, uske baad sab instant chalta hai.
