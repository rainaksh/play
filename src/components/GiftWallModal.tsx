import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, HelpCircle, Lock, Shield, Star } from 'lucide-react';
import {
  GIFT_BADGES,
  getGiftStars,
  normalizeGiftId,
  UNIFIED_GIFT_CATALOG,
  UnifiedGiftItem,
} from '../utils/rgnGiftRegistry';
import { resolvePlayerAvatar } from '../services/storage';
import { UserProfile } from '../types';
import { GiftArtwork } from './GiftArtwork';

export interface GiftWallEntry {
  count: number;
  topSenderName?: string;
}

interface ReceivedHistoryEntry {
  id: string;
  giftId: string;
  giftName: string;
  senderName: string;
  count: number;
  charmBoost: number;
  receivedCoins: number;
  isPrivate?: boolean;
  timestamp: string;
}

interface GiftWallModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  giftCounts: Record<string, number>;
  receivedHistory?: ReceivedHistoryEntry[];
  onSelectGiftToSend: (gift: UnifiedGiftItem) => void;
  onOpenAboutGift: () => void;
}

export const GiftWallModal: React.FC<GiftWallModalProps> = ({
  isOpen,
  onClose,
  user,
  giftCounts,
  receivedHistory = [],
  onSelectGiftToSend,
  onOpenAboutGift,
}) => {
  const [activeTab, setActiveTab] = useState<'wall' | 'badge' | 'received'>('wall');
  const [showHistory, setShowHistory] = useState(false);

  const normalizedCounts = useMemo(() => {
    const out: Record<string, number> = {};
    Object.entries(giftCounts || {}).forEach(([k, v]) => {
      const nk = normalizeGiftId(k);
      out[nk] = (out[nk] || 0) + (Number(v) || 0);
    });
    return out;
  }, [giftCounts]);

  const { litCount, totalStars, maxStars } = useMemo(() => {
    let lit = 0;
    let stars = 0;
    for (const g of UNIFIED_GIFT_CATALOG) {
      const c = normalizedCounts[g.id] || 0;
      if (c > 0) {
        lit += 1;
        stars += getGiftStars(c, g.isSpecial);
      }
    }
    return {
      litCount: lit,
      totalStars: stars,
      maxStars: UNIFIED_GIFT_CATALOG.length * 3,
    };
  }, [normalizedCounts]);

  if (!isOpen) return null;

  const charmPoints = user.charmPoints || 0;
  const nextMilestone = Math.max(1000, Math.ceil((charmPoints + 1) / 1000) * 1000);
  const progressPct = Math.min(100, Math.round((charmPoints / nextMilestone) * 100));
  const charmRemaining = Math.max(0, nextMilestone - charmPoints);

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#0e101c] text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Gift Wall"
    >
      {/* Top Header */}
      <div className="shrink-0 bg-gradient-to-b from-[#1a182d] to-[#111322] border-b border-white/10">
        <div className="max-w-lg mx-auto px-4 pt-3 pb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-base font-black tracking-wide">Gift</h2>
          <button
            type="button"
            onClick={onOpenAboutGift}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="About Gift"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>

        {/* User Row */}
        <div className="max-w-lg mx-auto px-4 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={resolvePlayerAvatar(user.avatarUrl)}
              alt={user.name}
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-400/80"
            />
            <div className="min-w-0">
              <div className="text-sm font-black truncate">{user.name}</div>
              <div className="text-[10px] font-mono text-slate-400">ID: {user.shortUserId}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="px-3.5 py-1 rounded-full border border-white/30 text-xs font-bold hover:bg-white/10 shrink-0"
          >
            {showHistory ? 'Close' : 'History'}
          </button>
        </div>

        {/* Stats Card */}
        <div className="max-w-lg mx-auto px-4 pb-3">
          <div className="rounded-2xl bg-gradient-to-br from-[#23253a] to-[#191b2b] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-lg font-black tabular-nums">
                    {litCount}
                    <span className="text-xs font-semibold text-slate-400">
                      /{UNIFIED_GIFT_CATALOG.length}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">Gift</div>
                </div>
                <div>
                  <div className="text-lg font-black tabular-nums">
                    {totalStars}
                    <span className="text-xs font-semibold text-slate-400">/{maxStars}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Star</div>
                </div>
              </div>

              {/* Metallic Shield Level Badge */}
              <div className="relative w-14 h-16 rounded-xl bg-gradient-to-b from-slate-600 to-slate-800 border-2 border-slate-400/70 flex flex-col items-center justify-center shadow-lg">
                <Star className="w-6 h-6 text-white fill-white/90" />
                <span className="text-[11px] font-black tabular-nums text-amber-300 leading-none mt-0.5">
                  {totalStars}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span>
                  {charmPoints.toLocaleString()}
                  <span className="text-slate-400">/{nextMilestone.toLocaleString()}</span>
                </span>
                <span className="text-rose-400 font-bold">Lv.{user.level}</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-300">
                Need <strong className="text-rose-400">{charmRemaining.toLocaleString()}</strong>{' '}
                more Charm to level up
              </div>
            </div>
          </div>
        </div>

        {/* 3 Navigation Tabs */}
        <div className="max-w-lg mx-auto px-4 flex items-center justify-around">
          {[
            { id: 'wall' as const, label: 'Gift Wall' },
            { id: 'badge' as const, label: 'Gift Badge' },
            { id: 'received' as const, label: 'Received' },
          ].map((tab) => {
            const active = !showHistory && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setShowHistory(false);
                  setActiveTab(tab.id);
                }}
                className={`relative pb-3 text-xs sm:text-sm font-extrabold transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-rose-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto px-3 py-4 pb-10">
          {showHistory ? (
            <div className="space-y-2.5">
              <h3 className="text-sm font-black text-amber-300 px-1">Gift History</h3>
              {receivedHistory.length === 0 ? (
                <div className="py-12 px-5 text-center rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex justify-center">
                    <GiftArtwork giftId="rose" size={48} greyscale />
                  </div>
                  <div className="text-sm font-black text-white">No gift history yet</div>
                  <p className="text-xs text-slate-400">
                    Send or receive your first gift to light up your wall and earn Charm!
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectGiftToSend(UNIFIED_GIFT_CATALOG[0])}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-xs font-black text-white shadow hover:brightness-110"
                  >
                    Send First Gift
                  </button>
                </div>
              ) : (
                receivedHistory.map((h) => (
                  <div
                    key={h.id}
                    className="p-3 rounded-2xl bg-[#191b2e] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GiftArtwork giftId={h.giftId} size={38} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {h.giftName} ×{h.count}{' '}
                          {h.isPrivate && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-700 text-[9px] text-amber-200 ml-1">
                              <Lock className="w-2.5 h-2.5" /> Private
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          From {h.isPrivate ? 'Anonymous' : h.senderName} · {h.timestamp}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono shrink-0">
                      <div className="text-emerald-400 font-bold">+{h.receivedCoins}c</div>
                      <div className="text-pink-400">+{h.charmBoost} Charm</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : activeTab === 'wall' ? (
            <>
              <div className="text-center text-xs font-semibold text-slate-400 mb-3">
                ✦ The gift is waiting to be lit ✦
              </div>

              {/* Exact 4-Column Gift Wall Grid (Greyscale until Lit!) */}
              <div className="grid grid-cols-4 gap-2">
                {UNIFIED_GIFT_CATALOG.map((gift) => {
                  const count = normalizedCounts[gift.id] || 0;
                  const lit = count > 0;
                  const stars = getGiftStars(count, gift.isSpecial);
                  return (
                    <div
                      key={gift.id}
                      className={`rounded-2xl p-2 flex flex-col items-center justify-between gap-1.5 border text-center relative overflow-hidden ${
                        lit
                          ? 'bg-gradient-to-b from-[#292244] to-[#1a182e] border-amber-400/50 shadow-lg shadow-amber-500/10'
                          : 'bg-[#171929] border-white/10'
                      }`}
                    >
                      {lit && (
                        <div className="absolute top-1 left-1 right-1 flex items-center justify-between text-[9px] font-bold">
                          <span className="flex items-center">
                            {Array.from({ length: stars }).map((_, i) => (
                              <Star
                                key={i}
                                className="w-2.5 h-2.5 text-amber-400 fill-amber-400"
                              />
                            ))}
                          </span>
                          <span className="px-1 rounded bg-black/50 text-amber-200 font-mono">
                            ×{count}
                          </span>
                        </div>
                      )}

                      <div className="pt-2 pb-0.5 flex items-center justify-center min-h-[54px]">
                        <GiftArtwork giftId={gift.id} size={46} greyscale={!lit} />
                      </div>

                      <div className="text-[10px] font-bold text-slate-100 leading-tight truncate w-full">
                        {gift.name}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectGiftToSend(gift)}
                        className="w-full py-1 rounded-full bg-gradient-to-r from-[#ff6a8f] to-[#ff4d79] hover:brightness-110 active:scale-95 text-white text-[10px] font-black shadow"
                      >
                        Send
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : activeTab === 'badge' ? (
            <div className="space-y-3">
              {GIFT_BADGES.map((badge) => {
                const owned = badge.requiredGiftIds.filter((gid) => (normalizedCounts[gid] || 0) > 0);
                const unlocked = owned.length === badge.requiredGiftIds.length;
                return (
                  <div
                    key={badge.id}
                    className={`rounded-2xl p-4 border flex items-center gap-3.5 ${
                      unlocked
                        ? 'bg-gradient-to-r from-[#2c2147] to-[#1a182d] border-amber-400/60'
                        : 'bg-[#171929] border-white/10'
                    }`}
                  >
                    <div
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${badge.accent} flex items-center justify-center shrink-0 ${
                        unlocked ? 'shadow-lg' : 'grayscale opacity-50'
                      }`}
                    >
                      {unlocked ? (
                        <Award className="w-7 h-7 text-white" />
                      ) : (
                        <Shield className="w-7 h-7 text-white/80" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-black">{badge.name}</div>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                            unlocked
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-slate-300'
                          }`}
                        >
                          {owned.length}/{badge.requiredGiftIds.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{badge.description}</p>
                      <div className="flex items-center gap-1.5 mt-2">
                        {badge.requiredGiftIds.map((gid) => (
                          <GiftArtwork
                            key={gid}
                            giftId={gid}
                            size={26}
                            greyscale={!(normalizedCounts[gid] || 0)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {receivedHistory.filter((h) => !h.isPrivate).length === 0 ? (
                <div className="py-14 px-5 text-center rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex justify-center">
                    <GiftArtwork giftId="heart_burst" size={50} greyscale />
                  </div>
                  <div className="text-sm font-black text-white">Waiting for your first public gift</div>
                  <p className="text-xs text-slate-400">
                    Share your Player ID ({user.shortUserId}) with friends or send a gift to start lighting up your wall.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectGiftToSend(UNIFIED_GIFT_CATALOG[0])}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-xs font-black text-white shadow hover:brightness-110"
                  >
                    Open Gift Sheet
                  </button>
                </div>
              ) : (
                receivedHistory
                  .filter((h) => !h.isPrivate)
                  .map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-2xl bg-[#191b2e] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <GiftArtwork giftId={h.giftId} size={40} />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">
                            {h.giftName} ×{h.count}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            Sent by {h.senderName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-mono shrink-0">
                        <div className="text-emerald-400 font-bold">+{h.receivedCoins}c</div>
                        <div className="text-pink-400">+{h.charmBoost} Charm</div>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
