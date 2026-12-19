import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Gamepad2,
  KeyRound,
  LogIn,
  Mic,
  Pause,
  Play,
  RotateCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { SponsorResolvedCard } from '../types';
import { soundEngine } from '../utils/sound';
import { CoinCrestEmblem, triggerCoinFlipBurst } from './CoinFlipLogoBurst';

export type IntroPhase = 0 | 1 | 2;

interface CoinFlipIntroStageProps {
  isOpen: boolean;
  sponsorCard: SponsorResolvedCard | null;
  onClose: () => void;
  onSelectRegister: () => void;
  onSelectLogin: () => void;
  onSelectSponsor: () => void;
}

const PHASE_STEPS: Array<{ id: IntroPhase; label: string }> = [
  { id: 0, label: '1 · Brand' },
  { id: 1, label: '2 · Overview' },
  { id: 2, label: '3 · Get Started' },
];

const PHASE_DWELL_MS: Record<IntroPhase, number> = {
  0: 3400,
  1: 5400,
  2: 0,
};

export const CoinFlipIntroStage: React.FC<CoinFlipIntroStageProps> = ({
  isOpen,
  sponsorCard,
  onClose,
  onSelectRegister,
  onSelectLogin,
  onSelectSponsor,
}) => {
  const [phase, setPhase] = useState<IntroPhase>(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const [paused, setPaused] = useState(false);
  const swapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFlipTimers = useCallback(() => {
    if (swapTimerRef.current) {
      clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const flipToPhase = useCallback(
    (next: IntroPhase) => {
      if (next === phase) return;
      clearFlipTimers();
      setIsFlipping(true);
      // Swap face smoothly right as card reaches edge-on (90deg) at ~440ms of 980ms turn
      swapTimerRef.current = setTimeout(() => {
        setPhase(next);
      }, 440);
      settleTimerRef.current = setTimeout(() => {
        setIsFlipping(false);
      }, 980);
    },
    [clearFlipTimers, phase]
  );

  useEffect(() => {
    if (!isOpen) return;
    clearFlipTimers();
    setPhase(0);
    setIsFlipping(false);
    setPaused(false);
    return () => {
      clearFlipTimers();
    };
  }, [isOpen, clearFlipTimers]);

  // Relaxed, readable auto-turn cadence: Brand (3.4s) -> Overview (5.4s) -> Get Started
  useEffect(() => {
    if (!isOpen || paused || isFlipping) return;
    const dwell = PHASE_DWELL_MS[phase];
    if (!dwell) return;
    const nextPhase: IntroPhase = phase === 0 ? 1 : 2;
    const timer = setTimeout(() => {
      flipToPhase(nextPhase);
    }, dwell);
    return () => clearTimeout(timer);
  }, [isOpen, phase, paused, isFlipping, flipToPhase]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAction = (fn: () => void) => {
    soundEngine.playChime();
    triggerCoinFlipBurst('action');
    onClose();
    fn();
  };

  const activeDwellMs = PHASE_DWELL_MS[phase];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RAINAKSH GAMING NETWORK Welcome Showcase"
      data-skip-coin-seal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-300"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="w-full max-w-lg flex flex-col items-center gap-3.5 max-h-[94dvh] overflow-y-auto scrollbar-none py-1">
        {/* Top Segmented Step Control + Pause / Skip */}
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/10 overflow-x-auto scrollbar-none">
            {PHASE_STEPS.map((step) => {
              const active = phase === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setPaused(true);
                    soundEngine.playClick();
                    flipToPhase(step.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors min-h-[34px] ${
                    active
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {step.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {phase !== 2 && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume auto-play' : 'Pause auto-play'}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center border border-white/10 transition-colors"
                title={paused ? 'Resume auto-advance' : 'Pause auto-advance'}
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1 shrink-0 min-h-[36px] transition-colors"
            >
              <span>Skip</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Smooth Weighted 3D Coin Medallion Card */}
        <div className="w-full perspective-[1600px]">
          <div
            className={`relative w-full overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/95 shadow-[0_24px_64px_-16px_rgba(16,185,129,0.38)] p-6 sm:p-8 text-white ${
              isFlipping ? 'coin-stage-flipping' : 'coin-stage-resting'
            }`}
          >
            {/* Refined Inner Minted Gold-Emerald Rim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-2xl border border-amber-200/15"
            />
            {/* Soft Ambient Spotlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-48 rounded-full bg-emerald-400/12 blur-3xl"
            />

            {/* PHASE 0: CALM LUXURY SPINNING MEDALLION BRAND SHOWCASE */}
            {phase === 0 && (
              <div className="relative z-10 flex flex-col items-center text-center py-4 sm:py-6 space-y-5">
                <div className="relative flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="logo-ambient-aura absolute -inset-5 rounded-full pointer-events-none"
                  />
                  <div className="coin-medallion-spin">
                    <CoinCrestEmblem className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_0_24px_rgba(251,191,36,0.35)]" />
                  </div>
                </div>

                <div className="space-y-2.5 max-w-sm">
                  <div className="inline-flex flex-wrap items-center justify-center gap-2 leading-none">
                    <span className="font-display text-3xl sm:text-4xl font-black tracking-[-0.015em] bg-gradient-to-r from-white via-[#fef9c3] to-[#facc15] bg-clip-text text-transparent">
                      RainAksh
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#082536] border border-cyan-400/75 text-[10px] sm:text-[11px] font-black tracking-[0.11em] uppercase shadow-[0_0_12px_rgba(34,211,238,0.2)]">
                      <span className="text-emerald-300">Gaming</span>
                      <span className="text-cyan-300">Network</span>
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Official RGN Live Multiplayer Gaming Arena &amp; Earning Network
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      soundEngine.playClick();
                      flipToPhase(1);
                    }}
                    className="btn-3d btn-3d-emerald min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-2"
                  >
                    <span>Explore Platform</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PHASE 1: READABLE PLATFORM OVERVIEW */}
            {phase === 1 && (
              <div className="relative z-10 space-y-5 py-1">
                <div className="flex items-center gap-3.5">
                  <CoinCrestEmblem className="w-12 h-12 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-amber-300">
                      Platform Overview
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight text-balance">
                      Everything Inside RAINAKSH GAMING NETWORK
                    </h2>
                  </div>
                </div>

                <div className="space-y-2.5 text-left">
                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                      <Gamepad2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        Live Multiplayer Arena
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Challenge friends in Connect-4, Ludo, Tic-Tac-Toe, Trivia &amp; Squad Tournaments.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        Live Voice Rooms &amp; Custom Avatars
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Join live voice seats, customize avatar frames, and set animated themes.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        Verified Player ID Across Devices
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Your Verified Player ID, @username, profile &amp; game stats stay synced everywhere.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      soundEngine.playClick();
                      flipToPhase(0);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaused(true);
                      soundEngine.playClick();
                      flipToPhase(2);
                    }}
                    className="btn-3d btn-3d-emerald min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <span>Next: Account Access</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* PHASE 2: CLEAR REGISTRATION & LOGIN OPTIONS */}
            {phase === 2 && (
              <div className="relative z-10 space-y-5 py-1">
                <div className="flex items-center gap-3.5">
                  <CoinCrestEmblem className="w-12 h-12 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-emerald-300">
                      Account &amp; Entry
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight text-balance">
                      {sponsorCard
                        ? `Invited by ${sponsorCard.displayName}`
                        : 'Create Free ID or Sign In'}
                    </h2>
                  </div>
                </div>

                {sponsorCard && (
                  <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-200 truncate">
                        Verified Sponsor: {sponsorCard.displayName}
                      </div>
                      <div className="font-mono text-[11px] text-emerald-300 mt-0.5 tabular-nums">
                        ID: {sponsorCard.shortUserId}
                        {sponsorCard.username ? ` · @${sponsorCard.username}` : ''}
                      </div>
                    </div>
                    <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0" />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>New Registration</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Choose a unique @username + email to claim your permanent Player ID &amp; 3D Room ID.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>Member Sign In</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sign in securely anytime using your permanent User ID and private password.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleAction(onSelectRegister)}
                    className="btn-3d btn-3d-emerald min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Create ID</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAction(onSelectLogin)}
                    className="btn-3d btn-3d-amber min-h-[44px] px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                  </button>
                </div>
              </div>
            )}

            {/* Gentle Linear Countdown Bar when Auto-Playing */}
            {activeDwellMs > 0 && (
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1 bg-white/10 overflow-hidden"
              >
                <div
                  key={`${phase}-${paused ? 'paused' : 'run'}`}
                  className="h-full origin-left bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400"
                  style={
                    paused || isFlipping
                      ? { transform: 'scaleX(0.25)', opacity: 0.45 }
                      : {
                          animation: `coinCountdownFill ${activeDwellMs}ms linear forwards`,
                        }
                  }
                />
              </div>
            )}
          </div>
        </div>

        {/* Calm Footer Controls */}
        <div className="flex items-center justify-center gap-4 text-xs text-slate-300">
          <button
            type="button"
            onClick={() => {
              setPaused(false);
              soundEngine.playClick();
              flipToPhase(0);
            }}
            className="min-h-[40px] px-2 hover:text-white inline-flex items-center gap-1.5 font-semibold transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Replay Intro</span>
          </button>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="min-h-[40px] px-2 hover:text-white font-semibold transition-colors"
          >
            Go to Home Screen →
          </button>
        </div>
      </div>
    </div>
  );
};
