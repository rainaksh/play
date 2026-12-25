import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { calculateGiftBreakdown, getComboCashbackPct, UnifiedGiftItem } from '../utils/rgnGiftRegistry';
import { auth } from '../lib/firebase';
import { LiveApi } from '../lib/realtimeClient';
import { FirestoreService } from '../services/firestoreService';
import { ServerUserRecord, UserProfile } from '../types';
import { soundEngine } from '../utils/sound';
import { GiftArtwork } from './GiftArtwork';
import { emitLocalLiveGift } from './LiveGiftOverlay';

export interface ActiveComboSession {
  gift: UnifiedGiftItem;
  toUid?: string;
  toName: string;
  flirtLine: string;
  roomId?: string;
  count: number;
  lastSentAt: number;
}

const COMBO_EVENT_NAME = 'rgn:start-gift-combo';
const COMBO_DURATION_MS = 5500;

export function emitStartGiftCombo(session: Omit<ActiveComboSession, 'lastSentAt'>) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<ActiveComboSession>(COMBO_EVENT_NAME, {
      detail: { ...session, lastSentAt: Date.now() },
    })
  );
}

interface GiftComboLauncherProps {
  user: UserProfile;
  coinsBalance: number;
  playerToken: string | null;
  onApplyServerUser: (srvUser: ServerUserRecord) => void;
  onNotify: (
    title: string,
    message: string,
    type?: 'reward' | 'security' | 'social'
  ) => void;
  onOpenGoldShop?: () => void;
}

