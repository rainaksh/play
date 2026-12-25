import React, { useEffect, useState } from 'react';
import { Bell, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { PushNotification, SupportedLanguage } from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { translations } from '../utils/i18n';
import { soundEngine } from '../utils/sound';

interface AlertPrefs {
  tournaments: boolean;
  guildAndChat: boolean;
  rewardsAndStreaks: boolean;
}

const DEFAULT_ALERT_PREFS: AlertPrefs = {
  tournaments: true,
  guildAndChat: true,
  rewardsAndStreaks: true,
};

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PushNotification[];
  onMarkAsRead: (id: string) => void;
  onClearAll: () => void;
  language: SupportedLanguage;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onClearAll,
  language,
}) => {
  const t = translations[language];
  const [browserPushPermission, setBrowserPushPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [prefs, setPrefs] = useState<AlertPrefs>(DEFAULT_ALERT_PREFS);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void LiveApi.getClientState()
      .then((res) => {
        if (active && res.clientPrefs?.alertPrefs) {
          setPrefs(res.clientPrefs.alertPrefs);
        }
      })
      .catch(() => {});
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const togglePref = (key: keyof AlertPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      void LiveApi.patchClientState({ alertPrefs: next }).catch(() => {});
      soundEngine.playClick();
      return next;
    });
  };

  const handleRequestBrowserPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const result = await Notification.requestPermission();
        setBrowserPushPermission(result);
        if (result === 'granted') {
          soundEngine.playChime();
          new Notification('RAINAKSH GAMING NETWORK Alerts Enabled', {
            body: 'You will now receive instant alerts for tournaments, voice rooms, match wins, gift combos, and level-up milestones.',
            icon: new URL('./assets/rgn-logo.jpg', window.location.href).href,
          });
        }
      } catch {
        // Fallback
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="coin-flip-popup-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl h-dvh max-w-md w-full border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-x-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t.pushNotificationTitle}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live RGN WebSocket &amp; Tournament Alerts</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
            aria-label="Close notifications"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Browser Permission Banner */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200 block">Web Push Status:</span>
              <span className="text-slate-500 dark:text-slate-400">
                {browserPushPermission === 'granted'
                  ? 'Active · Instant live alerts enabled'
                  : 'Disabled · Click below to authorize OS-level push notifications.'}
              </span>
            </div>
            {browserPushPermission !== 'granted' && (
              <button
                onClick={handleRequestBrowserPermission}
                className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors whitespace-nowrap shadow-xs"
              >
                Enable Push
              </button>
            )}
          </div>

          {/* Customizable Tournament & Social Alert Preferences */}
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Alert Preferences</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {[
                { key: 'tournaments' as const, label: 'Tournament & Custom Room Alerts' },
                { key: 'guildAndChat' as const, label: 'Guild, Family & Chat Alerts' },
                { key: 'rewardsAndStreaks' as const, label: 'Streak, Tasks & Gift Combos' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => togglePref(item.key)}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-left hover:border-emerald-400 transition-colors"
                >
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                  <span
                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                      prefs[item.key] ? 'bg-emerald-600 justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Live Inbox ({notifications.length})</span>
            {notifications.length > 0 && (
              <button
                onClick={onClearAll}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Read</span>
              </button>
            )}
          </div>

          {notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => onMarkAsRead(notif.id)}
              className={`p-3.5 rounded-xl border text-xs transition-all cursor-pointer ${
                notif.read
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  : 'bg-emerald-50/40 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800 text-slate-900 dark:text-slate-100 shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="font-bold flex items-center gap-1.5">
                  {!notif.read && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                  <span>{notif.title}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                  {notif.timestamp}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{notif.message}</p>
            </div>
          ))}

          {notifications.length === 0 && (
            <div className="py-12 px-4 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <Bell className="w-6 h-6" />
              </div>
              <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                You&apos;re all caught up
              </div>
              <p className="text-[11px] text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                Send a gift, spin the daily Family Gashapon, or join a Voice Room to see live alerts here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
