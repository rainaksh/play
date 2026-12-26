import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return Boolean(mq || iosStandalone);
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

export const InstallAppPanelSection: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [installed, setInstalled] = useState<boolean>(() => isStandaloneMode());
  const [installing, setInstalling] = useState(false);

  const iosSafari = !installed && isIosSafari();

  useEffect(() => {
    if (installed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [installed]);

  const handleInstallPrompt = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-white/10">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
          {installed ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Smartphone className="w-3.5 h-3.5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold text-white leading-tight truncate">
            {installed ? 'RGN App Installed' : 'Install RGN App'}
          </div>
          <div className="text-[10.5px] text-slate-400 leading-snug">
            {installed
              ? 'Running in installed app mode.'
              : deferredPrompt
                ? 'One-tap full-screen install'
                : iosSafari
                  ? 'Safari Share → Add to Home Screen'
                  : 'Browser menu (⋮) → Install app'}
          </div>
        </div>
      </div>

      {!installed && deferredPrompt && (
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleInstallPrompt()}
          className="mt-2 w-full py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{installing ? 'Opening Installer...' : 'Install App Free'}</span>
        </button>
      )}

      {!installed && !deferredPrompt && iosSafari && (
        <div className="mt-2 rounded-lg bg-slate-900/90 border border-white/10 px-2.5 py-2 text-[10.5px] text-slate-300 flex items-start gap-1.5 leading-relaxed">
          <Share className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> →{' '}
            <strong>Add</strong>.
          </span>
        </div>
      )}
    </div>
  );
};
