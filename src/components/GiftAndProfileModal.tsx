import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Camera,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  Palette,
  RefreshCw,
  Sparkles,
  Upload,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { FriendRecord, PushNotification, UserProfile, VirtualGift } from '../types';
import {
  AVATAR_FRAMES,
  DEFAULT_AVATAR_CONFIG,
  getAvatarFrameClass,
  renderVirtualAvatarDataUrl,
  VirtualAvatarConfig,
} from '../utils/avatarStudio';
import classicAvatarImg from '../assets/images/avatar_user_profile_1793639705543.webp';
import cyberCrestAvatarImg from '../assets/images/avatar_gamer_crest_1796489930201.webp';
import { soundEngine } from '../utils/sound';

export const VIRTUAL_GIFTS: VirtualGift[] = [
  {
    id: 'gift_rose',
    name: 'Neon Rose',
    costCoins: 50,
    charmBoost: 25,
    icon: '🌹',
    category: 'romantic',
    description: 'Sweet floral salute in the 3D stage',
  },
  {
    id: 'gift_heart',
    name: 'Crystal Heart',
    costCoins: 100,
    charmBoost: 50,
    icon: '💖',
    category: 'romantic',
    description: 'Triggers romantic sparkles on stage',
  },
  {
    id: 'gift_crown',
    name: 'Party Crown',
    costCoins: 300,
    charmBoost: 140,
    icon: '👑',
    category: 'luxury',
    description: 'Royal aura spotlight for the recipient',
  },
  {
    id: 'gift_rocket',
    name: 'Diamond Rocket',
    costCoins: 500,
    charmBoost: 240,
    icon: '🚀',
    category: 'party',
    description: 'Full-room celebratory firework launch',
  },
  {
    id: 'gift_ring_box',
    name: 'Velvet Ring Box',
    costCoins: 800,
    charmBoost: 380,
    icon: '💍',
    category: 'luxury',
    description: 'Ultra-rare golden commitment gift',
  },
  {
    id: 'gift_mic',
    name: 'Golden Mic',
    costCoins: 150,
    charmBoost: 75,
    icon: '🎤',
    category: 'party',
    description: 'Boosts singer energy on the mic',
  },
];

const AVATAR_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Classic Studio',
    url: classicAvatarImg,
  },
  {
    label: 'Cyber Crest',
    url: cyberCrestAvatarImg,
  },
  {
    label: 'Emerald Ace',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="%23059669"/><circle cx="60" cy="46" r="22" fill="%23fde68a"/><path d="M26 106c4-22 20-32 34-32s30 10 34 32" fill="%23064e3b"/><circle cx="52" cy="44" r="3" fill="%230f172a"/><circle cx="68" cy="44" r="3" fill="%230f172a"/><path d="M53 55q7 6 14 0" stroke="%230f172a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  },
  {
    label: 'Cyber Gamer',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="%230f172a"/><circle cx="60" cy="46" r="22" fill="%23fed7aa"/><path d="M26 106c4-22 20-32 34-32s30 10 34 32" fill="%232563eb"/><rect x="42" y="39" width="36" height="10" rx="5" fill="%2338bdf8"/><path d="M52 56q8 5 16 0" stroke="%230f172a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  },
  {
    label: 'Royal Rose',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="%23be123c"/><circle cx="60" cy="48" r="22" fill="%23fef3c7"/><path d="M26 106c4-22 20-32 34-32s30 10 34 32" fill="%23881337"/><path d="M40 24l10-10 10 8 10-8 10 10" stroke="%23fbbf24" stroke-width="4" fill="none"/><circle cx="52" cy="46" r="3" fill="%230f172a"/><circle cx="68" cy="46" r="3" fill="%230f172a"/></svg>',
  },
];

interface GiftAndProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateAvatar: (newAvatarUrl: string, avatarConfig?: VirtualAvatarConfig) => void;
  onUpdateAvatarFrame?: (frameId: string) => void;
  ownedFrameIds?: string[];
  coinsBalance: number;
  onUpdateCoins: (delta: number) => void;
  onAwardCharms?: (charms: number, giftName: string) => void;
  recipient: FriendRecord | null;
  onToggleFriend: (friendId: string) => void;
  onTriggerNotification: (
    title: string,
    message: string,
    type?: PushNotification['type']
  ) => void;
  onGiftEffect?: (giftName: string, icon: string) => void;
  onSendGiftCloud?: (
    gift: VirtualGift,
    recipient: FriendRecord | null,
    comboCount: number
  ) => Promise<{ refundedCoins: number; comboMessage?: string } | void>;
}

