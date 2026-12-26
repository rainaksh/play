import React, { useState } from 'react';
import { Award, Flame, Gift, HelpCircle, Sparkles, UserPlus, X } from 'lucide-react';
import { soundEngine } from '../utils/sound';

interface QuickRewardsDockProps {
  hasClaimableBadge: boolean;
  hasClaimableStreak: boolean;
  onOpenAchievements: () => void;
  onOpenRefer: () => void;
  onOpenStreak: () => void;
  onOpenTour: () => void;
  onOpenGifts: () => void;
}

export const QuickRewardsDock: React.FC<QuickRewardsDockProps> = ({
  hasClaimableBadge,
  hasClaimableStreak,
  onOpenAchievements,
  onOpenRefer,
  onOpenStreak,
  onOpenTour,
  onOpenGifts,
}) => {
  const [expanded, setExpanded] = useState(false);
  const hasAnyAlert = hasClaimableBadge || hasClaimableStreak;

  const actions = [
    {
      id: 'badges',
      label: 'Badges',
      icon: Award,
      cls: 'bg-violet-600 border-violet-300/60 text-white',
      dot: hasClaimableBadge ? 'bg-amber-300 border-slate-950' : '',
      onClick: () => {
        setExpanded(false);
        onOpenAchievements();
      },
    },
    {
      id: 'refer',
      label: 'Invite',
      icon: UserPlus,
      cls: 'bg-emerald-600 border-emerald-300/60 text-white',
      dot: '',
      onClick: () => {
        setExpanded(false);
        onOpenRefer();
      },
    },
    {
      id: 'streak',
      label: '7-Day Streak',
      icon: Flame,
      cls: 'bg-amber-500 border-amber-200/80 text-slate-950',
      dot: hasClaimableStreak ? 'bg-rose-500 border-white' : '',
      onClick: () => {
        setExpanded(false);
        onOpenStreak();
      },
    },
    {
      id: 'tour',
      label: 'Quick Tour',
      icon: HelpCircle,
      cls: 'bg-slate-900/95 border-white/25 text-amber-300',
      dot: '',
      onClick: () => {
        setExpanded(false);
        onOpenTour();
      },
    },
  ];

  return (
    <div className="fixed right-3 bottom-[max(8.75rem,calc(7.75rem+env(safe-area-inset-bottom)))] z-30 flex flex-col items-end gap-2">
      {/* Expanded Menu Items */}
      {expanded && (
        <div className="flex flex-col items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
          {actions.map((item) => {
            const IconComp = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  item.onClick();
                }}
                aria-label={item.label}
                className="flex items-center gap-2 group"
              >
                <span className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-white/15 text-[11px] font-bold text-white shadow-lg whitespace-nowrap">
                  {item.label}
                </span>
                <span
                  className={`relative w-10 h-10 rounded-full border shadow-lg flex items-center justify-center group-hover:scale-105 active:scale-95 transition-transform ${item.cls}`}
                >
                  <IconComp className="w-4 h-4" />
                  {item.dot && (
                    <span
                      className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border animate-pulse ${item.dot}`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Collapsible Rewards Toggle FAB */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setExpanded((v) => !v);
        }}
        aria-label={expanded ? 'Close Rewards Menu' : 'Open Rewards Menu'}
        title="Rewards, Badges, Invite & Streak"
        className={`relative w-10 h-10 rounded-full border shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-all ${
          expanded
            ? 'bg-slate-900 border-white/30 text-white'
            : 'bg-gradient-to-br from-amber-400 via-orange-500 to-violet-600 border-white/50 text-white'
        }`}
      >
        {expanded ? <X className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
        {!expanded && hasAnyAlert && (
          <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-rose-500 border-2 border-white animate-pulse" />
        )}
      </button>

      {/* Primary Gifts Drawer Button */}
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setExpanded(false);
          onOpenGifts();
        }}
        aria-label="Open Gifts Drawer"
        title="Send Gift & Flirt"
        className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 text-white shadow-[0_10px_28px_-6px_rgba(244,63,94,0.65)] border-2 border-white/60 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
      >
        <Gift className="w-5 h-5" />
      </button>
    </div>
  );
};
