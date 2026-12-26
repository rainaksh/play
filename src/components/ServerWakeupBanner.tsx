import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, Server, X, Zap } from 'lucide-react';
import { LiveApi, isCrossOriginApi, isGitHubPagesHost } from '../lib/realtimeClient';
import { InstallAppPanelSection } from './InstallAppBanner';

const WAKEUP_EVENT = 'rgn-server-wakeup-trigger';
const AWAKE_EVENT = 'rgn-server-awake';
const TOGGLE_PANEL_EVENT = 'rgn-server-status-toggle';
const PANEL_STATE_EVENT = 'rgn-server-status-state';

export function emitServerWakeupNeeded() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WAKEUP_EVENT));
  }
}

export function emitServerAwake() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AWAKE_EVENT));
  }
}

function toggleHiddenServerPanel() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TOGGLE_PANEL_EVENT));
  }
}

function broadcastPanelState(open: boolean) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ open: boolean }>(PANEL_STATE_EVENT, { detail: { open } })
    );
  }
}

const RETRY_INTERVAL_SEC = 4;

interface HiddenServerStatusButtonProps {
  isDarkChrome?: boolean;
}

export const HiddenServerStatusButton: React.FC<HiddenServerStatusButtonProps> = ({
  isDarkChrome = true,
}) => {
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    const onState = (evt: Event) => {
      const open = Boolean((evt as CustomEvent<{ open: boolean }>).detail?.open);
      setPanelOpen(open);
    };
    window.addEventListener(PANEL_STATE_EVENT, onState);
    return () => window.removeEventListener(PANEL_STATE_EVENT, onState);
  }, []);

  return (
    <button
      type="button"
      data-server-status-toggle="true"
      onClick={toggleHiddenServerPanel}
      aria-label="Toggle hidden server status panel"
      aria-expanded={panelOpen}
      title="Server Status"
      className={`w-7 h-7 min-[380px]:w-8 min-[380px]:h-8 rounded-full flex items-center justify-center shrink-0 bg-transparent transition-opacity duration-200 focus-visible:outline-none ${
        panelOpen
          ? isDarkChrome
            ? 'opacity-100 bg-amber-400/15 text-amber-300'
            : 'opacity-100 bg-amber-500/15 text-amber-700'
          : 'opacity-0'
      }`}
    >
      <Server className="w-3.5 h-3.5" />
    </button>
  );
};

