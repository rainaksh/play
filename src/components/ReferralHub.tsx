import React, { useState } from 'react';
import {
  AtSign,
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  Gamepad2,
  Heart,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { SquadMember, SupportedLanguage, UserProfile } from '../types';
import { translations } from '../utils/i18n';
import { LiveApi } from '../lib/realtimeClient';
import { FirestoreService } from '../services/firestoreService';
import { soundEngine } from '../utils/sound';

interface ReferralHubProps {
  user: UserProfile;
  squad: SquadMember[];
  language: SupportedLanguage;
  isFirebaseSignedIn: boolean;
  onUsernameUpdated: (username: string) => void;
}

export const ReferralHub: React.FC<ReferralHubProps> = ({
  user,
  squad,
  language,
  isFirebaseSignedIn,
  onUsernameUpdated,
}) => {
  const t = translations[language];
  const [copiedKey, setCopiedKey] = useState<'id' | 'username' | null>(null);

  // Username claim state
  const [usernameInput, setUsernameInput] = useState(user.username || '');
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Live Squad Lookup state (supports BOTH User ID and Username)
  const [lookupInput, setLookupInput] = useState('');
  const [lookupResult, setLookupResult] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://ioisplay.gg';
  const idInviteUrl = `${origin}/?ref=${user.shortUserId}`;
  const usernameInviteUrl = user.username ? `${origin}/?ref=${user.username}` : null;

  const handleCopyLink = (which: 'id' | 'username', url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(which);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleClaimUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = usernameInput.trim().toLowerCase();
    setUsernameFeedback(null);
    if (!/^[a-z0-9]{3,20}$/.test(cleaned)) {
      setUsernameFeedback({
        type: 'err',
        text: 'Use 3-20 lowercase letters & numbers only (no symbols or spaces).',
      });
      return;
    }

    setUsernameSaving(true);
    try {
      await LiveApi.claimUsername(user.id, cleaned);
      if (isFirebaseSignedIn) {
        await FirestoreService.claimUsername({
          uid: user.id,
          shortUserId: user.shortUserId,
          username: cleaned,
        }).catch(() => {});
      }
      onUsernameUpdated(cleaned);
      soundEngine.playChime();
      setUsernameFeedback({
        type: 'ok',
        text: `Username @${cleaned} locked & active! Both your ID (${user.shortUserId}) and @${cleaned} now work in squad invite links.`,
      });
    } catch (err) {
      setUsernameFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to claim username.',
      });
    } finally {
      setUsernameSaving(false);
    }
  };

  const handleLookupPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookupLoading(true);
    setLookupResult(null);
    try {
      const res = await LiveApi.resolveReferral(lookupInput.trim());
      if (res.found && res.referrer) {
        setLookupResult(
          `Found via ${res.matchedBy === 'shortUserId' ? 'Unique Player ID' : 'Username'}: ${res.referrer.displayName} (${res.referrer.shortUserId}${res.referrer.username ? ` · @${res.referrer.username}` : ''}) · Lvl ${res.referrer.level || 1}`
        );
      }
    } catch {
      if (isFirebaseSignedIn) {
        const fbRes = await FirestoreService.resolveReferralIdentifier(lookupInput.trim());
        if (fbRes) {
          setLookupResult(
            `Verified in Cloud Registry: ${fbRes.shortUserId}${fbRes.username ? ` (@${fbRes.username})` : ''}`
          );
          setLookupLoading(false);
          return;
        }
      }
      setLookupResult('No active player found for that User ID or Username.');
    } finally {
      setLookupLoading(false);
    }
  };

  const totalCoopXp = squad.reduce((acc, m) => acc + m.coopXpContributed, 0);
  const totalSquadMatches = squad.reduce((acc, m) => acc + m.matchesTogether, 0);
  const preferredShareUrl = usernameInviteUrl || idInviteUrl;

  const whatsappShareHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Join my ioisplay Gaming Squad! Team up in Connect-4, Ludo & 3D Voice Rooms using my User/Sponsor ID ${user.shortUserId}${user.username ? ` or @${user.username}` : ''}: ${preferredShareUrl}`
  )}`;
  const telegramShareHref = `https://t.me/share/url?url=${encodeURIComponent(
    preferredShareUrl
  )}&text=${encodeURIComponent(
    `Play live multiplayer Connect-4, Ludo & 3D Party Games with me! Join via ${user.shortUserId}: ${preferredShareUrl}`
  )}`;

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Top Dual Squad Invite & Symbol-Free Identity Banner */}
      <div className="iois-hero-bar p-5 sm:p-6">
        <div className="max-w-3xl space-y-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1.5">
              <Gamepad2 className="w-4 h-4" />
              <span>Dual Gaming Squad Invite · ID &amp; Username Ready</span>
            </div>
            <h2 className="fluid-heading font-extrabold tracking-tight text-white">
              {t.squadHeadline}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              {t.squadSubtitle} Your <strong>User ID &amp; Sponsor ID are identical &amp; permanent ({user.shortUserId})</strong> — non-editable and globally unique — while your <strong>@username is editable anytime</strong>. Both create working squad invite links!
            </p>
          </div>

          {/* Link 1: Symbol-Free Short User ID & Sponsor ID Link */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
              <Fingerprint className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>1. Permanent User ID &amp; Sponsor ID Link ({user.shortUserId}):</span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex-1 min-w-0 bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-mono text-emerald-300 truncate">
                {idInviteUrl}
              </div>
              <button
                onClick={() => handleCopyLink('id', idInviteUrl)}
                className="iois-btn bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold shrink-0"
              >
                {copiedKey === 'id' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied ID Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy ID Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Link 2: Custom Username Squad Invite Link */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
              <AtSign className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                2. Custom @Username Invite Link (
                {user.username ? `@${user.username}` : 'Claim username below'}):
              </span>
            </div>
            {usernameInviteUrl ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 min-w-0 bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-mono text-amber-300 truncate">
                  {usernameInviteUrl}
                </div>
                <button
                  onClick={() => handleCopyLink('username', usernameInviteUrl)}
                  className="iois-btn bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shrink-0"
                >
                  {copiedKey === 'username' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied Handle Link</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Handle Link</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="px-4 py-3 rounded-xl bg-slate-800/50 border border-dashed border-slate-600 text-xs text-slate-400">
                Create your unique symbol-free username below to unlock your branded squad URL.
              </div>
            )}
          </div>

          {/* Social Share Links */}
          <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-700/60">
            <span className="text-xs text-slate-400">Invite Teammates:</span>
            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="iois-btn bg-emerald-700/40 hover:bg-emerald-600/50 text-emerald-200 border border-emerald-500/30"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            <a
              href={telegramShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="iois-btn bg-blue-700/40 hover:bg-blue-600/50 text-blue-200 border border-blue-500/30"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>
          </div>
        </div>
      </div>

      {/* Username Creator & Live Player Resolver */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <form
          onSubmit={handleClaimUsername}
          className="iois-card p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AtSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Create / Edit Your Gamer Username</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Editable letters &amp; numbers (`a-z`, `0-9`, 3–20 chars). Zero symbols and strictly unique across all User IDs, Room IDs &amp; Gaming IDs.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                @
              </span>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) =>
                  setUsernameInput(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20))
                }
                placeholder="e.g. aaravpro"
                className="w-full pl-8 pr-3.5 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <button
              type="submit"
              disabled={usernameSaving}
              className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-white shrink-0"
            >
              {usernameSaving ? 'Saving...' : user.username ? 'Update Handle' : 'Claim Handle'}
            </button>
          </div>

          {usernameFeedback && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                usernameFeedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{usernameFeedback.text}</span>
            </div>
          )}
        </form>

        <form
          onSubmit={handleLookupPlayer}
          className="iois-card p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Live Player ID &amp; @Username Lookup</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Verify any symbol-free Player ID (like `{user.shortUserId}`) or handle before inviting to your squad.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder={`Enter ${user.shortUserId} or username`}
              className="flex-1 min-w-0 px-3.5 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
            >
              {lookupLoading ? 'Checking...' : 'Find Player'}
            </button>
          </div>

          {lookupResult && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium break-words">
              {lookupResult}
            </div>
          )}
        </form>
      </div>

      {/* Squad Co-Op Perks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="iois-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Squad Co-Op Match Perks</h3>
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> Co-Op Level Multiplier
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white my-1 font-mono tabular-nums">
                  +25% Bonus XP
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Play Connect-4, Ludo Sprint, or Party Trivia with squadmates to level up faster.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
                Active
              </span>
            </div>

            <div className="p-4 rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-rose-50/50 dark:bg-rose-950/30 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> Party Room Charm Aura
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white my-1 font-mono tabular-nums">
                  +15 Charms / Match
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Every finished squad party match boosts everyone&apos;s Charm rank.
                </p>
              </div>
              <span className="text-xs font-mono text-rose-700 dark:text-rose-300 font-bold shrink-0">
                Squad Perk
              </span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-5 sm:p-6 border border-slate-700/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">
              Squad Telemetry
            </div>
            <h3 className="text-lg font-extrabold">Your Co-Op Party Impact</h3>
            <p className="text-xs text-slate-400 mt-1">
              Combined XP &amp; match count across teammates who joined using your Player ID or handle.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 my-5">
            <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700">
              <div className="text-[11px] text-slate-400">Co-Op XP Contributed</div>
              <div className="text-2xl font-extrabold font-mono text-emerald-400 mt-1 tabular-nums">
                +{totalCoopXp.toLocaleString()} XP
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700">
              <div className="text-[11px] text-slate-400">Matches Played Together</div>
              <div className="text-2xl font-extrabold font-mono text-amber-300 mt-1 tabular-nums">
                {totalSquadMatches}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 border-t border-slate-800 pt-3 flex items-center justify-between">
            <span>Active Squad Roster:</span>
            <span className="font-mono font-bold text-white">{squad.length} Players</span>
          </div>
        </div>
      </div>

      {/* Squad Roster Table */}
      <div className="iois-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Your Active Gaming Squad</h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {squad.length} Teammates
          </span>
        </div>

        <div className="overflow-x-auto max-w-full">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-medium whitespace-nowrap">
              <tr>
                <th className="py-3 px-5">Player &amp; Handle</th>
                <th className="py-3 px-5">Level &amp; Charms</th>
                <th className="py-3 px-5">Joined Date</th>
                <th className="py-3 px-5 text-right">Matches Together</th>
                <th className="py-3 px-5 text-right">Co-Op XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
              {squad.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-5 font-semibold text-slate-900">
                    <div>{member.name}</div>
                    <div className="text-[11px] font-mono text-slate-400 font-normal">
                      {member.shortUserId}
                      {member.username ? ` · @${member.username}` : ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-bold">
                        LVL {member.level}
                      </span>
                      <span className="font-mono bg-rose-50 text-rose-700 px-2 py-0.5 rounded text-[11px] font-semibold">
                        ♥ {member.charmPoints.toLocaleString()}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5 font-mono text-slate-500">{member.joinedDate}</td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-800">
                    {member.matchesTogether}
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono tabular-nums font-bold text-emerald-600">
                    +{member.coopXpContributed.toLocaleString()} XP
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
