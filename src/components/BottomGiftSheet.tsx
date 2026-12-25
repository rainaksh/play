import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronUp,
  Coins,
  Crown,
  HelpCircle,
  Plus,
  VenetianMask,
  X,
} from 'lucide-react';
import {
  calculateGiftBreakdown,
  GIFT_TAG_COLORS,
  GiftSheetTab,
  UNIFIED_GIFT_CATALOG,
  UnifiedGiftItem,
} from '../utils/rgnGiftRegistry';
import { auth } from '../lib/firebase';
import { LiveApi } from '../lib/realtimeClient';
import { FirestoreService } from '../services/firestoreService';
import { resolvePlayerAvatar } from '../services/storage';
import { ServerUserRecord, UserProfile } from '../types';
import { soundEngine } from '../utils/sound';
import { AboutGiftModal } from './AboutGiftModal';
import { GiftArtwork } from './GiftArtwork';
import { emitStartGiftCombo } from './GiftComboLauncher';
import { emitLocalLiveGift } from './LiveGiftOverlay';

export interface GiftRecipientOption {
  uid?: string;
  name: string;
  shortUserId?: string;
  seatLabel?: string;
  avatarUrl?: string;
}

interface BottomGiftSheetProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  coinsBalance: number;
  playerToken: string | null;
  roomId?: string;
  recipients?: GiftRecipientOption[];
  initialRecipient?: GiftRecipientOption | null;
  initialGiftId?: string | null;
  onApplyServerUser: (srvUser: ServerUserRecord) => void;
  onNotify: (
    title: string,
    message: string,
    type?: 'reward' | 'security' | 'system' | 'message' | 'game'
  ) => void;
  onOpenGoldShop?: () => void;
  onOpenVipPrivileges?: () => void;
  onGiftSentSuccess?: (giftId: string, giftName: string, quantity: number) => void;
}

const SHEET_TABS: Array<{ id: GiftSheetTab; label: string }> = [
  { id: 'package', label: 'Package' },
  { id: 'gift', label: 'Gift' },
  { id: 'special', label: 'Special' },
  { id: 'vip', label: 'VIP' },
];

const QTY_PRESETS = [1, 3, 10, 66, 99];

