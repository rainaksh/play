import React from 'react';
import { ArrowLeft, Crown, Diamond, Gift, Heart, Sparkles } from 'lucide-react';
import { STAR_REWARD_MILESTONES } from '../utils/rgnGiftRegistry';

interface AboutGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutGiftModal: React.FC<AboutGiftModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-gradient-to-b from-[#bae6fd] via-[#e0f2fe] to-[#dbeafe] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="About Gift"
    >
      {/* Top Bar */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3 bg-[#7dd3fc]/85 backdrop-blur-md border-b border-white/50">
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/40 hover:bg-white/60 text-slate-900 flex items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base sm:text-lg font-black text-slate-900">About Gift</h2>
      </div>

      <div className="max-w-lg mx-auto px-4 pb-10 pt-4 space-y-4">
        {/* Hero Illustration Card */}
        <div className="relative rounded-3xl bg-gradient-to-b from-sky-300/70 via-sky-200/80 to-white/95 p-6 flex items-center justify-center gap-4 overflow-hidden shadow-sm border border-white">
          <div className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center -mt-10">
            <Diamond className="w-5 h-5 text-sky-500" />
          </div>
          <div className="relative w-28 h-28 rounded-3xl bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center shadow-xl border-2 border-white">
            <Gift className="w-16 h-16 text-white drop-shadow" />
            <div className="absolute -top-3 -right-3 w-11 h-11 rounded-2xl bg-white shadow-md flex items-center justify-center">
              <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center mt-8">
            <Crown className="w-5 h-5 text-amber-500" />
          </div>
        </div>

        {/* 01 Gifts & Charm */}
        <SectionCard num="01" title="Gifts & Charm">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            The player who receives gifts will get the corresponding Charm (based on the gift value).
            Some special gifts follow custom rules. <strong>(5 Gold = 1 Charm)</strong>
          </p>
        </SectionCard>

        {/* 02 Gifts & Gold Reward */}
        <SectionCard num="02" title="Gifts & Gold Reward">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            When you send a gift, the recipient immediately earns real Gold Coins (50% guaranteed return),
            and combo streaks return <strong>+5% / +8% / +10%</strong> cashback directly to the sender.
            Gifts worth <strong>100 Gold or more</strong> unlock bonus Destiny Pool lucky chances up to 5× value!
          </p>
        </SectionCard>

        {/* 03 Collect Stars to Get Outfits */}
        <SectionCard num="03" title="Collect Stars to Get Outfits">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-3">
            For each gift, you can earn up to <strong>3 stars</strong> based on the number of gifts received!
            <span className="block mt-1 font-semibold text-orange-600">
              Receive a Special Gift once to instantly earn 3 stars.
            </span>
          </p>

          <div className="overflow-hidden rounded-xl border border-slate-200 mb-4">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="px-3 py-2">Single Gift Collection Quantity</th>
                  <th className="px-3 py-2">Effect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-600">
                <tr>
                  <td className="px-3 py-2 font-mono font-bold">1–9</td>
                  <td className="px-3 py-2">Light up gift, upgrade to 1 Star</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-bold">10–29</td>
                  <td className="px-3 py-2">Upgrade to 2 Stars</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-mono font-bold">30–∞</td>
                  <td className="px-3 py-2">Upgrade to 3 Stars</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-xs text-slate-600 mb-2">
            Collect total gift stars to unlock exclusive decorations for your Gift Wall:
          </p>
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="px-3 py-2">Total Stars</th>
                  <th className="px-3 py-2">Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-600">
                {STAR_REWARD_MILESTONES.map((m) => (
                  <tr key={m.stars}>
                    <td className="px-3 py-2 font-mono font-bold">{m.stars.toLocaleString()}</td>
                    <td className="px-3 py-2">{m.reward}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* 04 Surprising Gifts */}
        <SectionCard num="04" title="Surprising Gifts">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Some special &amp; event gifts trigger unique room-wide flying animations, rare Destiny Pool
            rewards, VIP aura flares, and leaderboard highlights.
          </p>
        </SectionCard>

        {/* 05 Send it privately */}
        <SectionCard num="05" title="Send it privately">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Toggle the mask icon at the bottom of the Gift Sheet to send privately. Private gifts still
            increase the recipient&apos;s Charm and Gold Coins, while hiding the sender from public room
            chat and Recent Gifts history.
          </p>
        </SectionCard>

        {/* 06 Gift Badge */}
        <SectionCard num="06" title="Gift Badge">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            When you collect all exclusive gifts in a badge collection, its Gift Badge lights up on your
            Gift Wall and can be showcased right on your profile.
          </p>
        </SectionCard>

        {/* 07 How to light up the Gift Wall */}
        <SectionCard num="07" title="How to light up the Gift Wall?">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Send or receive any gift you haven&apos;t collected yet to light it up in vibrant color on the
            Gift Wall! The player who has sent a gift the most times is displayed on that gift&apos;s top
            corner.
          </p>
        </SectionCard>

        <p className="text-[11px] text-slate-500 text-center leading-relaxed px-2 pt-2">
          Virtual gifts are for entertainment, social expression, and in-app charm progression only and
          hold no external monetary value. Please enjoy responsibly.
        </p>
      </div>
    </div>
  );
};

const SectionCard: React.FC<{ num: string; title: string; children: React.ReactNode }> = ({
  num,
  title,
  children,
}) => (
  <div className="relative rounded-2xl bg-white/95 p-4 sm:p-5 shadow-sm border border-sky-100 overflow-hidden">
    <span
      aria-hidden="true"
      className="pointer-events-none select-none absolute top-1 left-3 text-4xl font-black text-sky-200/70"
    >
      {num}
    </span>
    <div className="relative z-10 space-y-2">
      <h3 className="text-center text-sm sm:text-base font-black text-slate-900 flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
        <span>{title}</span>
        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
      </h3>
      {children}
    </div>
  </div>
);
