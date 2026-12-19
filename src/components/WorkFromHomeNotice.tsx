import React from 'react';
import { ArrowRight, ArrowUpRight, Briefcase, Radio } from 'lucide-react';

export const RAINAKSH_WFH_URL = 'https://rainaksh.github.io';

interface WorkFromHomeNoticeProps {
  variant?: 'ticker' | 'card' | 'compact' | 'pill';
  className?: string;
}

export const WorkFromHomeNotice: React.FC<WorkFromHomeNoticeProps> = ({
  variant = 'card',
  className = '',
}) => {
  /* Single-line RainAksh Network Portal Link Bar (sits cleanly at the bottom above footer nav) */
  if (variant === 'ticker') {
    const message =
      'Paise Kamane Ho ya Work From Home? Direct Bank/UPI Rewards Portal — rainaksh.github.io · RAINAKSH GAMING NETWORK Official';
    return (
      <div
        className={`relative isolate w-full bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] text-slate-950 border-y border-amber-500/60 px-2.5 sm:px-4 h-8 flex items-center gap-2 overflow-hidden ${className}`}
      >
        <a
          href={RAINAKSH_WFH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950 text-[#facc15] text-[9.5px] font-black leading-none tracking-wider whitespace-nowrap shrink-0 shadow-sm"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse motion-reduce:hidden shrink-0" />
          <span>LIVE</span>
        </a>

        <a
          href={RAINAKSH_WFH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-0 flex-1 min-w-0 h-full flex items-center overflow-hidden whitespace-nowrap px-1 text-[11px] font-extrabold text-slate-950"
          title="Visit rainaksh.github.io"
        >
          <span className="rgn-marquee-track gap-12">
            <span>{message}</span>
            <span aria-hidden="true">{message}</span>
          </span>
        </a>

        <a
          href={RAINAKSH_WFH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950 hover:bg-slate-800 text-[#facc15] text-[10px] font-black leading-none whitespace-nowrap shrink-0 transition-colors shadow-sm"
        >
          <span className="hidden sm:inline">rainaksh.github.io</span>
          <span className="sm:hidden">रिवॉर्ड्स</span>
          <ArrowRight className="w-3 h-3 shrink-0" />
        </a>
      </div>
    );
  }

  if (variant === 'pill') {
    return (
      <a
        href={RAINAKSH_WFH_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="Work From Home · Earn Money at rainaksh.github.io"
        className={`group inline-flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 rounded-xl bg-[#0c2329] hover:bg-[#11313a] text-emerald-300 border border-emerald-400/50 font-extrabold text-[11px] sm:text-xs transition-colors whitespace-nowrap shrink-0 ${className}`}
      >
        <span className="relative flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 shrink-0">
          <Radio className="w-3 h-3" />
        </span>
        <span className="hidden sm:inline">Earn · WFH</span>
        <span className="sm:hidden">WFH</span>
        <ArrowUpRight className="w-3 h-3 shrink-0 opacity-85" />
      </a>
    );
  }

  if (variant === 'compact') {
    return (
      <a
        href={RAINAKSH_WFH_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`group rgn-sub-card flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 w-full px-3.5 sm:px-4 py-3 rounded-2xl transition-colors overflow-hidden ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-400 text-slate-950 shrink-0 shadow-sm">
            <Briefcase className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-rose-500 dark:text-amber-300">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[8.5px] leading-none shrink-0">
                <Radio className="w-2.5 h-2.5" />
                LIVE
              </span>
              <span className="truncate">Live Notice</span>
            </div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
              Work From Home &amp; Paise Kamayein
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 group-hover:bg-amber-300 text-slate-950 text-xs font-black whitespace-nowrap shrink-0">
          <span>rainaksh.github.io</span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
        </span>
      </a>
    );
  }

  return (
    <section
      aria-label="Work From Home Live Notice"
      className={`rgn-sub-card relative overflow-hidden rounded-2xl p-3.5 sm:p-4 ${className}`}
    >
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-slate-950 shadow-md shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black leading-none tracking-wide shrink-0">
                <Radio className="w-2.5 h-2.5 shrink-0" />
                LIVE
              </span>
              <span>Live Notice</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="text-emerald-700 dark:text-emerald-300">Direct Earning Portal</span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug tracking-tight mt-1">
              Paise Kamane Ho ya Work From Home Chahiye?
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
              Abhi visit karein official earning portal{' '}
              <span className="font-mono font-bold text-amber-700 dark:text-amber-300 break-all">rainaksh.github.io</span> par.
            </p>
          </div>
        </div>

        <a
          href={RAINAKSH_WFH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group rgn-action-gradient w-full sm:w-auto min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 text-center transition-colors active:opacity-90 shrink-0"
        >
          <span className="break-words">Open rainaksh.github.io</span>
          <ArrowUpRight className="w-4 h-4 shrink-0" />
        </a>
      </div>
    </section>
  );
};
