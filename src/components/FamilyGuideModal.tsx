import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Coins,
  Gift,
  MessageCircle,
  Mic,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';

interface FamilyGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGiftSheet?: () => void;
  onOpenVoiceRoom?: () => void;
}

const FAQS = [
  {
    q: '1. Family Activeness and Family Level',
    a: 'Complete daily family tasks, join voice room parties, and send family gifts to raise Daily Activeness. Reaching 20 / 60 / 100 unlocks bonus chests and upgrades your Family Level for bigger weekly perks.',
  },
  {
    q: '2. What do Family Funds do?',
    a: 'Family Funds can be redeemed inside the Family Store for Gold Coin bundles, Wish Bottles, Heart cards, and exclusive avatar frames for loyal family members.',
  },
  {
    q: '3. A family chest expired and members didn’t claim all the rewards',
    a: 'Unclaimed Family Chests reset daily at midnight server time. Make sure to claim 5,000 / 32,000 / 240,000 Gold Chests before reset so no rewards are lost!',
  },
];

export const FamilyGuideModal: React.FC<FamilyGuideModalProps> = ({
  isOpen,
  onClose,
  onOpenGiftSheet,
  onOpenVoiceRoom,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [gashaponMsg, setGashaponMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const spinFreeGashapon = () => {
    const prizes = [
      'RGN Star Badge (+10 Charm)',
      'Fireworks Gift Card',
      'Noble Frame 1-Day Trial',
      '+5 Bonus Family Activeness',
    ];
    const picked = prizes[Math.floor(Math.random() * prizes.length)];
    setGashaponMsg(`Daily Twist Won: ${picked}!`);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-gradient-to-b from-[#3b2f8c] via-[#4c38a8] to-[#2e236c] text-white overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Family Guide"
    >
      {/* Top Bar */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3 bg-[#352980]/90 backdrop-blur-md border-b border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-base sm:text-lg font-black">Family Guide</h2>
      </div>

      <div className="max-w-lg mx-auto px-4 pb-10 pt-4 space-y-5">
        {/* Hero Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-amber-300 via-sky-300 to-indigo-400 p-6 text-center text-slate-950 shadow-xl relative overflow-hidden">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 text-xs font-black mb-2">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            <span>RGN Family Club</span>
          </div>
          <h3 className="text-3xl font-black tracking-tight drop-shadow-sm text-white">
            Family Guide
          </h3>
          <p className="text-xs font-bold text-indigo-950/85 mt-1">
            Team up, earn free daily Gold &amp; unlock Family War glory!
          </p>
        </div>

        {/* SECTION: FAMILY BONUS */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-4">
          <h4 className="text-center text-base font-black tracking-wide text-amber-200">
            ✦ Family Bonus ✦
          </h4>

          {/* Gashapon Machine */}
          <div className="rounded-2xl bg-[#272059] p-4 space-y-3 border border-indigo-400/30">
            <div className="text-xs font-extrabold text-white">
              ◆ &quot;Family Gashapon Machine&quot; Free Everyday
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-white/10 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>RGN Star</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-300 shrink-0" />
                <span>Noble Frame</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 flex items-center gap-2">
                <Gift className="w-4 h-4 text-pink-300 shrink-0" />
                <span>Fireworks</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/10 flex items-center gap-2">
                <Coins className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Gold Reward</span>
              </div>
            </div>
            {gashaponMsg && (
              <div className="p-2 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 text-center">
                {gashaponMsg}
              </div>
            )}
            <button
              type="button"
              onClick={spinFreeGashapon}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-xs shadow hover:brightness-105"
            >
              Try Free Preview Twist
            </button>
          </div>

          {/* Family Chest */}
          <div className="rounded-2xl bg-[#272059] p-4 space-y-3 border border-indigo-400/30">
            <div className="text-xs font-extrabold text-white">
              ◆ &quot;Family Chest&quot; Definitely get Gold &amp; rare props
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: '5,000', tone: 'from-sky-400 to-blue-600' },
                { label: '32,000', tone: 'from-amber-400 to-orange-500' },
                { label: '240,000', tone: 'from-fuchsia-400 to-amber-400' },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-xl bg-white/10 p-2.5 flex flex-col items-center gap-1"
                >
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.tone} flex items-center justify-center shadow`}
                  >
                    <Gift className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-[10px] text-white/75">Unclaimed</span>
                  <span className="text-xs font-mono font-black text-amber-300">{c.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Family Task */}
          <div className="rounded-2xl bg-white text-slate-900 p-4 space-y-3">
            <div className="text-xs font-extrabold">
              ◆ &quot;Family Task&quot; Lots of Gold &amp; funds waiting to collect
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold">Today&apos;s Family Activeness: 30</span>
              <span className="text-slate-400">Reset daily at 00:00</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full w-1/3 bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full" />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
              <span>20 ✓</span>
              <span>60</span>
              <span>100</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGiftSheet?.();
              }}
              className="w-full py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs"
            >
              Go Send Family Gift
            </button>
          </div>

          {/* Family Store */}
          <div className="rounded-2xl bg-white text-slate-900 p-4 space-y-3">
            <div className="text-xs font-extrabold">
              ◆ &quot;Family Store&quot; Redeem Gold &amp; Gift Cards
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              {[
                { name: '120 Gold', cost: '200 pts' },
                { name: '300 Gold', cost: '500 pts' },
                { name: '600 Gold', cost: '1,000 pts' },
              ].map((s) => (
                <div key={s.name} className="rounded-xl bg-amber-50 border border-amber-200 p-2">
                  <Coins className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <div className="font-extrabold">{s.name}</div>
                  <div className="text-[10px] text-slate-500">{s.cost}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION: FAMILY GAMEPLAY */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-3">
          <h4 className="text-center text-base font-black tracking-wide text-amber-200">
            ✦ Family Gameplay ✦
          </h4>

          <div className="rounded-2xl bg-[#272059] p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/30 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Family Group Chat</div>
              <div className="text-[11px] text-white/75">
                Meet friends, share voice notes, and build your squad.
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-r from-rose-600/80 to-indigo-700/80 p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/25 flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Family War Event</div>
              <div className="text-[11px] text-white/85">
                Weekly team battles with trophies, frames &amp; server spotlights.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVoiceRoom?.();
            }}
            className="w-full rounded-2xl bg-[#272059] hover:bg-[#322970] p-3.5 flex items-center gap-3 text-left transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-500/30 flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5 text-rose-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Family Voice Room</div>
              <div className="text-[11px] text-white/75">
                Take a mic seat to catch live red packets &amp; flying gifts!
              </div>
            </div>
          </button>
        </section>

        {/* SECTION: INTRODUCTION FAQ */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-2">
          <h4 className="text-center text-base font-black tracking-wide text-amber-200 mb-2">
            ✦ Introduction ✦
          </h4>
          {FAQS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q} className="rounded-xl bg-[#272059] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left text-xs font-bold"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {expanded && (
                  <div className="px-3.5 pb-3 text-[11px] text-white/80 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