export const GiftComboLauncher: React.FC<GiftComboLauncherProps> = ({
  user,
  coinsBalance,
  playerToken,
  onApplyServerUser,
  onNotify,
  onOpenGoldShop,
}) => {
  const [combo, setCombo] = useState<ActiveComboSession | null>(null);
  const [progress, setProgress] = useState<number>(1);
  const [sending, setSending] = useState(false);
  const [popKey, setPopKey] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const onStart = (e: Event) => {
      const detail = (e as CustomEvent<ActiveComboSession>).detail;
      if (!detail || !detail.gift) return;
      setCombo({ ...detail, lastSentAt: Date.now() });
      setProgress(1);
      setPopKey((k) => k + 1);
    };
    window.addEventListener(COMBO_EVENT_NAME, onStart);
    return () => window.removeEventListener(COMBO_EVENT_NAME, onStart);
  }, []);

  // Smooth countdown ring timer
  useEffect(() => {
    if (!combo) return;
    const tick = () => {
      const elapsed = Date.now() - combo.lastSentAt;
      const rem = Math.max(0, 1 - elapsed / COMBO_DURATION_MS);
      setProgress(rem);
      if (rem <= 0) {
        setCombo(null);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [combo]);

  if (!combo) return null;

  const nextStreak = combo.count + 1;
  const cashbackPct = getComboCashbackPct(nextStreak);
  const r = 38;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - progress);

  const handleComboTap = async () => {
    if (sending) return;
    const canUseCloud = Boolean(auth.currentUser?.emailVerified);
    if (!playerToken && !canUseCloud) {
      onNotify('Sign In Required', 'Please sign in with Google to keep sending combo gifts.', 'security');
      setCombo(null);
      return;
    }
    if (coinsBalance < combo.gift.costCoins) {
      onNotify(
        'Insufficient Coins',
        `Need ${combo.gift.costCoins} Coins for next ${combo.gift.name} combo!`,
        'reward'
      );
      setCombo(null);
      onOpenGoldShop?.();
      return;
    }

    // Immediately reset countdown ring & pop animation for snappy combo feel!
    setSending(true);
    setPopKey((k) => k + 1);
    setCombo((curr) =>
      curr ? { ...curr, lastSentAt: Date.now() } : null
    );
    soundEngine.playClick();

    try {
      let confirmedStreak = nextStreak;
      if (playerToken) {
        const res = await LiveApi.sendVirtualGift(
          {
            fromUid: user.id,
            toUid: combo.toUid,
            toName: combo.toName,
            giftId: combo.gift.id,
            giftName: combo.gift.name,
            giftIcon: combo.gift.icon,
            costCoins: combo.gift.costCoins,
            charmBoost: combo.gift.charmBoost,
            comboCount: 1,
            flirtLine: combo.flirtLine,
            roomId: combo.roomId,
          },
          playerToken
        );

        if (res.user) onApplyServerUser(res.user);
        if (res.liveGiftEvent) emitLocalLiveGift(res.liveGiftEvent);
        confirmedStreak = res.comboStreak || nextStreak;
      } else {
        const isSelf = !combo.toUid || combo.toUid === user.id;
        const calc = calculateGiftBreakdown(
          combo.gift.costCoins,
          combo.gift.charmBoost,
          1,
          isSelf
        );
        const cloudRes = await FirestoreService.sendGiftViaFirestore({
          user,
          toUid: combo.toUid,
          toName: combo.toName,
          giftId: combo.gift.id,
          giftName: combo.gift.name,
          giftIcon: combo.gift.icon,
          quantity: 1,
          grossCost: calc.grossCost,
          senderCashback: calc.senderCashback,
          senderNetDeduct: calc.senderNetDeduct,
          receiverCoins: calc.receiverCoins,
          charmGain: calc.charmGain,
          isPrivate: false,
          roomId: combo.roomId,
          flirtLine: combo.flirtLine,
          comboStreak: nextStreak,
        });

        onApplyServerUser({
          uid: user.id,
          shortUserId: user.shortUserId,
          fixedRoomId: user.fixedRoomId || '0001',
          fixedGamingId: user.fixedGamingId || 'GM0001',
          username: user.username,
          name: user.name,
          email: user.email || '',
          avatarUrl: user.avatarUrl,
          avatarFrame: user.avatarFrame,
          equippedSkin: user.equippedSkin,
          freeFireUid: user.freeFireUid,
          pubgBgmiId: user.pubgBgmiId,
          wePlayId: user.wePlayId,
          payoutUpiId: user.payoutUpiId,
          role: user.role === 'admin' ? 'admin' : 'user',
          tier: user.tier,
          membershipTier: user.membershipTier,
          kycStatus: user.kycStatus,
          approvalStatus: user.approvalStatus || 'approved',
          coinsBalance: cloudRes.coinsBalanceAfter,
          xp: cloudRes.xpAfter,
          level: user.level,
          charmPoints: cloudRes.charmPointsAfter,
          activeness: cloudRes.activenessAfter,
          gamesPlayed: user.gamesPlayed || 0,
          gamesWon: user.gamesWon || 0,
          winStreak: user.winStreak || 0,
          joinedDate: user.joinedDate,
          lastActiveAt: cloudRes.timestamp,
          lastModuleUsed: 'Gift Combo',
          totalActionsCount: 1,
          privacyPrefs: user.privacyPrefs || {
            showCity: true,
            showBio: true,
            showRoomId: true,
            showGamingStats: true,
          },
        });

        emitLocalLiveGift({
          id: cloudRes.eventId,
          giftId: combo.gift.id,
          giftName: combo.gift.name,
          giftIcon: combo.gift.icon,
          category: combo.gift.category,
          fromUid: user.id,
          fromName: user.name,
          toUid: combo.toUid,
          toName: combo.toName,
          quantity: 1,
          comboStreak: nextStreak,
          grossCost: calc.grossCost,
          senderCashback: calc.senderCashback,
          senderNetDeduct: calc.senderNetDeduct,
          receiverCoins: calc.receiverCoins,
          charmGain: calc.charmGain,
          flirtLine: combo.flirtLine,
          senderBalanceAfter: cloudRes.coinsBalanceAfter,
          timestamp: cloudRes.timestamp,
        });
      }

      setCombo((curr) =>
        curr
          ? {
              ...curr,
              count: confirmedStreak,
              lastSentAt: Date.now(),
            }
          : null
      );
    } catch (err) {
      onNotify(
        'Combo Stopped',
        err instanceof Error ? err.message : 'Unable to send combo gift.',
        'security'
      );
      setCombo(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed right-3 bottom-[max(9rem,calc(8rem+env(safe-area-inset-bottom)))] z-[55] flex flex-col items-center gap-1.5 select-none">
      {/* Close / Cancel Combo */}
      <button
        type="button"
        onClick={() => setCombo(null)}
        aria-label="Stop combo"
        className="absolute -top-2 -left-2 z-10 w-6 h-6 rounded-full bg-slate-950 text-white border border-white/40 flex items-center justify-center shadow"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Main Circular Countdown Tap-to-Combo Button */}
      <button
        id="rgn-combo-btn"
        key={popKey}
        type="button"
        onClick={() => void handleComboTap()}
        className="combo-btn-pop relative w-[86px] h-[86px] rounded-full bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 shadow-[0_12px_32px_rgba(244,63,94,0.68)] flex items-center justify-center active:scale-90 transition-transform"
        aria-label={`Send another ${combo.gift.name} combo`}
      >
        <svg
          width="86"
          height="86"
          viewBox="0 0 86 86"
          className="absolute inset-0 -rotate-90 pointer-events-none"
        >
          <circle
            cx="43"
            cy="43"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="5"
          />
          <circle
            cx="43"
            cy="43"
            r={r}
            fill="none"
            stroke="#fef08a"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div className="flex flex-col items-center justify-center z-10">
          <GiftArtwork giftId={combo.gift.id} size={40} />
          <span className="text-[10px] font-black text-white uppercase tracking-wide -mt-1 drop-shadow">
            TAP!
          </span>
        </div>

        {/* Live Combo Count Pill */}
        <span className="absolute -top-2.5 -right-2 px-2 py-0.5 rounded-full bg-slate-950 border-2 border-amber-300 text-amber-300 text-xs font-black font-mono shadow-lg">
          ×{combo.count}
        </span>

        {/* Next Tap Cashback Return Pill */}
        {cashbackPct > 0 && (
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black whitespace-nowrap shadow">
            +{cashbackPct}% BACK
          </span>
        )}
      </button>

      <div className="px-2.5 py-0.5 rounded-full bg-slate-950/90 border border-amber-400/50 text-[10px] font-bold text-white shadow whitespace-nowrap max-w-[140px] truncate">
        {combo.gift.costCoins}c → {combo.toName}
      </div>
    </div>
  );
};