export const GiftAndProfileModal: React.FC<GiftAndProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateAvatar,
  onUpdateAvatarFrame,
  ownedFrameIds = ['frame_none', 'frame_emerald'],
  coinsBalance,
  onUpdateCoins,
  onAwardCharms,
  recipient,
  onToggleFriend,
  onTriggerNotification,
  onGiftEffect,
  onSendGiftCloud,
}) => {
  const [modalTab, setModalTab] = useState<'gifts' | 'profile' | 'avatar_studio'>('gifts');
  const [lastGiftId, setLastGiftId] = useState<string | null>(null);
  const [comboStreak, setComboStreak] = useState<number>(0);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [avatarSavedMsg, setAvatarSavedMsg] = useState<string | null>(null);
  const [studioCfg, setStudioCfg] = useState<VirtualAvatarConfig>(
    (user.avatarConfig as VirtualAvatarConfig | undefined) || DEFAULT_AVATAR_CONFIG
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const targetName = recipient?.name || 'Stage Partner';

  const handleSendGift = async (gift: VirtualGift) => {
    if (coinsBalance < gift.costCoins) {
      setFeedbackBanner(
        `Not enough Coins (${coinsBalance} available). Win matches in Game Arena or get a Coins Pack in Shop!`
      );
      return;
    }

    const nextStreak = lastGiftId === gift.id ? comboStreak + 1 : 1;
    setLastGiftId(gift.id);
    setComboStreak(nextStreak);

    if (onSendGiftCloud) {
      try {
        const res = await onSendGiftCloud(gift, recipient, nextStreak);
        const refundCoins = res?.refundedCoins || 0;
        if (refundCoins > 0) {
          const msg =
            res?.comboMessage ||
            `${nextStreak}x ${gift.name} Combo! +${refundCoins} Coins (10%) returned & +${gift.charmBoost} Charms earned.`;
          setFeedbackBanner(msg);
          soundEngine.playCashSound();
          try {
            confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
          } catch {
            // silent
          }
        } else {
          setFeedbackBanner(
            `Sent ${gift.icon} ${gift.name} to ${targetName}! (+${gift.charmBoost} Charms · Send 1 more for 10% Combo Coin Return)`
          );
          soundEngine.playChime();
        }
        onGiftEffect?.(gift.name, gift.icon);
        return;
      } catch (err) {
        setFeedbackBanner(
          err instanceof Error ? err.message : 'Unable to send gift right now.'
        );
        return;
      }
    }

    let netDelta = -gift.costCoins;
    let refundCoins = 0;

    if (nextStreak >= 2) {
      refundCoins = Math.max(1, Math.round(gift.costCoins * 0.1));
      netDelta += refundCoins;
      onUpdateCoins(netDelta);
      onAwardCharms?.(gift.charmBoost, gift.name);

      const bonusMsg = `${nextStreak}x ${gift.name} Combo! +${refundCoins} Coins (10%) returned & +${gift.charmBoost} Charms earned.`;
      setFeedbackBanner(bonusMsg);
      onTriggerNotification('Combo Bonus', bonusMsg, 'reward');
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
      } catch {
        // silent
      }
    } else {
      onUpdateCoins(netDelta);
      onAwardCharms?.(gift.charmBoost, gift.name);
      const sendMsg = `Sent ${gift.icon} ${gift.name} to ${targetName}! (+${gift.charmBoost} Charms · Send 1 more for 10% Combo Coin Return)`;
      setFeedbackBanner(sendMsg);
      soundEngine.playChime();
    }

    onGiftEffect?.(gift.name, gift.icon);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 128, 128);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
        onUpdateAvatar(compressedDataUrl);
        setAvatarSavedMsg('Profile picture updated & saved instantly!');
        soundEngine.playChime();
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-2xl w-full border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Gifts, Virtual Avatar Studio &amp; Profile Frames
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {coinsBalance.toLocaleString()} Coins
                </span>
                <span className="truncate">· Recipient: {targetName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex overflow-x-auto scrollbar-none border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setModalTab('gifts')}
            className={`flex-1 py-2.5 px-3 text-center whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
              modalTab === 'gifts'
                ? 'border-b-2 border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Send Gifts ({comboStreak}x)</span>
          </button>
          <button
            type="button"
            onClick={() => setModalTab('avatar_studio')}
            className={`flex-1 py-2.5 px-3 text-center whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
              modalTab === 'avatar_studio'
                ? 'border-b-2 border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Avatar Studio &amp; Frames</span>
          </button>
          <button
            type="button"
            onClick={() => setModalTab('profile')}
            className={`flex-1 py-2.5 px-3 text-center whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
              modalTab === 'profile'
                ? 'border-b-2 border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Upload &amp; Friend Card</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto overflow-x-hidden space-y-4">
          {modalTab === 'gifts' && (
            <>
              {/* Combo Banner */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                  <Flame className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Send <strong>2+ of the same gift in a row</strong> for an instant{' '}
                    <strong>10% Combo Coin Return</strong> message &amp; Charm Boost!
                  </span>
                </div>
                {comboStreak > 0 && (
                  <span className="font-mono font-bold bg-amber-600 text-white px-2 py-0.5 rounded-lg shrink-0">
                    {comboStreak}x
                  </span>
                )}
              </div>

              {/* Cloud Gift Wall Mini Summary */}
              {user.giftWall && (
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px] tabular-nums">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Sent Gifts:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{user.giftWall.sentCount}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Received:</span>{' '}
                    <strong className="text-slate-900 dark:text-white">{user.giftWall.receivedCount}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Gift Charms:</span>{' '}
                    <strong className="text-rose-600 dark:text-rose-400">
                      +{user.giftWall.totalCharmsFromGifts.toLocaleString()}
                    </strong>
                  </div>
                </div>
              )}

              {feedbackBanner && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{feedbackBanner}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {VIRTUAL_GIFTS.map((gift) => {
                  const isStreakMatch = lastGiftId === gift.id && comboStreak > 0;
                  return (
                    <button
                      key={gift.id}
                      type="button"
                      onClick={() => handleSendGift(gift)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                        isStreakMatch
                          ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 bg-white dark:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <span className="text-2xl leading-none">{gift.icon}</span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5">
                            <Heart className="w-2.5 h-2.5" />+{gift.charmBoost}
                          </span>
                          {isStreakMatch && (
                            <span className="text-[10px] font-mono font-bold bg-amber-500 text-white px-1.5 py-0.5 rounded">
                              {comboStreak}x
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{gift.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {gift.description}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-700 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400">
                        <span>{gift.costCoins} Coins</span>
                        <span className="text-emerald-700 dark:text-emerald-400">Send →</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {modalTab === 'avatar_studio' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <div className="sm:col-span-4 flex flex-col items-center gap-2.5">
                  <img
                    src={renderVirtualAvatarDataUrl(studioCfg)}
                    alt="Virtual Avatar Preview"
                    className={`w-28 h-28 rounded-2xl object-cover bg-slate-900 ${getAvatarFrameClass(
                      user.avatarFrame
                    )}`}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const skins = ['#fde0c2', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
                        const hairs = ['short_fade', 'spiky', 'wavy', 'bob', 'crown_cap'] as const;
                        const hairColors = ['#0f172a', '#451a03', '#b45309', '#be123c', '#047857', '#7c3aed'];
                        const expressions = ['smile', 'confident', 'cool', 'wink'] as const;
                        const accs = ['none', 'headset', 'glasses', 'crown', 'earring'] as const;
                        const outfits = ['hoodie', 'jersey', 'jacket', 'blazer'] as const;
                        const outfitColors = ['#059669', '#0284c7', '#e11d48', '#7c3aed', '#1e293b'];
                        const bgs = ['emerald', 'midnight', 'sunset', 'crimson'] as const;
                        const pick = <T,>(arr: readonly T[]): T =>
                          arr[Math.floor(Math.random() * arr.length)];
                        setStudioCfg({
                          skinTone: pick(skins),
                          hairStyle: pick(hairs),
                          hairColor: pick(hairColors),
                          expression: pick(expressions),
                          accessory: pick(accs),
                          outfitStyle: pick(outfits),
                          outfitColor: pick(outfitColors),
                          bgTheme: pick(bgs),
                        });
                        soundEngine.playClick();
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1 hover:border-emerald-500"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Randomize</span>
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-8 space-y-2.5 text-xs">
                  <div>
                    <div className="font-bold text-slate-700 dark:text-slate-200 mb-1">Skin Tone:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {['#fde0c2', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'].map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => setStudioCfg((c) => ({ ...c, skinTone: tone }))}
                          style={{ backgroundColor: tone }}
                          className={`w-6 h-6 rounded-full border-2 ${
                            studioCfg.skinTone === tone ? 'border-emerald-500 scale-110' : 'border-white'
                          }`}
                          aria-label={`Skin ${tone}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Hair Style:</label>
                      <select
                        value={studioCfg.hairStyle}
                        onChange={(e) =>
                          setStudioCfg((c) => ({
                            ...c,
                            hairStyle: e.target.value as VirtualAvatarConfig['hairStyle'],
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                      >
                        <option value="short_fade">Classic Fade</option>
                        <option value="spiky">Gamer Spiky</option>
                        <option value="wavy">Wavy Flowing</option>
                        <option value="bob">Studio Bob</option>
                        <option value="crown_cap">Esports Cap</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Expression:</label>
                      <select
                        value={studioCfg.expression}
                        onChange={(e) =>
                          setStudioCfg((c) => ({
                            ...c,
                            expression: e.target.value as VirtualAvatarConfig['expression'],
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                      >
                        <option value="smile">Friendly Smile</option>
                        <option value="confident">Arena Confident</option>
                        <option value="cool">Cool Shades</option>
                        <option value="wink">Playful Wink</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Accessory:</label>
                      <select
                        value={studioCfg.accessory}
                        onChange={(e) =>
                          setStudioCfg((c) => ({
                            ...c,
                            accessory: e.target.value as VirtualAvatarConfig['accessory'],
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                      >
                        <option value="none">None</option>
                        <option value="headset">Pro Gaming Headset</option>
                        <option value="glasses">Neon Glasses</option>
                        <option value="crown">Royal Crown</option>
                        <option value="earring">Gold Earring</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Outfit Color:</label>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {['#059669', '#0284c7', '#e11d48', '#7c3aed', '#1e293b'].map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setStudioCfg((c) => ({ ...c, outfitColor: col }))}
                            style={{ backgroundColor: col }}
                            className={`w-6 h-6 rounded-lg border-2 ${
                              studioCfg.outfitColor === col ? 'border-emerald-400 scale-110' : 'border-white/70'
                            }`}
                            aria-label={`Outfit ${col}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const dataUrl = renderVirtualAvatarDataUrl(studioCfg);
                      onUpdateAvatar(dataUrl, studioCfg);
                      setAvatarSavedMsg('Virtual Life Avatar applied across ioisplay!');
                      soundEngine.playChime();
                    }}
                    className="w-full py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors"
                  >
                    Apply Virtual Life Avatar
                  </button>
                </div>
              </div>

              {/* Avatar Frames Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Profile Avatar Frames (Unlock more in Shop):
                  </span>
                  <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    {ownedFrameIds.length}/{AVATAR_FRAMES.length} Unlocked
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AVATAR_FRAMES.map((frame) => {
                    const owned = ownedFrameIds.includes(frame.id) || frame.costCoins === 0;
                    const active = (user.avatarFrame || 'frame_none') === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => {
                          if (!owned) return;
                          onUpdateAvatarFrame?.(frame.id);
                          setAvatarSavedMsg(`Equipped "${frame.name}" avatar frame!`);
                          soundEngine.playChime();
                        }}
                        className={`p-2.5 rounded-xl border text-left text-xs flex items-center gap-2.5 transition-all ${
                          active
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                            : owned
                            ? 'border-slate-200 dark:border-slate-700 hover:border-emerald-400 bg-white dark:bg-slate-800'
                            : 'border-slate-200 dark:border-slate-800 opacity-55 cursor-not-allowed bg-slate-50 dark:bg-slate-900'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg bg-slate-900 shrink-0 ${frame.ringClass}`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">{frame.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {active ? 'Equipped' : owned ? 'Owned · Equip' : `${frame.costCoins} Coins (Shop)`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {avatarSavedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{avatarSavedMsg}</span>
                </div>
              )}
            </div>
          )}

          {modalTab === 'profile' && (
            <div className="space-y-5">
              {/* Current Avatar + Upload */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500 shadow-sm shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.name}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Upload a custom photo or pick an avatar preset below. Changes update immediately across Voice Rooms &amp; Social Feed.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload New Photo</span>
                    </button>
                  </div>
                </div>
              </div>

              {avatarSavedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{avatarSavedMsg}</span>
                </div>
              )}

              {/* Presets */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                  Quick Avatar Presets:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        onUpdateAvatar(preset.url);
                        setAvatarSavedMsg(`Avatar changed to "${preset.label}"!`);
                        soundEngine.playChime();
                      }}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        user.avatarUrl === preset.url
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-12 h-12 rounded-xl object-cover mx-auto mb-1"
                      />
                      <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 block truncate">
                        {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recipient Friend Action */}
              {recipient && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={recipient.avatarUrl}
                      alt={recipient.name}
                      className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                        <span className="truncate">{recipient.name}</span>
                        {recipient.ringEquipped && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{recipient.bio}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFriend(recipient.id)}
                    className={`iois-btn ${
                      recipient.relationship === 'friend'
                        ? 'bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {recipient.relationship === 'friend' ? (
                      <>
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Unfriend</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Friend</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
