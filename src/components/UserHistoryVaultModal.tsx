import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Coins,
  Database,
  Gift,
  History,
  Lock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { LiveApi } from '../lib/realtimeClient';
import { ServerUserRecord, UserVaultLedger } from '../types';

interface UserHistoryVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUid: string;
  targetName?: string;
  adminToken?: string | null;
}

type VaultTab =
  | 'activity'
  | 'names'
  | 'coins'
  | 'shop'
  | 'tasks'
  | 'gifts'
  | 'charms';

export const UserHistoryVaultModal: React.FC<UserHistoryVaultModalProps> = ({
  isOpen,
  onClose,
  targetUid,
  targetName,
  adminToken,
}) => {
  const [activeTab, setActiveTab] = useState<VaultTab>('activity');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vault, setVault] = useState<UserVaultLedger | null>(null);
  const [userRecord, setUserRecord] = useState<ServerUserRecord | null>(null);
  const [coinFilter, setCoinFilter] = useState<'all' | 'claims'>('all');

  const fetchVault = async () => {
    if (!targetUid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await LiveApi.getUserVault(targetUid, adminToken);
      setVault(res.vault);
      setUserRecord(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load cloud ledger.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && targetUid) {
      void fetchVault();
    }
  }, [isOpen, targetUid, adminToken]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: { id: VaultTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'activity', label: 'All Activity', icon: Activity },
    { id: 'names', label: 'Name History', icon: UserCheck },
    { id: 'coins', label: 'Coins & Claims', icon: Coins },
    { id: 'shop', label: 'Coins Buy & Shop', icon: ShoppingBag },
    { id: 'tasks', label: 'Tasks', icon: CheckCircle2 },
    { id: 'gifts', label: 'Gifts & Gift Wall', icon: Gift },
    { id: 'charms', label: 'Charms', icon: Sparkles },
  ];

  const formatTime = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-4xl w-full border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {vault?.name || targetName || 'Player'} — Cloud History Vault
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <Lock className="w-3 h-3" />
                  Immutable · Zero Delete
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                UID: {targetUid} · Fixed ID: {userRecord?.shortUserId || vault?.shortUserId || '—'} ·{' '}
                {userRecord?.username ? `@${userRecord.username}` : 'No username'} ·{' '}
                Status: {userRecord?.approvalStatus || 'pending'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchVault()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Vault"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        {userRecord && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 px-5 py-3 bg-slate-50/60 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-xs tabular-nums">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Coins Balance</div>
              <div className="text-sm font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {(userRecord.coinsBalance ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Level &amp; XP</div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                LVL {userRecord.level} ({(userRecord.xp ?? 0).toLocaleString()})
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Charm Points</div>
              <div className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {(userRecord.charmPoints ?? 0).toLocaleString()}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Activeness</div>
              <div className="text-sm font-bold text-sky-600 dark:text-sky-400 mt-0.5">
                {userRecord.activeness ?? 15} / 100
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 col-span-2 sm:col-span-1">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Gift Wall</div>
              <div className="text-sm font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                {vault?.giftWall?.sentCount || 0} Sent · {vault?.giftWall?.receivedCount || 0} Recv
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto scrollbar-none border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 pt-2 gap-1 text-xs shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 space-y-3 bg-slate-50/40 dark:bg-slate-950/40">
          {loading && !vault && (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading cloud-persisted ledgers...
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
              {error}
            </div>
          )}

          {vault && activeTab === 'activity' && (
            <div className="space-y-2">
              {vault.activityHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No recorded activity entries yet.</p>
              ) : (
                vault.activityHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.module}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.action}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 break-words">
                        {item.details}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {vault && activeTab === 'names' && (
            <div className="space-y-2">
              {vault.nameHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No name/username changes recorded yet.</p>
              ) : (
                vault.nameHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {item.previousName ? `${item.previousName} → ` : ''}
                        <span className="text-emerald-700 dark:text-emerald-400">{item.newName}</span>
                      </div>
                      {(item.previousUsername || item.newUsername) && (
                        <div className="font-mono text-[11px] text-slate-500">
                          Handle: {item.previousUsername ? `@${item.previousUsername} → ` : ''}
                          {item.newUsername ? `@${item.newUsername}` : '—'}
                        </div>
                      )}
                      <div className="text-[10px] text-slate-400">Updated by: {item.changedBy}</div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(item.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {vault && activeTab === 'coins' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCoinFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    coinFilter === 'all'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  All Coins History ({vault.coinsHistory.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCoinFilter('claims')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    coinFilter === 'claims'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Claims &amp; Combo Returns ({vault.coinsClaimHistory.length})
                </button>
              </div>
              {(coinFilter === 'all' ? vault.coinsHistory : vault.coinsClaimHistory).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 tabular-nums"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono font-bold ${
                          entry.amountCoins >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {entry.amountCoins >= 0 ? `+${entry.amountCoins}` : entry.amountCoins} Coins
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {entry.source}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {entry.details} · Balance after: {entry.balanceAfter.toLocaleString()}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">
                    {formatTime(entry.timestamp)}
                  </span>
                </div>
              ))}
              {(coinFilter === 'all' ? vault.coinsHistory : vault.coinsClaimHistory).length === 0 && (
                <p className="text-xs text-slate-500 py-8 text-center">No coin transactions logged yet.</p>
              )}
            </div>
          )}

          {vault && activeTab === 'shop' && (
            <div className="space-y-3">
              {userRecord && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-500">Owned Rings:</span>{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {(userRecord.ownedRingIds || []).join(', ') || 'None'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Owned Frames:</span>{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {(userRecord.ownedFrameIds || []).join(', ') || 'None'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500">Owned 3D Skins:</span>{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {(userRecord.ownedSkinIds || []).join(', ') || 'None'}
                    </span>
                  </div>
                </div>
              )}
              {vault.coinsBuyHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No shop / coins pack purchases yet.</p>
              ) : (
                vault.coinsBuyHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 tabular-nums"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {entry.source}{' '}
                        <span className="font-mono text-amber-600 dark:text-amber-400">
                          ({entry.amountCoins >= 0 ? `+${entry.amountCoins}` : entry.amountCoins} Coins)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {entry.details} · Balance: {entry.balanceAfter.toLocaleString()}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {vault && activeTab === 'tasks' && (
            <div className="space-y-2">
              {vault.taskHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No completed tasks recorded yet.</p>
              ) : (
                vault.taskHistory.map((task) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 tabular-nums"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{task.taskTitle}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        +{task.rewardCoins} Coins · +{task.rewardXp} XP · +{task.activenessGain} Activeness
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(task.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {vault && activeTab === 'gifts' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Live Gift Wall Summary
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-[10px] text-slate-500 block">Sent Gifts</span>
                    <span className="font-bold text-slate-900 dark:text-white">{vault.giftWall.sentCount}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-[10px] text-slate-500 block">Received Gifts</span>
                    <span className="font-bold text-slate-900 dark:text-white">{vault.giftWall.receivedCount}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-[10px] text-slate-500 block">Coins Gifted</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">
                      {vault.giftWall.totalCoinsGifted.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="text-[10px] text-slate-500 block">Charms from Gifts</span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      {vault.giftWall.totalCharmsFromGifts.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {vault.giftHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No gift history recorded yet.</p>
              ) : (
                vault.giftHistory.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 tabular-nums"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xl shrink-0">{g.giftIcon}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                          <span>
                            {g.direction === 'sent' ? `Sent ${g.giftName} → ${g.counterpartName}` : `Received ${g.giftName} ← ${g.counterpartName}`}
                          </span>
                          {g.comboCount && g.comboCount >= 2 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                              Combo x{g.comboCount} · +{g.refundedCoins} Coins Returned
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {g.costCoins} Coins · +{g.charmBoost} Charms{g.note ? ` · ${g.note}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(g.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {vault && activeTab === 'charms' && (
            <div className="space-y-2">
              {vault.charmHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No charm ledger entries recorded yet.</p>
              ) : (
                vault.charmHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 tabular-nums"
                  >
                    <div>
                      <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                        +{entry.amount} Charms{' '}
                        <span className="text-slate-900 dark:text-white font-semibold">· {entry.source}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Total Charms After: {entry.totalAfter.toLocaleString()}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-emerald-600" />
            <span>Permanent Cloud Vault — activity, names, coins, claims, tasks, gifts &amp; charms cannot be deleted.</span>
          </span>
        </div>
      </div>
    </div>
  );
};
