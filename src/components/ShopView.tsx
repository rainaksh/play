import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BadgeCheck,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Frame,
  Gem,
  Heart,
  QrCode,
  Receipt,
  Shirt,
  ShoppingBag,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MembershipTier, ShopItem } from '../types';
import { SHOP_CATALOG } from '../data/catalog';
import vipShowcaseImg from '../assets/images/vip_store_showcase_1796489929686.webp';
import { soundEngine } from '../utils/sound';

export { SHOP_CATALOG };


const MEMBERSHIP_PASSES = [
  {
    id: 'platform_join_verified',
    badge: 'JOIN PASS',
    title: 'Platform Join Priority Pass',
    priceInr: 99,
    coins: 600,
    charms: 50,
    xp: 150,
    perks: 'Instant Approved Status + Emerald Frame + Member Title',
    accent: 'emerald' as const,
    icon: BadgeCheck,
  },
  {
    id: 'membership_vip',
    badge: 'VIP PROFILE',
    title: 'VIP Profile Membership',
    priceInr: 199,
    coins: 1500,
    charms: 300,
    xp: 400,
    perks: 'VIP Crown Badge + Royal Gold Halo Frame + VIP Lobby Flair',
    accent: 'amber' as const,
    icon: Crown,
  },
  {
    id: 'membership_premium',
    badge: 'PREMIUM LEGEND',
    title: 'Premium Legend Membership',
    priceInr: 499,
    coins: 4500,
    charms: 900,
    xp: 1000,
    perks: 'Mythic Diamond Frame + Velvet VIP Skin + Approved Account',
    accent: 'cyan' as const,
    icon: Gem,
  },
];

interface ShopViewProps {
  coinsBalance: number;
  charmPoints: number;
  membershipTier?: MembershipTier;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  ownedRingIds: string[];
  equippedRingId: string | null;
  ownedFrameIds?: string[];
  equippedFrameId?: string | null;
  ownedSkinIds?: string[];
  equippedSkinId?: string | null;
  onBuyCharmPack: (item: ShopItem) => boolean;
  onBuyOrEquipRing: (item: ShopItem) => string;
  onBuyOrEquipFrame?: (item: ShopItem) => string;
  onBuyCoinsPack?: (item: ShopItem) => string;
  onBuyOrEquipSkinOrPowerup?: (item: ShopItem) => string;
  onOpenUpiPayment?: (planId?: string) => void;
}

