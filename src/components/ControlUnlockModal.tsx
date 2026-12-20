import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { LiveApi } from '../lib/realtimeClient';
import type { ServerUserRecord } from '../types';
import { soundEngine } from '../utils/sound';

interface ControlUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerToken: string | null;
  userShortId: string;
  onUnlocked: (payload: {
    adminToken: string;
    isMasterOwner: boolean;
    user: ServerUserRecord;
  }) => void;
}

export const ControlUnlockModal: React.FC<ControlUnlockModalProps> = ({
  isOpen,
  onClose,
  playerToken,
  userShortId,
  onUnlocked,
}) => {
  const [controlKey, setControlKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setControlKey('');
      setShowKey(false);
      setError(null);
      setBusy(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerToken) {
      setError('Please sign in first.');
      return;
    }
    const candidate = controlKey;
    if (!candidate.trim()) {
      setError('Enter your assigned Control Password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await LiveApi.verifyControlKey(playerToken, candidate);
      setControlKey('');
      soundEngine.playChime();
      onUnlocked({
        adminToken: res.adminToken,
        isMasterOwner: res.isMasterOwner,
        user: res.user,
      });
    } catch (err) {
      setControlKey('');
      soundEngine.playKbcWrong();
      setError(err instanceof Error ? err.message : 'Invalid Control Password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Control Panel"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
    >
      <div className="rgn-frame-card coin-flip-popup-card w-full max-w-sm rounded-3xl overflow-hidden text-slate-900 dark:text-white">
        <div className="px-5 py-4 bg-slate-50 dark:bg-gradient-to-r dark:from-[#11192e] dark:via-[#1a223b] dark:to-[#11192e] border-b border-slate-200 dark:border-amber-400/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-400/15 border border-amber-400/60 dark:border-amber-400/45 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate">
                Control Panel Lock
              </h2>
              <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300/90 truncate">
                ID: {userShortId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setControlKey('');
              onClose();
            }}
            aria-label="Close Control Unlock"
            className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Enter your personal Control Password to unlock the Control Panel. Verification happens strictly on the server.
          </p>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-500/45 text-rose-800 dark:text-rose-200 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Control Password</span>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                name="controlKey"
                required
                autoFocus
                autoComplete="off"
                value={controlKey}
                onChange={(e) => setControlKey(e.target.value)}
                placeholder="Enter Control Password"
                className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-slate-50 dark:bg-[#0c1426] border border-amber-500/45 dark:border-amber-400/35 focus:border-amber-500 dark:focus:border-amber-400 focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm font-mono tracking-wider"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide control password' : 'Show control password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-amber-700 dark:text-slate-400 dark:hover:text-amber-300"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setControlKey('');
                onClose();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rgn-action-gradient min-h-[42px] px-5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{busy ? 'Verifying...' : 'Unlock Control'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
