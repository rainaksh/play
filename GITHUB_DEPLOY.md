# IOIS PLATFORM — GitHub Live Deployment Guide

यह पूरा प्रोजेक्ट अब **GitHub Pages + Live Full-Stack Backend** और **Docker Full-Stack Hosting** दोनों के लिए 100% तैयार है ताकि GitHub से चलने पर भी हर फ़ीचर (Login, Registration, 7 Plans, UPI QR, Gift Hub, 3D Voice Room, Gaming Arena, Google Sheets Admin, IOIS AI) बिल्कुल **same-to-same लाइव** चले।

---

## Option 1: GitHub Pages पर ऑटो-डिप्लॉय (सबसे आसान — Live Cloud Run Backend के साथ)

1. इस पूरे कोड को अपने GitHub रिपॉज़िटरी के `main` ब्रांच में Push करें।
2. GitHub रिपॉज़िटरी में **Settings → Pages → Source** में **GitHub Actions** चुनें।
3. `.github/workflows/deploy.yml` अपने-आप TypeScript, Firestore Rules, और Vite Build चलाकर साइट को `https://<your-username>.github.io/<repo-name>/` पर लाइव कर देगा।
4. GitHub Pages पर चलने वाला फ्रंटएंड सीधे आपके लाइव फुल-स्टैक बैकएंड (`server.ts`) और WebSockets (`/ws`) से जुड़ता है:
   - यदि आप बाद में अपना अलग Cloud Run / Render / Railway बैकएंड बनाएँ, तो GitHub Repo के **Settings → Secrets and variables → Actions → Variables** में `VITE_API_BASE_URL` जोड़ दें।

---

## Option 2: पूरा Full-Stack (Frontend + `server.ts`) एक साथ Render / Railway / Cloud Run पर चलाएँ

इस रिपॉज़िटरी में `Dockerfile` पहले से शामिल है। आप सीधे अपने GitHub रिपॉज़िटरी को Render, Railway, या Google Cloud Run से जोड़ सकते हैं (`PORT=3000`, Start Command: `npm run start`)।

### लाइव सर्वर Secrets (Environment Variables)
- `GEMINI_API_KEY` — IOIS ADVANCED AI चैट के लिए
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` — नए रजिस्ट्रेशन, UPI ऑर्डर व Contact Us अलर्ट के लिए
- `VITE_GOOGLE_MAPS_API_KEY` — Maps पेज के लिए
- `ADMIN_CONTROL_PASSCODE` — Admin Control Panel पासवर्ड के लिए
- `IOIS_AI_ADMIN_PASSCODE` — AI Admin Help & Memory के लिए (`IOISSYSTEM` या आपका पासवर्ड)
- `ALLOWED_ORIGINS` — (वैकल्पिक) यदि आप कस्टम डोमेन जोड़ें
