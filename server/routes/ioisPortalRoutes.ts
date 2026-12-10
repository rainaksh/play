import type express from 'express';
import crypto from 'crypto';
import type { SiteConfig } from '../../server';
import { isSafeHttpOrMediaUrl } from '../security';

export interface HomeSliderPhotoRecord {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  uploadedAt: string;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  telegramOrPhone?: string;
  subject: string;
  message: string;
  createdAt: string;
  telegramSent?: boolean;
}

export interface IoisPortalDeps {
  getSiteConfig: () => SiteConfig;
  setSiteConfig: (next: SiteConfig) => void;
  getContactMessages: () => ContactMessageRecord[];
  setContactMessages: (next: ContactMessageRecord[]) => void;
  verifyAdminToken: (authHeader?: string) => boolean;
  saveState: () => void;
  broadcastWs: ((message: { type: string; payload: unknown }) => void) | null;
  authRateLimiter: express.RequestHandler;
}

export async function sendTelegramNotification(text: string): Promise<{
  sent: boolean;
  configured: boolean;
  error?: string;
}> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return { sent: false, configured: false };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 3800),
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      return { sent: false, configured: true, error: `Telegram HTTP ${resp.status}` };
    }
    return { sent: true, configured: true };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Telegram network error',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function registerIoisPortalRoutes(
  app: express.Express,
  deps: IoisPortalDeps
) {
  // 1. 7-Photo Home Slider Management
  app.get('/api/home-slider', (_req, res) => {
    const cfg = deps.getSiteConfig();
    return res.json({
      photos: Array.isArray(cfg.homeSliderPhotos) ? cfg.homeSliderPhotos : [],
    });
  });

  app.post('/api/admin/home-slider', (req, res) => {
    if (!deps.verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const body = (req.body || {}) as {
      imageUrl?: unknown;
      title?: unknown;
      linkUrl?: unknown;
      naturalWidth?: unknown;
      naturalHeight?: unknown;
    };

    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
    if (
      !imageUrl ||
      imageUrl.length > 1600000 ||
      !isSafeHttpOrMediaUrl(imageUrl, { allowRelativeAsset: true })
    ) {
      return res.status(400).json({
        error: 'Valid image URL or uploaded image (PNG/JPG/WEBP under ~1.2MB) is required.',
      });
    }

    const cfg = deps.getSiteConfig();
    const currentPhotos = Array.isArray(cfg.homeSliderPhotos) ? cfg.homeSliderPhotos : [];
    if (currentPhotos.length >= 7) {
      return res.status(400).json({
        error: 'Maximum 7 Home Slider photos allowed. Delete one before adding another.',
      });
    }

    let safeLink: string | undefined;
    if (typeof body.linkUrl === 'string' && body.linkUrl.trim()) {
      try {
        const parsed = new URL(body.linkUrl.trim());
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          safeLink = parsed.toString();
        }
      } catch {
        // ignore invalid link URL
      }
    }

    const nextPhoto: HomeSliderPhotoRecord = {
      id: `sld_${crypto.randomBytes(5).toString('hex')}`,
      title:
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 120)
          : `Promo Slide ${currentPhotos.length + 1}`,
      imageUrl,
      linkUrl: safeLink,
      naturalWidth: Number.isFinite(Number(body.naturalWidth))
        ? Math.max(50, Math.round(Number(body.naturalWidth)))
        : undefined,
      naturalHeight: Number.isFinite(Number(body.naturalHeight))
        ? Math.max(50, Math.round(Number(body.naturalHeight)))
        : undefined,
      uploadedAt: new Date().toISOString(),
    };

    const nextCfg: SiteConfig = {
      ...cfg,
      homeSliderPhotos: [...currentPhotos, nextPhoto],
    };
    deps.setSiteConfig(nextCfg);
    deps.saveState();
    deps.broadcastWs?.({ type: 'site:config', payload: nextCfg });

    return res.status(201).json({
      ok: true,
      photo: nextPhoto,
      photos: nextCfg.homeSliderPhotos,
    });
  });

  app.delete('/api/admin/home-slider/:id', (req, res) => {
    if (!deps.verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const targetId = String(req.params.id || '').trim();
    const cfg = deps.getSiteConfig();
    const currentPhotos = Array.isArray(cfg.homeSliderPhotos) ? cfg.homeSliderPhotos : [];
    const nextPhotos = currentPhotos.filter((p) => p.id !== targetId);
    const nextCfg: SiteConfig = {
      ...cfg,
      homeSliderPhotos: nextPhotos,
    };
    deps.setSiteConfig(nextCfg);
    deps.saveState();
    deps.broadcastWs?.({ type: 'site:config', payload: nextCfg });

    return res.json({ ok: true, photos: nextPhotos });
  });

  // 2. Contact Us Form + Telegram Alert
  app.post('/api/contact', deps.authRateLimiter, async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = String(body.name || '').trim().slice(0, 100);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const telegramOrPhone = String(body.telegramOrPhone || '').trim().slice(0, 80);
    const subject = String(body.subject || 'General Inquiry').trim().slice(0, 140);
    const message = String(body.message || '').trim().slice(0, 2000);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (message.length < 5) {
      return res.status(400).json({ error: 'Please enter a clear message (min 5 chars).' });
    }

    const tgResult = await sendTelegramNotification(
      `📩 IOIS Contact Inquiry\nName: ${name}\nEmail: ${email}\nContact: ${telegramOrPhone || 'N/A'}\nSubject: ${subject}\nMessage: ${message}`
    );

    const record: ContactMessageRecord = {
      id: `cnt_${crypto.randomBytes(5).toString('hex')}`,
      name,
      email,
      telegramOrPhone: telegramOrPhone || undefined,
      subject,
      message,
      createdAt: new Date().toISOString(),
      telegramSent: tgResult.sent,
    };

    const nextList = [record, ...deps.getContactMessages()].slice(0, 300);
    deps.setContactMessages(nextList);
    deps.saveState();

    return res.status(201).json({
      ok: true,
      entry: record,
      telegramSent: tgResult.sent,
      telegramConfigured: tgResult.configured,
    });
  });

  app.get('/api/admin/contact-messages', (req, res) => {
    if (!deps.verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    return res.json({
      messages: deps.getContactMessages(),
      telegramConfigured: Boolean(
        (process.env.TELEGRAM_BOT_TOKEN || '').trim() &&
          (process.env.TELEGRAM_CHAT_ID || '').trim()
      ),
    });
  });
}