export const ShopView: React.FC<ShopViewProps> = ({
  coinsBalance,
  charmPoints,
  membershipTier = 'FREE',
  approvalStatus = 'pending',
  ownedRingIds,
  equippedRingId,
  ownedFrameIds = ['frame_none', 'frame_emerald'],
  equippedFrameId = 'frame_none',
  ownedSkinIds = [],
  equippedSkinId = null,
  onBuyCharmPack,
  onBuyOrEquipRing,
  onBuyOrEquipFrame,
  onBuyCoinsPack,
  onBuyOrEquipSkinOrPowerup,
  onOpenUpiPayment,
}) => {
  const [filter, setFilter] = useState<
    'all' | 'membership' | 'coins_pack' | 'frame' | 'skin' | 'powerup' | 'charm_pack' | 'ring'
  >('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showcaseFailed, setShowcaseFailed] = useState(false);

  const items = SHOP_CATALOG.filter((item) => {
    if (filter === 'membership') return false;
    return filter === 'all' || item.type === filter;
  });

  const handleCharmPurchase = (item: ShopItem) => {
    const ok = onBuyCharmPack(item);
    if (ok) {
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.7 } });
      } catch {
        // silent
      }
      setStatusMessage(
        `Unlocked ${item.name}! +${item.charmBonus} Charms & +${item.xpBonus} XP added.`
      );
    } else {
      setStatusMessage(
        `Need ${item.priceCoins - coinsBalance} more Game Coins. Buy a Coins Pack via UPI QR or win matches!`
      );
    }
  };

  const handleAction = (item: ShopItem) => {
    if (item.type === 'charm_pack') {
      handleCharmPurchase(item);
      return;
    }
    if (item.type === 'ring') {
      const msg = onBuyOrEquipRing(item);
      soundEngine.playChime();
      setStatusMessage(msg);
      return;
    }
    if (item.type === 'frame') {
      const msg = onBuyOrEquipFrame
        ? onBuyOrEquipFrame(item)
        : 'Frame equipped!';
      soundEngine.playChime();
      setStatusMessage(msg);
      return;
    }
    if (item.type === 'coins_pack') {
      if (onOpenUpiPayment) {
        soundEngine.playClick();
        onOpenUpiPayment(item.paymentPlanId || item.id);
        return;
      }
      const msg = onBuyCoinsPack
        ? onBuyCoinsPack(item)
        : 'Open Official UPI QR to purchase Coins Pack.';
      setStatusMessage(msg);
      return;
    }
    const msg = onBuyOrEquipSkinOrPowerup
      ? onBuyOrEquipSkinOrPowerup(item)
      : `Unlocked ${item.name}!`;
    soundEngine.playChime();
    setStatusMessage(msg);
  };

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Unified Page Hero Header */}
      <div className="iois-hero-bar">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                IOIS PLAY Store · VIP Passes, UPI Coins, Frames &amp; 3D Rings
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 break-words">
                Official UPI QR (<span className="font-mono font-semibold text-emerald-300">8877490845@spicepay · Vikas Kumar</span>) for Platform Join, Coins Buy &amp; VIP / Premium Membership.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenUpiPayment && (
              <button
                type="button"
                onClick={() => onOpenUpiPayment('membership_vip')}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>UPI QR &amp; Receipts</span>
              </button>
            )}
            <span className="px-3 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-xs font-mono font-bold text-rose-300 inline-flex items-center gap-1 tabular-nums">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              <span>{charmPoints.toLocaleString()}</span>
            </span>
            <span className="px-3 py-2 rounded-xl bg-slate-800/90 border border-slate-700 text-xs font-mono font-bold text-amber-300 inline-flex items-center gap-1 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{coinsBalance.toLocaleString()}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="iois-card p-4 sm:p-6 space-y-5">
        {/* Category Filter */}
        <div className="iois-tab-strip-light scrollbar-none max-w-full">
          {[
            { id: 'all', label: 'All Store' },
            { id: 'membership', label: 'VIP & Premium' },
            { id: 'coins_pack', label: 'Coins Buy (₹)' },
            { id: 'frame', label: 'Avatar Frames' },
            { id: 'skin', label: 'Skins' },
            { id: 'powerup', label: 'Power-Ups' },
            { id: 'charm_pack', label: 'Charms' },
            { id: 'ring', label: '3D Rings' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`iois-tab-btn ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

      {statusMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {(filter === 'all' || filter === 'membership') && (
        <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 border border-slate-800 p-4 sm:p-5 space-y-4 text-white">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-bold uppercase">
                    Official UPI Gateway
                  </span>
                  <span className="text-[11px] font-mono text-emerald-300">
                    8877490845@spicepay · Vikas Kumar
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold mt-1">
                  Platform Join, VIP Profile &amp; Premium Legend Membership
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Instant verified QR checkout for priority approval, VIP Crown flair, Avatar Frames &amp; Coins Chests.
                </p>
              </div>
              <div className="text-xs font-mono bg-slate-900/90 border border-slate-700 px-3 py-1.5 rounded-xl shrink-0 self-start sm:self-center">
                Current Tier:{' '}
                <span
                  className={
                    membershipTier === 'PREMIUM'
                      ? 'text-cyan-300 font-extrabold'
                      : membershipTier === 'VIP'
                      ? 'text-amber-300 font-extrabold'
                      : 'text-slate-300 font-bold'
                  }
                >
                  {membershipTier}
                </span>
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="relative h-28 sm:h-32 rounded-xl overflow-hidden border border-amber-400/30 bg-slate-900 shadow-lg">
                {!showcaseFailed ? (
                  <img
                    src={vipShowcaseImg}
                    alt="IOIS PLAY VIP Crystal Trophy Showcase"
                    width={480}
                    height={270}
                    loading="lazy"
                    decoding="async"
                    onError={() => setShowcaseFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-amber-900/60 via-slate-900 to-emerald-950 flex items-center justify-center">
                    <Crown className="w-8 h-8 text-amber-400" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                <span className="absolute bottom-2 left-3 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300">
                  VIP &amp; Legend Vault
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {MEMBERSHIP_PASSES.map((pass) => {
              const PassIcon = pass.icon;
              const isAlreadyActive =
                (pass.id === 'platform_join_verified' && approvalStatus === 'approved') ||
                (pass.id === 'membership_vip' &&
                  (membershipTier === 'VIP' || membershipTier === 'PREMIUM')) ||
                (pass.id === 'membership_premium' && membershipTier === 'PREMIUM');

              const accentBadge =
                pass.accent === 'emerald'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : pass.accent === 'amber'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';

              const accentBtn =
                pass.accent === 'emerald'
                  ? 'btn-3d-emerald bg-emerald-600 hover:bg-emerald-500 text-white'
                  : pass.accent === 'amber'
                  ? 'btn-3d-amber bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'btn-3d-sky bg-cyan-500 hover:bg-cyan-400 text-slate-950';

              return (
                <div
                  key={pass.id}
                  className="rounded-xl bg-slate-900/85 border border-slate-700/80 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border inline-flex items-center gap-1 ${accentBadge}`}
                      >
                        <PassIcon className="w-3 h-3" />
                        <span>{pass.badge}</span>
                      </span>
                      <span className="font-mono tabular-nums text-lg font-black text-white">
                        ₹{pass.priceInr}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white">{pass.title}</h4>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{pass.perks}</p>

                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono tabular-nums pt-0.5">
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        +{pass.coins.toLocaleString()} Coins
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
                        +{pass.charms} Charms
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        +{pass.xp} XP
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenUpiPayment?.(pass.id)}
                    className={`btn-3d w-full py-2.5 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${accentBtn}`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{isAlreadyActive ? 'Active · Upgrade / Re-Order' : `Pay ₹${pass.priceInr} via UPI QR`}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Shop Grid */}
      {items.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const isRing = item.type === 'ring';
            const isFrame = item.type === 'frame';
            const isSkin = item.type === 'skin';
            const isCoinsPack = item.type === 'coins_pack';

            const isOwned =
              (isRing && ownedRingIds.includes(item.id)) ||
              (isFrame && item.frameId && ownedFrameIds.includes(item.frameId)) ||
              (isSkin && ownedSkinIds.includes(item.id));
            const isEquipped =
              (isRing && equippedRingId === item.id) ||
              (isFrame && item.frameId && equippedFrameId === item.frameId) ||
              (isSkin && equippedSkinId === item.id);

            const Icon = isRing
              ? Crown
              : isFrame
              ? Frame
              : isSkin
              ? Shirt
              : isCoinsPack
              ? Coins
              : item.type === 'powerup'
              ? Flame
              : Heart;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                  isEquipped
                    ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      style={{ backgroundColor: `${item.badgeColor}18`, color: item.badgeColor }}
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0"
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {item.rarity && (
                      <span className="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">
                        {item.rarity}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{item.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed break-words">{item.description}</p>
                  {(item.coinsGrant || item.charmBonus || item.xpBonus || item.activenessBonus) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono font-bold tabular-nums pt-0.5">
                      {item.coinsGrant && (
                        <span className="text-amber-700 dark:text-amber-300">
                          +{item.coinsGrant.toLocaleString()} Coins
                        </span>
                      )}
                      {item.charmBonus && (
                        <span className="text-rose-600 dark:text-rose-300">
                          +{item.charmBonus} ♥
                        </span>
                      )}
                      {item.xpBonus && (
                        <span className="text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-0.5">
                          <Zap className="w-3 h-3" /> +{item.xpBonus} XP
                        </span>
                      )}
                      {item.activenessBonus && (
                        <span className="text-violet-700 dark:text-violet-300">
                          +{item.activenessBonus} Act
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  {isCoinsPack && item.priceInr ? (
                    <span className="font-mono tabular-nums font-extrabold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5" />
                      <span>₹{item.priceInr} UPI</span>
                    </span>
                  ) : (
                    <span className="font-mono tabular-nums font-bold text-xs text-slate-900 dark:text-slate-200 flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-500" />
                      <span>{`${item.priceCoins} Coins`}</span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleAction(item)}
                    className={`iois-btn ${
                      isEquipped
                        ? 'bg-emerald-600 text-white'
                        : isOwned
                        ? 'bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white'
                        : isCoinsPack
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                        : 'bg-slate-900 dark:bg-slate-700 hover:bg-emerald-600 text-white'
                    }`}
                  >
                    {isEquipped ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Equipped</span>
                      </>
                    ) : isOwned ? (
                      <span>Equip</span>
                    ) : isCoinsPack ? (
                      <>
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Pay ₹{item.priceInr || 49} QR</span>
                      </>
                    ) : (
                      <span>Unlock</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};
