import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Gift,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  buildInviteLink,
  clearPendingReferralCode,
  getPendingReferralCode,
  loadReferralState,
  mergeReferralState,
  normalizeInviteCode,
  saveReferralState,
  type ReferralState,
} from '../utils/referralStorage';
import { soundEngine } from '../utils/sound';

interface InviteMilestone {
  id: string;
  target: number;
  coins: number;
  xp: number;
  title: string;
}

const INVITE_MILESTONES: InviteMilestone[] = [
  { id: 'share_1', target: 1, coins: 100, xp: 60, title: 'First Invite Shared' },
  { id: 'share_3', target: 3, coins: 250, xp: 150, title: 'Squad Recruiter (3)' },
  { id: 'share_5', target: 5, coins: 500, xp: 300, title: 'Network Ambassador (5)' },
];

interface ReferAndEarnModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  inviteCode: string;
  referredBy?: string;
  isPlayerLoggedIn: boolean;
  onRequireLogin: () => void;
  onRewardCoins: (payload: { coins: number; xp: number; label: string }) => void;
  serverState?: ReferralState | null;
  onSyncState?: (next: ReferralState) => void;
}

export const ReferAndEarnModal: React.FC<ReferAndEarnModalProps> = ({
  isOpen,
  onClose,
  userId,
  inviteCode,
  referredBy,
  isPlayerLoggedIn,
  onRequireLogin,
  onRewardCoins,
  serverState,
  onSyncState,
}) => {
  const safeOwnCode = normalizeInviteCode(inviteCode || 'RGNPLAY');
  const inviteLink = useMemo(() => buildInviteLink(safeOwnCode), [safeOwnCode]);

  const [refState, setRefState] = useState<ReferralState>(() =>
    mergeReferralState(loadReferralState(userId), serverState)
  );
  const [friendCodeInput, setFriendCodeInput] = useState<string>(
    () => getPendingReferralCode() || ''
  );
  const [copiedType, setCopiedType] = useState<'link' | 'code' | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const alreadyApplied = Boolean(refState.appliedCode || referredBy);
  const displayedAppliedCode = refState.appliedCode || referredBy || '';

  const copyText = async (value: string, type: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedType(type);
    soundEngine.playClick();
    setTimeout(() => setCopiedType((cur) => (cur === type ? null : cur)), 2000);
  };

  const recordShareAction = () => {
    const next: ReferralState = {
      ...refState,
      invitesSharedCount: refState.invitesSharedCount + 1,
    };
    saveReferralState(userId, next);
    setRefState(next);
    onSyncState?.(next);
  };

  const handleNativeShare = async () => {
    const shareText = `Join me on RAINAKSH GAMING NETWORK (RGN)! Use my invite code ${safeOwnCode} and we both earn bonus Gold Coins: ${inviteLink}`;
    recordShareAction();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join RAINAKSH GAMING NETWORK',
          text: shareText,
          url: inviteLink,
        });
        setFeedback({ kind: 'ok', text: 'Invite shared! Check milestones below to claim bonus coins.' });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await copyText(inviteLink, 'link');
    setFeedback({ kind: 'ok', text: 'Invite link copied! Paste it on WhatsApp or Telegram.' });
  };

  const handleApplyFriendCode = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isPlayerLoggedIn) {
      onClose();
      onRequireLogin();
      return;
    }
    if (alreadyApplied) {
      setFeedback({ kind: 'err', text: 'A referral code has already been applied to this account.' });
      return;
    }
    const clean = normalizeInviteCode(friendCodeInput);
    if (clean.length < 3) {
      setFeedback({ kind: 'err', text: 'Please enter a valid invite code (at least 3 characters).' });
      return;
    }
    if (clean === safeOwnCode) {
      setFeedback({ kind: 'err', text: 'You cannot use your own invite code.' });
      return;
    }

    const next: ReferralState = {
      ...refState,
      appliedCode: clean,
      appliedAt: new Date().toISOString(),
    };
    saveReferralState(userId, next);
    clearPendingReferralCode();
    setRefState(next);
    onSyncState?.(next);
    onRewardCoins({
      coins: 50,
      xp: 40,
      label: `Referral Welcome Bonus (${clean})`,
    });
    soundEngine.playLevelUp();
    setFeedback({
      kind: 'ok',
      text: `Invite code ${clean} applied! +50 Gold Coins & +40 XP added to your account.`,
    });
    try {
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
    } catch {
      // Ignore confetti error
    }
  };

  const handleClaimMilestone = (m: InviteMilestone) => {
    if (!isPlayerLoggedIn) {
      onClose();
      onRequireLogin();
      return;
    }
    if (refState.claimedMilestoneIds.includes(m.id)) return;
    if (refState.invitesSharedCount < m.target) return;

    const next: ReferralState = {
      ...refState,
      claimedMilestoneIds: [...refState.claimedMilestoneIds, m.id],
    };
    saveReferralState(userId, next);
    setRefState(next);
    onSyncState?.(next);
    onRewardCoins({
      coins: m.coins,
      xp: m.xp,
      label: `Invite Milestone: ${m.title}`,
    });
    soundEngine.playLevelUp();
    setFeedback({
      kind: 'ok',
      text: `Claimed ${m.title}! +${m.coins} Gold Coins & +${m.xp} XP unlocked.`,
    });
    try {
      confetti({ particleCount: 65, spread: 75, origin: { y: 0.5 } });
    } catch {
      // Ignore confetti error
    }
  };

  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Play live games & earn bonus Gold Coins on RAINAKSH GAMING NETWORK! Use my invite code *${safeOwnCode}* here: ${inviteLink}`
  )}`;

  const modal = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain"
    >
      <div className="coin-flip-popup-card w-full max-w-lg rounded-3xl overflow-hidden border border-emerald-400/40 bg-[#0b1324] text-white shadow-2xl my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                Refer &amp; Earn Bonus Coins
              </h2>
              <p className="text-[11px] text-emerald-50 font-medium truncate">
                Invite friends — both players unlock instant Gold Coins &amp; XP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Refer & Earn"
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold border ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Your Code & Invite Link */}
          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Your Personal Invite Code
              </span>
              <span className="text-[11px] font-mono text-amber-300 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                Up to +850 Bonus Coins
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-emerald-500/40 font-mono text-base font-extrabold tracking-widest text-amber-300 text-center">
                {safeOwnCode}
              </div>
              <button
                type="button"
                onClick={() => {
                  void copyText(safeOwnCode, 'code');
                  recordShareAction();
                }}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copiedType === 'code' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="text-[11px] text-slate-400 break-all bg-slate-950/70 rounded-xl px-3 py-2 border border-white/5 font-mono">
              {inviteLink}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Invite Link</span>
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => recordShareAction()}
                className="py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>Share on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Apply Friend's Invite Code */}
          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Gift className="w-4 h-4 text-amber-400" />
              <span>Have a Friend&apos;s Invite Code?</span>
            </div>

            {alreadyApplied ? (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Applied code <strong className="font-mono">{displayedAppliedCode}</strong> — welcome bonus claimed!
                </span>
              </div>
            ) : (
              <form onSubmit={handleApplyFriendCode} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={friendCodeInput}
                  onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. RGN01DR)"
                  maxLength={24}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-mono text-white placeholder:text-slate-500 uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shrink-0 transition-colors"
                >
                  Apply (+50 Coins)
                </button>
              </form>
            )}
          </div>

          {/* Invite Milestones */}
          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                Invite Milestones
              </span>
              <span className="text-[11px] font-mono text-cyan-300">
                {refState.invitesSharedCount} shared
              </span>
            </div>

            <div className="space-y-2">
              {INVITE_MILESTONES.map((m) => {
                const claimed = refState.claimedMilestoneIds.includes(m.id);
                const ready = refState.invitesSharedCount >= m.target && !claimed;
                const pct = Math.min(100, Math.round((refState.invitesSharedCount / m.target) * 100));
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
                      claimed
                        ? 'bg-emerald-950/35 border-emerald-500/30'
                        : ready
                        ? 'bg-amber-950/30 border-amber-400/50'
                        : 'bg-slate-950/70 border-white/10'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-white truncate">{m.title}</span>
                        <span className="font-mono text-[11px] text-amber-300 shrink-0">
                          +{m.coins}c · +{m.xp}XP
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            claimed ? 'bg-emerald-400' : ready ? 'bg-amber-400' : 'bg-cyan-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {claimed ? (
                      <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold shrink-0">
                        CLAIMED
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => handleClaimMilestone(m)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold shrink-0 transition-colors ${
                          ready
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {ready ? 'CLAIM' : `${refState.invitesSharedCount}/${m.target}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