export const ServerWakeupBanner: React.FC = () => {
  // Strictly hidden by default until the invisible header button is tapped ON.
  const [panelOpen, setPanelOpen] = useState(false);
  const [waking, setWaking] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [countdownSec, setCountdownSec] = useState(RETRY_INTERVAL_SEC);
  const [attemptCount, setAttemptCount] = useState(0);
  const [statusNote, setStatusNote] = useState('Tap Retry to check live server status.');
  const [online, setOnline] = useState(false);

  const checkingRef = useRef(false);
  const mountedRef = useRef(true);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    broadcastPanelState(false);
  }, []);

  const pingServer = useCallback(async (manual = false) => {
    if (checkingRef.current) return;
    const isRemote = isCrossOriginApi() || isGitHubPagesHost();
    if (!manual && !isRemote) return;

    checkingRef.current = true;
    setWaking(true);
    if (manual) {
      setCountdownSec(RETRY_INTERVAL_SEC);
      setStatusNote('Server se dobara connect kar rahe hain...');
    }
    try {
      await LiveApi.getApiHealth();
      if (!mountedRef.current) return;
      setOnline(true);
      setIsSleeping(false);
      setElapsedSec(0);
      setAttemptCount(0);
      setStatusNote('Live server online hai! Ab aap instant login kar sakte hain.');
      emitServerAwake();
    } catch {
      if (!mountedRef.current) return;
      setOnline(false);
      setIsSleeping(true);
      setAttemptCount((prev) => prev + 1);
      setCountdownSec(RETRY_INTERVAL_SEC);
      setStatusNote('Free server sleep mode se jaag raha hai (~20–40 sec)...');
    } finally {
      checkingRef.current = false;
      if (mountedRef.current) setWaking(false);
    }
  }, []);

  // Silent background pre-warm + hidden button listener (never auto-shows the card!)
  useEffect(() => {
    mountedRef.current = true;
    const isRemote = isCrossOriginApi() || isGitHubPagesHost();

    let prewarmTimer: number | undefined;
    if (isRemote) {
      prewarmTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        LiveApi.getApiHealth()
          .then(() => {
            if (!mountedRef.current) return;
            setOnline(true);
            setIsSleeping(false);
            setStatusNote('Live server online hai! Ab aap instant login kar sakte hain.');
            emitServerAwake();
          })
          .catch(() => {
            if (!mountedRef.current) return;
            setOnline(false);
            setIsSleeping(true);
            setElapsedSec(0);
            setCountdownSec(RETRY_INTERVAL_SEC);
            setAttemptCount(1);
            setStatusNote('Free server wake up ho raha hai — auto connect chalu hai...');
          });
      }, 800);
    }

    const onTrigger = () => {
      // Silently wake up backend without revealing any card to public users
      setOnline(false);
      setIsSleeping(true);
      setCountdownSec(RETRY_INTERVAL_SEC);
      void pingServer(false);
    };

    const onAwake = () => {
      setOnline(true);
      setIsSleeping(false);
      setElapsedSec(0);
      setAttemptCount(0);
      setStatusNote('Live server online hai!');
    };

    const onToggle = () => {
      setPanelOpen((prev) => {
        const next = !prev;
        broadcastPanelState(next);
        if (next) {
          void pingServer(true);
        }
        return next;
      });
    };

    window.addEventListener(WAKEUP_EVENT, onTrigger);
    window.addEventListener(AWAKE_EVENT, onAwake);
    window.addEventListener(TOGGLE_PANEL_EVENT, onToggle);

    return () => {
      mountedRef.current = false;
      if (prewarmTimer !== undefined) window.clearTimeout(prewarmTimer);
      window.removeEventListener(WAKEUP_EVENT, onTrigger);
      window.removeEventListener(AWAKE_EVENT, onAwake);
      window.removeEventListener(TOGGLE_PANEL_EVENT, onToggle);
    };
  }, [pingServer]);

  // Keep auto-retry ticking silently while Render is sleeping (and visible live when toggled ON)
  useEffect(() => {
    if (!isSleeping || online) return;
    if (!panelOpen && !isCrossOriginApi() && !isGitHubPagesHost()) return;

    const interval = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setCountdownSec((prev) => {
        if (prev <= 1) {
          void pingServer(panelOpen);
          return RETRY_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isSleeping, online, panelOpen, pingServer]);

  useEffect(() => {
    if (!panelOpen) return;
    const onOutside = (evt: MouseEvent) => {
      const target = evt.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-server-status-toggle="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        closePanel();
      }
    };
    const onEsc = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') closePanel();
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [panelOpen, closePanel]);

  if (!panelOpen || typeof document === 'undefined') return null;

  const progressPct = Math.min(96, Math.round((elapsedSec / 45) * 100));

  return createPortal(
    <div
      ref={panelRef}
      role="status"
      aria-live="polite"
      className="fixed top-[66px] right-3 sm:right-6 z-[80] w-[min(92vw,22rem)] animate-in fade-in slide-in-from-top-2 duration-150"
    >
      <div
        className={`rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl transition-colors ${
          online && !isSleeping
            ? 'bg-emerald-950/95 border-emerald-400/70 text-emerald-100'
            : 'bg-slate-950/95 border-amber-400/55 text-slate-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              online && !isSleeping
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {online && !isSleeping ? (
              <Zap className="w-4 h-4" />
            ) : (
              <Server className={`w-4 h-4 ${waking ? 'animate-pulse' : ''}`} />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold tracking-wide text-white truncate">
                {online && !isSleeping ? 'Server Online & Ready' : 'Waking Up Live Server'}
              </span>
              <button
                type="button"
                onClick={closePanel}
                aria-label="Hide server wake-up status"
                className="p-0.5 rounded-md text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] leading-snug text-slate-300">{statusNote}</p>

            {(!online || isSleeping) && (
              <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden mt-2">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all duration-700"
                  style={{ width: `${Math.max(10, progressPct)}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1.5 text-[10.5px] font-mono text-slate-400">
              <span>
                {isSleeping && !online ? (
                  <>
                    Retry in <strong className="text-amber-300">{countdownSec}s</strong> ·{' '}
                    {elapsedSec}s{attemptCount > 0 ? ` (#${attemptCount})` : ''}
                  </>
                ) : online ? (
                  <strong className="text-emerald-300">Connected</strong>
                ) : (
                  'Hidden status ready'
                )}
              </span>
              <button
                type="button"
                disabled={waking}
                onClick={() => void pingServer(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-sans font-bold text-[10.5px] disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${waking ? 'animate-spin' : ''}`} />
                <span>Retry Now</span>
              </button>
            </div>
          </div>
        </div>

        <InstallAppPanelSection />
      </div>
    </div>,
    document.body
  );
};