export const BottomGiftSheet: React.FC<BottomGiftSheetProps> = ({
  isOpen,
  onClose,
  user,
  coinsBalance,
  playerToken,
  roomId,
  recipients = [],
  initialRecipient = null,
  initialGiftId = null,
  onApplyServerUser,
  onNotify,
  onOpenGoldShop,
  onOpenVipPrivileges,
  onGiftSentSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<GiftSheetTab>('gift');
  const [selectedGift, setSelectedGift] = useState<UnifiedGiftItem>(() => {
    const def = UNIFIED_GIFT_CATALOG.find((g) => g.sheetTab === 'gift');
    return def || UNIFIED_GIFT_CATALOG[0];
  });
  const [quantity, setQuantity] = useState<number>(1);
  const [showQtyPopup, setShowQtyPopup] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [showAboutGift, setShowAboutGift] = useState(false);
  const [showRecipientPicker, setShowRecipientPicker] = useState(false);
  const [target, setTarget] = useState<GiftRecipientOption | null>(
    initialRecipient || recipients[0] || { uid: undefined, name: 'Party Stage' }
  );
  const [playerChoices, setPlayerChoices] = useState<GiftRecipientOption[]>(recipients);
  const [sending, setSending] = useState(false);

  // Sync initial gift when opened from Gift Wall
  useEffect(() => {
    if (!isOpen || !initialGiftId) return;
    const found = UNIFIED_GIFT_CATALOG.find((g) => g.id === initialGiftId);
    if (found) {
      setActiveTab(found.sheetTab);
      setSelectedGift(found);
    }
  }, [isOpen, initialGiftId]);

  // Close on ESC
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAboutGift) setShowAboutGift(false);
        else if (showQtyPopup) setShowQtyPopup(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, showAboutGift, showQtyPopup]);

  // Sync recipient choices
  useEffect(() => {
    if (!isOpen) return;
    if (recipients.length > 0) {
      setPlayerChoices(recipients);
      setTarget(initialRecipient || recipients[0]);
      return;
    }
    if (initialRecipient) {
      setTarget(initialRecipient);
    }
    let alive = true;
    const loadDirectory = async () => {
      try {
        if (playerToken) {
          const res = await LiveApi.getPlayerDirectory(user.id);
          if (!alive) return;
          const others: GiftRecipientOption[] = (res.players || [])
            .filter((p) => p.id !== user.id)
            .slice(0, 12)
            .map((p) => ({
              uid: p.id,
              name: p.name || p.shortUserId || 'Player',
              shortUserId: p.shortUserId,
              avatarUrl: p.avatarUrl,
            }));
          if (others.length > 0) {
            setPlayerChoices(others);
            if (!initialRecipient) setTarget(others[0]);
            return;
          }
        }
      } catch {
        // Fallback to Firestore below
      }
      try {
        if (auth.currentUser) {
          const cloudPlayers = await FirestoreService.listPlayerDirectory(user.id);
          if (!alive) return;
          const others: GiftRecipientOption[] = cloudPlayers.slice(0, 12).map((p) => ({
            uid: p.uid,
            name: p.name || p.shortUserId || 'Player',
            shortUserId: p.shortUserId,
            avatarUrl: p.avatarUrl,
          }));
          setPlayerChoices(others);
          if (!initialRecipient && others.length > 0) {
            setTarget(others[0]);
          }
        }
      } catch {
        // Keep stage target
      }
    };
    void loadDirectory();
    return () => {
      alive = false;
    };
  }, [isOpen, recipients, initialRecipient, user.id, playerToken]);

  if (!isOpen) return null;

  const tabGifts = UNIFIED_GIFT_CATALOG.filter((g) => g.sheetTab === activeTab);
  const isSelfGift = !target?.uid || target.uid === user.id;
  const calc = calculateGiftBreakdown(
    selectedGift.costCoins,
    selectedGift.charmBoost,
    quantity,
    isSelfGift
  );
  const maxGainCoins = selectedGift.costCoins * 5 * quantity;
  const canAfford = coinsBalance >= calc.grossCost;

  const handleSend = async () => {
    const canUseCloud = Boolean(auth.currentUser?.emailVerified);
    if (!playerToken && !canUseCloud) {
      onNotify('Sign In Required', 'Please sign in with Google to send gifts.', 'security');
      return;
    }
    if (!canAfford) {
      onNotify(
        'Insufficient Gold Coins',
        `Need ${calc.grossCost} Gold (Your balance: ${coinsBalance} Gold).`,
        'reward'
      );
      onOpenGoldShop?.();
      return;
    }

    setShowQtyPopup(false);
    setSending(true);
    try {
      let senderNetDeduct = calc.senderNetDeduct;
      let refundedCoins = calc.senderCashback;
      let receiverCoins = calc.receiverCoins;
      let comboStreak = quantity;

      if (playerToken) {
        const res = await LiveApi.sendVirtualGift(
          {
            fromUid: user.id,
            toUid: target?.uid,
            toName: target?.name || 'Party Stage',
            giftId: selectedGift.id,
            giftName: selectedGift.name,
            giftIcon: selectedGift.icon,
            costCoins: selectedGift.costCoins,
            charmBoost: selectedGift.charmBoost,
            comboCount: quantity,
            flirtLine: selectedGift.flirtLine,
            isPrivate,
            roomId,
          },
          playerToken
        );

        if (res.user) {
          onApplyServerUser(res.user);
        }
        if (res.liveGiftEvent) {
          emitLocalLiveGift(res.liveGiftEvent);
        }
        senderNetDeduct = res.senderNetDeduct;
        refundedCoins = res.refundedCoins;
        receiverCoins = res.receiverCoins;
        comboStreak = res.comboStreak || quantity;
      } else {
        const cloudRes = await FirestoreService.sendGiftViaFirestore({
          user,
          toUid: target?.uid,
          toName: target?.name || 'Party Stage',
          toAvatarUrl: target?.avatarUrl,
          giftId: selectedGift.id,
          giftName: selectedGift.name,
          giftIcon: selectedGift.icon,
          quantity,
          grossCost: calc.grossCost,
          senderCashback: calc.senderCashback,
          senderNetDeduct: calc.senderNetDeduct,
          receiverCoins: calc.receiverCoins,
          charmGain: calc.charmGain,
          isPrivate,
          roomId,
          flirtLine: selectedGift.flirtLine,
          comboStreak: quantity,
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
          lastModuleUsed: 'Gift Sheet',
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
          giftId: selectedGift.id,
          giftName: selectedGift.name,
          giftIcon: selectedGift.icon,
          category: selectedGift.category,
          fromUid: user.id,
          fromName: user.name,
          toUid: target?.uid,
          toName: target?.name || 'Party Stage',
          toAvatarUrl: target?.avatarUrl,
          quantity,
          comboStreak: quantity,
          grossCost: calc.grossCost,
          senderCashback: calc.senderCashback,
          senderNetDeduct: calc.senderNetDeduct,
          receiverCoins: calc.receiverCoins,
          charmGain: calc.charmGain,
          flirtLine: selectedGift.flirtLine,
          senderBalanceAfter: cloudRes.coinsBalanceAfter,
          isPrivate,
          timestamp: cloudRes.timestamp,
        });
      }

      soundEngine.playCashSound();
      try {
        confetti({
          particleCount: quantity >= 10 ? 80 : 35,
          spread: 70,
          origin: { y: 0.7 },
        });
      } catch {
        // Ignore confetti errors
      }

      onGiftSentSuccess?.(selectedGift.id, selectedGift.name, quantity);
      onNotify(
        `${selectedGift.icon} ${isPrivate ? 'Private Gift' : 'Gift'} Sent!`,
        `Paid -${senderNetDeduct} Gold${
          refundedCoins > 0 ? ` (+${refundedCoins} cashback)` : ''
        }${
          receiverCoins > 0
            ? ` · ${target?.name || 'Receiver'} got +${receiverCoins} Gold!`
            : ''
        }`,
        'reward'
      );

      emitStartGiftCombo({
        gift: selectedGift,
        toUid: target?.uid,
        toName: target?.name || 'Party Stage',
        flirtLine: selectedGift.flirtLine,
        roomId,
        count: comboStreak,
      });

      onClose();
    } catch (err) {
      onNotify(
        'Gift Failed',
        err instanceof Error ? err.message : 'Could not send gift right now.',
        'security'
      );
    } finally {
      setSending(false);
    }
  };

  const destinyPool = 10452 + (user.charmPoints % 900);

  return (
    <>
      <div
        className="fixed inset-0 z-[75] flex flex-col items-center justify-end bg-slate-950/65 backdrop-blur-[2px] gift-sheet-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setShowQtyPopup(false);
            onClose();
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Send Virtual Gift"
      >
        {/* Top Floating Banner matching Screenshot #6 & #7 */}
        {activeTab === 'gift' && (
          <div className="w-full max-w-lg px-3 mb-2 pointer-events-auto">
            <div className="rounded-2xl bg-gradient-to-r from-[#fff6e5] via-[#ffedd5] to-[#fff6e5] border-2 border-[#e9c47f] shadow-xl px-3 py-2 flex items-center justify-between gap-2 text-slate-900">
              <div className="min-w-0">
                <div className="text-[10px] font-black tracking-wider uppercase text-amber-800">
                  ★ Premium Destiny Chosen
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span className="text-slate-600">Current Pool:</span>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-400/35 border border-amber-500/40 font-mono font-black text-amber-900">
                    {destinyPool.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <GiftArtwork giftId="dream_palace" size={28} />
                <GiftArtwork giftId="yacht" size={28} />
                <button
                  type="button"
                  onClick={() => setShowAboutGift(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 border border-amber-500/50 text-[10px] font-black text-amber-950"
                >
                  Details
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'vip' && (
          <div className="w-full max-w-lg px-3 mb-2 pointer-events-auto">
            <div className="rounded-2xl bg-gradient-to-r from-sky-500 via-blue-500 to-cyan-400 border border-white/40 shadow-xl px-3 py-2.5 flex items-center gap-2.5 text-white">
              <GiftArtwork giftId="vip_vr" size={38} />
              <p className="text-[11px] font-extrabold leading-snug flex-1">
                Have a chance to get 150 Gold, Guest Book 7d or Rock n&apos; Roll Avatar Frame!
              </p>
            </div>
          </div>
        )}

        {/* Main Dark Bottom Sheet Panel */}
        <div className="gift-sheet-panel w-full max-w-lg bg-[#161726] text-white rounded-t-[26px] border-t border-white/10 shadow-[0_-20px_50px_rgba(0,0,0,0.65)] max-h-[76dvh] flex flex-col overflow-visible relative">
          {/* Send To Header Row */}
          <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowRecipientPicker((v) => !v)}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-90"
            >
              <span className="text-xs font-bold text-slate-400 shrink-0">Send to</span>
              <img
                src={resolvePlayerAvatar(target?.avatarUrl || user.avatarUrl)}
                alt={target?.name || 'Recipient'}
                className="w-8 h-8 rounded-full object-cover border border-amber-400/70 shrink-0"
              />
              <span className="text-sm font-black truncate">{target?.name || 'Party Stage'}</span>
              {playerChoices.length > 0 && (
                <span className="text-[10px] font-bold text-sky-400 bg-sky-500/15 px-2 py-0.5 rounded-full shrink-0">
                  Switch
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
              aria-label="Close gifts"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Optional Switch Recipient Chips / Clear Empty State */}
          {showRecipientPicker && (
            <div className="px-4 pb-2 flex flex-wrap gap-1.5 shrink-0">
              {playerChoices.length === 0 ? (
                <p className="text-[11px] text-slate-400 bg-white/5 border border-white/10 rounded-xl px-3 py-2 w-full">
                  No other players online in directory yet — gifts sent now will light up your own Party Stage &amp; Gift Wall!
                </p>
              ) : (
                playerChoices.map((p, idx) => {
                  const isSel =
                    (target?.uid && p.uid && target.uid === p.uid) ||
                    (!target?.uid && target?.name === p.name);
                  return (
                    <button
                      key={`${p.uid || p.name}_${idx}`}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setTarget(p);
                        setShowRecipientPicker(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        isSel
                          ? 'bg-rose-500 border-rose-400 text-white'
                          : 'bg-white/10 border-white/15 text-slate-200'
                      }`}
                    >
                      {p.seatLabel ? `${p.seatLabel} ` : ''}
                      {p.name}
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* 4 Tabs: Package | Gift | Special | VIP + VIP Privileges button */}
          <div className="px-4 flex items-center justify-between border-b border-white/10 shrink-0">
            <div className="flex items-center gap-5">
              {SHEET_TABS.map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab(t.id);
                      const firstInTab = UNIFIED_GIFT_CATALOG.find((g) => g.sheetTab === t.id);
                      if (firstInTab) setSelectedGift(firstInTab);
                    }}
                    className={`relative pb-2.5 pt-1 text-xs sm:text-sm font-extrabold transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full bg-[#ff5a87]" />
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === 'vip' && onOpenVipPrivileges && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVipPrivileges();
                }}
                className="mb-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-400/70 bg-amber-500/15 text-amber-300 text-[10px] font-black hover:bg-amber-500/25 shrink-0"
              >
                <Crown className="w-3 h-3" />
                <span>VIP Privileges</span>
              </button>
            )}
          </div>

          {/* Info Line + `?` Help Icon */}
          <div className="px-4 py-2 flex items-center justify-between text-[11px] text-slate-300 shrink-0">
            <span>
              {activeTab === 'vip'
                ? `Avatar Frame, Receiver's Charm +${calc.charmGain}`
                : `Charm +${calc.charmGain}, Gain up to ${maxGainCoins.toLocaleString()} Gold Coins`}
              {isPrivate && (
                <span className="ml-2 text-amber-300 font-bold">· Private ON</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setShowAboutGift(true)}
              className="w-5 h-5 rounded-full text-slate-400 hover:text-white flex items-center justify-center shrink-0"
              aria-label="About Gift Rules"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Column Dark Gift Grid (Exact Screenshots #6 & #7) */}
          <div className="px-3 pb-3 overflow-y-auto flex-1 min-h-[200px]">
            <div className="grid grid-cols-4 gap-2">
              {tabGifts.map((g) => {
                const selected = selectedGift.id === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedGift(g);
                    }}
                    className={`relative rounded-xl px-1.5 pt-3 pb-2 flex flex-col items-center gap-1 text-center transition-all ${
                      selected
                        ? 'bg-[#282a45] ring-2 ring-[#ff6a93] shadow-lg shadow-rose-500/15'
                        : 'bg-white/[0.04] hover:bg-white/[0.08]'
                    }`}
                  >
                    {g.tag && (
                      <span
                        className={`absolute top-1 right-1 px-1.5 py-[1px] rounded-full text-[8px] font-black leading-tight shadow ${
                          GIFT_TAG_COLORS[g.tag]
                        }`}
                      >
                        {g.tag}
                      </span>
                    )}
                    <div className="flex items-center justify-center min-h-[48px]">
                      <GiftArtwork giftId={g.id} size={46} />
                    </div>
                    <span className="text-[10px] font-bold text-slate-100 leading-tight truncate w-full">
                      {g.name}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-amber-300">
                      <Coins className="w-3 h-3 text-amber-400" />
                      {g.costCoins}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sticky Bottom Control Bar (Exact Screenshot #6, #7, #9!) */}
          <div className="px-4 py-3 border-t border-white/10 bg-[#121320] flex items-center justify-between gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] relative">
            {/* Gold Balance Pill + `+` */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGoldShop?.();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-mono font-black text-amber-300 shrink-0"
            >
              <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                <Coins className="w-2.5 h-2.5" />
              </span>
              <span>{coinsBalance.toLocaleString()}</span>
              <Plus className="w-3.5 h-3.5 text-amber-400" />
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {/* Anonymous / Private Mask Toggle */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPrivate((v) => !v);
                }}
                title={isPrivate ? 'Private Gift ON (Hidden from Recent Gifts)' : 'Send Privately'}
                aria-label="Toggle private gift"
                className={`w-10 h-8 rounded-full flex items-center justify-center border transition-colors ${
                  isPrivate
                    ? 'bg-amber-400/25 border-amber-400 text-amber-300'
                    : 'bg-white/10 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <VenetianMask className="w-4 h-4" />
              </button>

              {/* Quantity Dropdown + Send Button */}
              <div className="relative flex items-center rounded-full bg-white/10 p-0.5">
                {/* Floating Vertical Quantity Picker Popover (EXACT Screenshot #9!) */}
                {showQtyPopup && (
                  <div className="absolute bottom-11 left-0 w-16 rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 py-1.5 flex flex-col items-center z-50">
                    {QTY_PRESETS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setQuantity(q);
                          setShowQtyPopup(false);
                        }}
                        className={`w-[88%] py-1.5 rounded-xl text-xs font-black tabular-nums transition-colors ${
                          quantity === q
                            ? 'bg-rose-100 text-rose-600'
                            : 'hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowQtyPopup((v) => !v)}
                  className="px-3 py-1.5 text-xs font-black text-white flex items-center gap-1 tabular-nums"
                >
                  <span>{quantity}</span>
                  <ChevronUp
                    className={`w-3.5 h-3.5 transition-transform ${
                      showQtyPopup ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSend()}
                  className="px-5 py-1.5 rounded-full bg-gradient-to-r from-[#ff7a9c] to-[#ff4d79] hover:brightness-110 active:scale-95 text-white text-xs sm:text-sm font-black shadow-md disabled:opacity-60"
                >
                  {sending ? '...' : 'Send'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline About Gift Modal triggered by `?` or `Details` */}
      <AboutGiftModal isOpen={showAboutGift} onClose={() => setShowAboutGift(false)} />
    </>
  );
};
