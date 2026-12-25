import React, { useEffect, useState } from 'react';
import { Coins, Heart, Sparkles } from 'lucide-react';
import { LiveGiftEffectPayload } from '../utils/rgnGiftRegistry';
import { realtimeHub } from '../lib/realtimeClient';
import { resolvePlayerAvatar } from '../services/storage';
import { soundEngine } from '../utils/sound';
import { GiftArtwork } from './GiftArtwork';

const LOCAL_GIFT_EVENT_NAME = 'rgn:live-gift-effect';

export function emitLocalLiveGift(evt: LiveGiftEffectPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LiveGiftEffectPayload>(LOCAL_GIFT_EVENT_NAME, { detail: evt }));
}

interface FlyingGiftItem {
  id: string;
  giftId: string;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  endX: number;
  endY: number;
  toName: string;
  toAvatarUrl?: string;
  usingFallbackTarget: boolean;
  receiverCoins: number;
  charmGain: number;
  comboStreak: number;
}

interface FloatingParticle {
  id: string;
  emoji: string;
  leftPct: number;
  driftPx: number;
  durationMs: number;
  delayMs: number;
  sizeClass: string;
}

interface LiveGiftOverlayProps {
  currentUserId: string;
}

export const LiveGiftOverlay: React.FC<LiveGiftOverlayProps> = ({ currentUserId }) => {
  const [activeEvent, setActiveEvent] = useState<LiveGiftEffectPayload | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [flyingGifts, setFlyingGifts] = useState<FlyingGiftItem[]>([]);
  const [impactBursts, setImpactBursts] = useState<
    Array<{ id: string; x: number; y: number; receiverCoins: number; charmGain: number }>
  >([]);

  useEffect(() => {
    let seenIds = new Set<string>();
    let clearTimer: number | null = null;
    let particleTimer: number | null = null;

    const findTargetCoords = (toUid?: string) => {
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 780;

      if (toUid && typeof document !== 'undefined') {
        const candidates = Array.from(
          document.querySelectorAll<HTMLElement>(`[data-gift-target-uid="${CSS.escape(toUid)}"]`)
        );
        const visibleEl = candidates.find((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
        });
        if (visibleEl) {
          const r = visibleEl.getBoundingClientRect();
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            usingFallbackTarget: false,
          };
        }
      }

      // Fallback: sleek target avatar orb near top-center so the gift ALWAYS visibly enters the user's profile!
      return {
        x: vw / 2,
        y: Math.min(185, Math.max(135, vh * 0.22)),
        usingFallbackTarget: true,
      };
    };

    const triggerEffect = (evt: LiveGiftEffectPayload) => {
      if (!evt || !evt.id || seenIds.has(evt.id)) return;
      seenIds.add(evt.id);
      if (seenIds.size > 60) {
        seenIds = new Set(Array.from(seenIds).slice(-30));
      }

      setActiveEvent(evt);
      soundEngine.playCashSound();

      // 1. Launch Flying Real Gift Projectile STRAIGHT INTO the user's profile avatar!
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 780;
      const comboBtnEl = document.getElementById('rgn-combo-btn');
      const comboRect = comboBtnEl?.getBoundingClientRect();
      const startX =
        comboRect && comboRect.width > 0
          ? comboRect.left + comboRect.width / 2
          : vw * 0.5;
      const startY =
        comboRect && comboRect.height > 0
          ? comboRect.top + comboRect.height / 2
          : vh - 96;

      const targetPos = findTargetCoords(evt.toUid);
      const flyId = `fly_${evt.id}_${Date.now()}`;
      const flyItem: FlyingGiftItem = {
        id: flyId,
        giftId: evt.giftId,
        startX,
        startY,
        deltaX: targetPos.x - startX,
        deltaY: targetPos.y - startY,
        endX: targetPos.x,
        endY: targetPos.y,
        toName: evt.toName,
        toAvatarUrl: evt.toAvatarUrl,
        usingFallbackTarget: targetPos.usingFallbackTarget,
        receiverCoins: evt.receiverCoins,
        charmGain: evt.charmGain,
        comboStreak: evt.comboStreak || evt.quantity || 1,
      };

      setFlyingGifts((prev) => [...prev.slice(-6), flyItem]);

      // Fire absorption shockwave ring right as the flying gift enters the profile avatar (~880ms)
      window.setTimeout(() => {
        const impactId = `imp_${flyId}`;
        setImpactBursts((prev) => [
          ...prev.slice(-5),
          {
            id: impactId,
            x: targetPos.x,
            y: targetPos.y,
            receiverCoins: evt.receiverCoins,
            charmGain: evt.charmGain,
          },
        ]);
        window.setTimeout(() => {
          setImpactBursts((prev) => prev.filter((b) => b.id !== impactId));
        }, 950);
      }, 860);

      window.setTimeout(() => {
        setFlyingGifts((prev) => prev.filter((f) => f.id !== flyId));
      }, 1550);

      // 2. Ambient Floating Flirting Hearts Shower
      const flirtEmojis = ['💖', '✨', '💕', '😍'];
      const count = evt.quantity >= 10 || (evt.comboStreak || 1) >= 10 ? 10 : 6;
      const nextParticles: FloatingParticle[] = Array.from({ length: count }).map((_, i) => ({
        id: `${evt.id}_p_${i}`,
        emoji: flirtEmojis[i % flirtEmojis.length],
        leftPct: 12 + (i * 76) / Math.max(1, count - 1) + (Math.random() * 6 - 3),
        driftPx: Math.round((i % 2 === 0 ? 1 : -1) * (16 + Math.random() * 30)),
        durationMs: 2200 + Math.round(Math.random() * 900),
        delayMs: i * 90,
        sizeClass: i % 2 === 0 ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl',
      }));
      setParticles(nextParticles);

      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setActiveEvent((curr) => (curr?.id === evt.id ? null : curr));
      }, 5200);

      if (particleTimer) window.clearTimeout(particleTimer);
      particleTimer = window.setTimeout(() => {
        setParticles([]);
      }, 3900);
    };

    const unsubWs = realtimeHub.subscribe((msg) => {
      if (msg.type === 'gift:live_effect' && msg.payload) {
        triggerEffect(msg.payload as LiveGiftEffectPayload);
      }
    });

    const onLocal = (e: Event) => {
      const custom = e as CustomEvent<LiveGiftEffectPayload>;
      if (custom.detail) triggerEffect(custom.detail);
    };
    window.addEventListener(LOCAL_GIFT_EVENT_NAME, onLocal);

    return () => {
      unsubWs();
      window.removeEventListener(LOCAL_GIFT_EVENT_NAME, onLocal);
      if (clearTimer) window.clearTimeout(clearTimer);
      if (particleTimer) window.clearTimeout(particleTimer);
    };
  }, []);

  if (!activeEvent && particles.length === 0 && flyingGifts.length === 0 && impactBursts.length === 0) {
    return null;
  }

  const isSender = Boolean(activeEvent && activeEvent.fromUid === currentUserId);
  const isReceiver = Boolean(activeEvent && activeEvent.toUid === currentUserId);
  const latestFallbackTarget = [...flyingGifts].reverse().find((f) => f.usingFallbackTarget);

  return (
    <div className="fixed inset-0 z-[70] pointer-events-none overflow-hidden">
      {/* Floating Hearts Shower */}
      {particles.map((p) => (
        <span
          key={p.id}
          className={`gift-float-particle fixed bottom-6 select-none drop-shadow-[0_4px_12px_rgba(244,63,94,0.45)] ${p.sizeClass}`}
          style={{
            left: `${Math.max(4, Math.min(92, p.leftPct))}%`,
            ['--gift-drift-x' as string]: `${p.driftPx}px`,
            ['--gift-dur' as string]: `${p.durationMs}ms`,
            ['--gift-delay' as string]: `${p.delayMs}ms`,
          }}
        >
          {p.emoji}
        </span>
      ))}

      {/* Fallback Receiver Profile Orb when receiver avatar is not visible on screen */}
      {latestFallbackTarget && (
        <div
          className="fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 gift-target-orb-pop"
          style={{ left: `${latestFallbackTarget.endX}px`, top: `${latestFallbackTarget.endY}px` }}
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 bg-gradient-to-tr from-rose-500 via-amber-400 to-pink-500 shadow-[0_0_28px_rgba(244,63,94,0.65)]">
            <img
              src={resolvePlayerAvatar(latestFallbackTarget.toAvatarUrl)}
              alt={latestFallbackTarget.toName}
              className="w-full h-full rounded-full object-cover bg-slate-950 border-2 border-white/90"
            />
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-amber-400/60 text-white text-[10px] font-extrabold shadow-md whitespace-nowrap">
            {latestFallbackTarget.toName}
          </span>
        </div>
      )}

      {/* Flying Real Gift Projectiles arcing directly INTO the user's profile avatar! */}
      {flyingGifts.map((f) => (
        <div
          key={f.id}
          className="gift-fly-to-avatar fixed -translate-x-1/2 -translate-y-1/2"
          style={{
            left: `${f.startX}px`,
            top: `${f.startY}px`,
            ['--fly-dx' as string]: `${f.deltaX}px`,
            ['--fly-dy' as string]: `${f.deltaY}px`,
          }}
        >
          <div className="relative drop-shadow-[0_10px_22px_rgba(244,63,94,0.65)]">
            <GiftArtwork giftId={f.giftId} size={62} />
            {f.comboStreak > 1 && (
              <span className="absolute -top-2 -right-3 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow">
                ×{f.comboStreak}
              </span>
            )}
          </div>
        </div>
      ))}

      {/* Absorption Shockwave Ring & +Coins / +Charm Pop RIGHT ON the user's profile avatar */}
      {impactBursts.map((b) => (
        <div
          key={b.id}
          className="fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center"
          style={{ left: `${b.x}px`, top: `${b.y}px` }}
        >
          <span className="w-20 h-20 rounded-full border-4 border-amber-300 gift-absorb-ring" />
          <div className="absolute -top-9 px-2.5 py-1 rounded-full bg-slate-950/95 border border-emerald-400/70 text-[10px] font-mono font-black text-emerald-300 shadow-lg whitespace-nowrap gift-impact-pop">
            {b.receiverCoins > 0 ? `+${b.receiverCoins}c ` : ''}+{b.charmGain}✨
          </div>
        </div>
      ))}

      {/* Live Gift & Real Coins Return Message Banner */}
      {activeEvent && (
        <div className="fixed top-3 sm:top-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[460px] max-w-full">
          <div
            key={activeEvent.id}
            className="gift-live-banner rounded-2xl border border-rose-300/60 dark:border-amber-400/50 bg-slate-950/95 text-white shadow-[0_18px_45px_-12px_rgba(244,63,94,0.55)] overflow-hidden"
          >
            <div className="p-2.5 sm:p-3 bg-gradient-to-r from-rose-600/95 via-pink-600/95 to-amber-500/95 flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-950/25 border border-white/30 flex items-center justify-center shrink-0">
                <GiftArtwork giftId={activeEvent.giftId} size={42} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black tracking-wide uppercase">
                  <Heart className="w-3.5 h-3.5 fill-white shrink-0" />
                  <span className="truncate">{activeEvent.fromName}</span>
                  <span className="opacity-80">→</span>
                  <span className="truncate">{activeEvent.toName}</span>
                  {(activeEvent.comboStreak || activeEvent.quantity) > 1 && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-950/55 text-amber-300 text-[10px]">
                      COMBO ×{activeEvent.comboStreak || activeEvent.quantity}
                    </span>
                  )}
                </div>
                <div className="text-xs font-extrabold text-white mt-0.5 truncate">
                  {activeEvent.giftName} · &ldquo;{activeEvent.flirtLine}&rdquo;
                </div>
              </div>
            </div>

            <div className="px-3.5 py-1.5 bg-slate-950/95 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono font-bold">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  Sender: -{activeEvent.senderNetDeduct}c
                  {activeEvent.senderCashback > 0
                    ? ` (+${activeEvent.senderCashback}c back)`
                    : ''}
                </span>
                {activeEvent.receiverCoins > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1">
                    <Coins className="w-3 h-3" />
                    <span>Receiver: +{activeEvent.receiverCoins}c</span>
                  </span>
                )}
              </div>
              <span className="text-amber-300 inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>+{activeEvent.charmGain} Charm</span>
              </span>
            </div>

            {(isSender || isReceiver) && (
              <div
                className={`px-3.5 py-1 text-[10.5px] font-bold flex items-center justify-between gap-2 ${
                  isReceiver
                    ? 'bg-emerald-950/90 text-emerald-200 border-t border-emerald-500/30'
                    : 'bg-slate-900 text-amber-200 border-t border-white/10'
                }`}
              >
                <span>
                  {isReceiver
                    ? `🎉 +${activeEvent.receiverCoins} Real Coins credited to your wallet!`
                    : `Paid -${activeEvent.grossCost}c${
                        activeEvent.senderCashback > 0
                          ? ` + ${activeEvent.senderCashback}c return = -${activeEvent.senderNetDeduct}c net`
                          : ''
                      }`}
                </span>
                <span className="font-mono shrink-0">
                  Bal:{' '}
                  {isReceiver
                    ? activeEvent.receiverBalanceAfter ?? ''
                    : activeEvent.senderBalanceAfter}{' '}
                  c
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
