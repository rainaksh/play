import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  Calendar,
  Cloud,
  Crown,
  EyeOff,
  Frame,
  Gift,
  HeartHandshake,
  Megaphone,
  MessageSquare,
  Palette,
  RotateCcw,
  Shield,
  Sparkles,
  Tv,
  UserPlus,
  Users,
  Wand2,
} from 'lucide-react';
import { VIP_PRIVILEGES } from '../utils/rgnGiftRegistry';

interface VipPrivilegesModalProps {
  isOpen: boolean;
  onClose: () => void;
  userVipLevel?: number;
  coinsBalance: number;
  onActivateVip: () => Promise<void> | void;
  onSendToFriend?: () => void;
}

const getPrivilegeIcon = (id: string) => {
  switch (id) {
    case 'signin':
      return Calendar;
    case 'chat_bubble':
      return MessageSquare;
    case 'vip_badge':
      return Shield;
    case 'nick_color':
      return Palette;
    case 'chat_roaming':
      return Cloud;
    case 'entrance':
      return Wand2;
    case 'room_bubble':
      return MessageSquare;
    case 'moments_card':
      return Award;
    case 'more_friends':
      return UserPlus;
    case 'vip_gifts':
      return Gift;
    case 'better_friends':
      return Users;
    case 'server_notice':
      return Bell;
    case 'broadcast':
      return Megaphone;
    case 'regret':
      return RotateCcw;
    case 'incognito':
      return EyeOff;
    case 'adv_frame':
    case 'custom_frame':
      return Frame;
    case 'excl_title':
      return Sparkles;
    case 'bullet_screen':
      return Tv;
    case 'red_packet':
    case 'custom_gift':
      return Gift;
    case 'anti_kick':
      return Crown;
    default:
      return HeartHandshake;
  }
};

const TONE_BG: Record<string, string> = {
  gold: 'bg-amber-100 text-amber-600',
  amber: 'bg-orange-100 text-orange-500',
  pink: 'bg-pink-100 text-pink-500',
  purple: 'bg-purple-100 text-purple-500',
  rose: 'bg-rose-100 text-rose-500',
};

export const VipPrivilegesModal: React.FC<VipPrivilegesModalProps> = ({
  isOpen,
  onClose,
  userVipLevel = 0,
  coinsBalance,
  onActivateVip,
  onSendToFriend,
}) => {
  const [activating, setActivating] = useState(false);

  if (!isOpen) return null;

  const handleActivate = async () => {
    setActivating(true);
    try {
      await onActivateVip();
    } finally {
      setActivating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="VIP Privileges"
    >
      {/* Top Luxury Dark Hero */}
      <div className="bg-gradient-to-b from-[#17181d] via-[#1f2128] to-[#262830] text-white px-4 pt-3 pb-10 shrink-0 relative">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="text-xs font-mono font-bold text-amber-300 bg-white/10 px-3 py-1 rounded-full">
              Balance: {coinsBalance.toLocaleString()} Gold
            </div>
          </div>

          <div className="relative rounded-3xl bg-gradient-to-br from-[#fce29a] via-[#f1c453] to-[#d9a237] p-5 text-slate-900 shadow-2xl overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -bottom-6 text-[110px] font-black text-amber-900/10 leading-none select-none"
            >
              V
            </div>
            <div className="relative z-10 space-y-1">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-black tracking-tight flex items-center gap-1.5">
                  <Crown className="w-5 h-5 fill-amber-900/20" />
                  <span>RGN VIP</span>
                </h2>
                {userVipLevel > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-950 text-amber-300 text-[11px] font-black">
                    VIP {userVipLevel} Active
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-amber-950/85">
                Enjoy exclusive luxury privileges &amp; gift perks
              </p>
              <button
                type="button"
                disabled={activating}
                onClick={() => void handleActivate()}
                className="mt-4 w-full max-w-[200px] mx-auto block py-2.5 rounded-full bg-gradient-to-r from-[#1c1d22] to-[#32343d] text-amber-200 font-black text-sm shadow-lg hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {activating
                  ? 'Activating...'
                  : userVipLevel > 0
                  ? 'Upgrade VIP'
                  : 'Open VIP'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable White Privileges Sheet */}
      <div className="flex-1 overflow-y-auto -mt-5 rounded-t-[28px] bg-white relative z-10">
        <div className="max-w-lg mx-auto px-4 pt-5 pb-28 space-y-5">
          {/* Promo Orange Banner */}
          <div className="rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-white py-2.5 px-4 text-center shadow-md">
            <div className="text-xs sm:text-sm font-black">
              First month, get up to 3,000 Gold Coins
            </div>
            <div className="text-[10px] text-white/90">
              Instant VIP Badge, Frame &amp; Gift Discount Unlocked
            </div>
          </div>

          <div className="text-center space-y-1">
            <h3 className="text-lg font-black text-slate-900">VIP Privileges</h3>
            <p className="text-xs text-slate-500">
              The higher your VIP level is, the more privileges you get.
            </p>
          </div>

          {/* 3-Column Privileges Grid (Exact Screenshot #8 Layout) */}
          <div className="grid grid-cols-3 gap-x-2 gap-y-5">
            {VIP_PRIVILEGES.map((p) => {
              const Icon = getPrivilegeIcon(p.id);
              const unlocked = userVipLevel >= (p.unlockVip || 1);
              return (
                <div key={p.id} className="flex flex-col items-center text-center gap-1.5 relative">
                  {p.tag && (
                    <span className="absolute -top-1.5 right-0 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black z-10">
                      {p.tag}
                    </span>
                  )}
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shadow-inner transition-transform ${
                      unlocked
                        ? 'bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-950 ring-2 ring-amber-400'
                        : TONE_BG[p.tone]
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="text-[11px] font-extrabold text-slate-800 leading-tight">
                    {p.label}
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight px-0.5">{p.sub}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="shrink-0 bg-white border-t border-slate-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSendToFriend?.();
            }}
            className="flex-1 min-h-[46px] rounded-full border-2 border-amber-300 text-amber-700 font-black text-sm hover:bg-amber-50"
          >
            Send to Friend
          </button>
          <button
            type="button"
            disabled={activating}
            onClick={() => void handleActivate()}
            className="flex-[1.5] min-h-[46px] rounded-full bg-gradient-to-r from-[#f3d48f] via-[#e7be62] to-[#d9aa43] text-slate-950 font-black text-sm shadow-lg hover:brightness-105 disabled:opacity-60"
          >
            {activating ? 'Activating...' : 'Activate Now (1,000 Gold)'}
          </button>
        </div>
      </div>
    </div>
  );
};
