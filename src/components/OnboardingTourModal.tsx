import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface OnboardingTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGiftSheet?: () => void;
  onOpenRooms?: () => void;
}

const TOUR_STEPS = [
  {
    icon: ShieldCheck,
    tone: 'from-emerald-500 to-teal-600',
    title: 'Welcome to Free Cloud Mode',
    body: 'Sign in once with Google to keep your profile, Gold Coins, Charm, Gift Wall, and daily progress synced automatically at $0 cost.',
    tip: 'Works seamlessly on both live web hosting and GitHub Pages.',
  },
  {
    icon: Gift,
    tone: 'from-rose-500 to-pink-600',
    title: 'Real Gift Wall & Combo Sends',
    body: 'Tap the floating Gift button anytime to slide up all gifts with custom vector icons. Keep tapping the glowing Combo button to build streaks and earn cashback!',
    tip: 'Every gift lights up your Gift Wall and boosts Charm.',
  },
  {
    icon: Users,
    tone: 'from-indigo-500 to-purple-600',
    title: 'Interactive Family Club',
    body: 'Open Family Club from your Profile to spin the free daily Gashapon, complete daily tasks, unlock 3-tier Gold Chests, and redeem Family Points.',
    tip: 'Daily tasks and chests reset every day at 00:00 UTC.',
  },
  {
    icon: Mic,
    tone: 'from-amber-500 to-orange-600',
    title: 'Voice Rooms & Gaming Arena',
    body: 'Jump into Voice Rooms to chill with friends, or compete inside the Gaming Arena to climb XP levels and unlock shiny profile frames.',
    tip: 'Tap the Help button anytime to replay this quick guide.',
  },
];

export const ONBOARDING_STORAGE_KEY = 'rgn_onboarding_seen_v1';

export const OnboardingTourModal: React.FC<OnboardingTourModalProps> = ({
  isOpen,
  onClose,
  onOpenGiftSheet,
  onOpenRooms,
}) => {
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const current = TOUR_STEPS[step];
  const Icon = current.icon;
  const isLast = step === TOUR_STEPS.length - 1;

  const handleFinish = () => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore storage failure
    }
    setStep(0);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick App Tour"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#16192a] text-white border border-white/15 shadow-2xl overflow-hidden">
        {/* Top Colored Header */}
        <div className={`relative bg-gradient-to-br ${current.tone} px-6 pt-8 pb-6 text-center`}>
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Skip tour"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-16 h-16 mx-auto rounded-2xl bg-white/20 backdrop-blur-md border border-white/35 flex items-center justify-center shadow-lg mb-3">
            <Icon className="w-8 h-8 text-white" />
          </div>
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/20 text-[10px] font-black uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>
              Step {step + 1} of {TOUR_STEPS.length}
            </span>
          </div>
          <h3 className="text-lg font-black leading-snug">{current.title}</h3>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-200 leading-relaxed text-center">{current.body}</p>
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-[11px] text-amber-200 text-center font-semibold">
            {current.tip}
          </div>

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                onClick={() => setStep(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-rose-400' : 'w-2 bg-white/25 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="px-3.5 py-2.5 rounded-xl text-slate-400 hover:text-white text-xs font-bold"
              >
                Skip
              </button>
            )}

            {isLast ? (
              <div className="flex items-center gap-2">
                {onOpenRooms && (
                  <button
                    type="button"
                    onClick={() => {
                      handleFinish();
                      onOpenRooms();
                    }}
                    className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                  >
                    Rooms
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleFinish();
                    onOpenGiftSheet?.();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-xs font-black shadow-lg hover:brightness-110"
                >
                  Start Exploring
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-xs font-black inline-flex items-center gap-1 shadow-lg hover:brightness-110"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
