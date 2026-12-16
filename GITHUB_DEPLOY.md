# IOIS SYSTEM — GitHub Auto-Deploy & Live Guide

यह प्रोजेक्ट अब **GitHub Actions Auto-Deploy (GitHub Pages)** और **Full-Stack Live Backend (`server.ts` + Firebase)** दोनों के लिए पूरी तरह तैयार है। कोड Push करते ही **IOIS SYSTEM** (Multiplayer Gaming Arena, 7-Photo Slider, Verified Profile, Live Themes और `RAINAKSH` Admin Panel) बिना किसी Error के लाइव हो जाएगा।

---

## Option 1: GitHub पर Push करते ही Auto-Live (GitHub Pages)

1. अपने GitHub रिपॉज़िटरी में केवल एक बार यह सेटिंग करें:
   - **Settings → Pages → Build and deployment → Source** में **`GitHub Actions`** चुनें।
2. अब इस पूरे प्रोजेक्ट को अपनी रिपॉज़िटरी के `main` या `master` ब्रांच में Push करें।
3. `.github/workflows/deploy.yml` अपने-आप:
   - TypeScript (`npm run lint`) और Firestore Rules (`npx eslint firestore.rules`) चेक करेगा,
   - Subpath-safe Vite build (`base: './'`) + `404.html` + `.nojekyll` बनाएगा,
   - साइट को `https://<your-username>.github.io/<repo-name>/` पर तुरंत लाइव कर देगा।
4. **Live Backend & Admin Panel**:
   - GitHub Pages फ्रंटएंड सीधे लाइव Cloud Run बैकएंड (`server.ts`, WebSockets `/ws` और CORS `*.github.io` allowlist) से जुड़ता है।
   - ध्यान रखें कि आपका बैकएंड भी लाइव (AI Studio Publish या अपना server) हो, ताकि `RAINAKSH` एडमिन लॉगिन, 7-Photo Slider और Multiplayer Games हर डिवाइस व GitHub Live वेबसाइट पर एक साथ सिंक रहें।
   - यदि आप अपना अलग बैकएंड URL उपयोग करना चाहें, तो GitHub Repo के **Settings → Secrets and variables → Actions → Variables** में `VITE_API_BASE_URL` जोड़ दें।

---

## Option 2: पूरा Full-Stack (Frontend + `server.ts`) Render / Railway / Cloud Run पर चलाएँ

`Dockerfile` पहले से तैयार है (`PORT=3000`, Start Command: `npm run start`)।

### Server Environment Variables (Optional)
- `ADMIN_LOGIN_PASSWORD` — `RAINAKSH` Admin अकाउंट पासवर्ड ओवरराइड के लिए
- `ALLOWED_ORIGINS` — कस्टम डोमेन को CORS अनुमति देने के लिए
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` — (वैकल्पिक) रजिस्ट्रेशन व मैसेज अलर्ट के लिए
