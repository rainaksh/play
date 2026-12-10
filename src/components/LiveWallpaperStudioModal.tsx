import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Film,
  Image as ImageIcon,
  Layers,
  Moon,
  Mountain,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  LiveWallpaperConfig,
  PlatformScreenId,
  WallpaperParticleStyle,
  WallpaperTerrainStyle,
} from '../types';
import { PLATFORM_SCREENS } from '../utils/wallpaperStore';
import { LiveWallpaperLayer } from './LiveWallpaperLayer';

interface LiveWallpaperStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallpapers: LiveWallpaperConfig[];
  activeId: string;
  currentScreen: PlatformScreenId;
  pageWallpapers: Record<string, string>;
  darkMode: boolean;
  onSelectWallpaperForScreen: (screenId: PlatformScreenId, wallpaperId: string) => void;
  onApplyToAllScreens: (wallpaperId: string) => void;
  onResetScreenDefaults: () => void;
  onSaveWallpaper: (
    wallpaper: LiveWallpaperConfig,
    mode: 'update' | 'add',
    targetScreen?: PlatformScreenId
  ) => void;
  onDeleteWallpaper: (id: string) => void;
  onResetBuiltin: (id: string) => void;
}

const PARTICLE_STYLE_OPTIONS: Array<{
  id: WallpaperParticleStyle;
  label: string;
}> = [
  { id: 'stars', label: 'Twinkling Stars' },
  { id: 'aurora_motes', label: 'Aurora & Motes' },
  { id: 'fireflies', label: 'Golden Fireflies' },
  { id: 'snow', label: 'Arctic Snow' },
  { id: 'none', label: 'Calm Sky Only' },
];

const TERRAIN_STYLE_OPTIONS: Array<{
  id: WallpaperTerrainStyle;
  label: string;
}> = [
  { id: 'mountains', label: 'Mountain Peaks' },
  { id: 'forest', label: 'Pine Forest Valley' },
  { id: 'dunes', label: 'Golden Sand Dunes' },
  { id: 'ocean', label: 'Ocean Horizon Waves' },
  { id: 'meadow', label: 'Rolling Meadow' },
  { id: 'none', label: 'Sky Only (No Terrain)' },
];

function createBlankDraft(): LiveWallpaperConfig {
  return {
    id: `wp_custom_${Date.now()}`,
    name: 'Custom Natural Backdrop',
    isBuiltin: false,
    enabled: true,
    skyTop: '#062028',
    skyMiddle: '#0D4A4E',
    skyBottom: '#2B8A78',
    moonEnabled: true,
    moonColor: '#ECFDF5',
    cloudsEnabled: true,
    cloudTint: '#D1FAE5',
    particleStyle: 'fireflies',
    particleDensity: 75,
    animationSpeed: 1,
    terrainStyle: 'mountains',
    imageUrl: '',
    videoUrl: '',
    imageOpacity: 0.45,
    updatedAt: new Date().toISOString(),
  };
}

export const LiveWallpaperStudioModal: React.FC<LiveWallpaperStudioModalProps> = ({
  isOpen,
  onClose,
  wallpapers,
  activeId,
  currentScreen,
  pageWallpapers,
  darkMode,
  onSelectWallpaperForScreen,
  onApplyToAllScreens,
  onResetScreenDefaults,
  onSaveWallpaper,
  onDeleteWallpaper,
  onResetBuiltin,
}) => {
  const [targetScreen, setTargetScreen] = useState<PlatformScreenId>(currentScreen);
  const [editorMode, setEditorMode] = useState<'edit' | 'add'>('edit');
  const [draft, setDraft] = useState<LiveWallpaperConfig>(() => {
    const mappedId = pageWallpapers[currentScreen] || activeId;
    const active = wallpapers.find((w) => w.id === mappedId) || wallpapers[0];
    return active ? { ...active } : createBlankDraft();
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTargetScreen(currentScreen);
    const mappedId = pageWallpapers[currentScreen] || activeId;
    const active = wallpapers.find((w) => w.id === mappedId) || wallpapers[0];
    if (active) {
      setDraft({ ...active });
      setEditorMode('edit');
    }
    setStatusMessage(null);
  }, [isOpen, currentScreen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const targetScreenMeta =
    PLATFORM_SCREENS.find((s) => s.id === targetScreen) || PLATFORM_SCREENS[0];
  const assignedWallpaperIdForTarget =
    pageWallpapers[targetScreen] || targetScreenMeta.defaultWallpaperId || activeId;

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleChangeTargetScreen = (scrId: PlatformScreenId) => {
    setTargetScreen(scrId);
    const mappedId = pageWallpapers[scrId] || activeId;
    const wp = wallpapers.find((w) => w.id === mappedId) || wallpapers[0];
    if (wp) {
      setDraft({ ...wp });
      setEditorMode('edit');
    }
  };

  const handleLoadIntoEditor = (wp: LiveWallpaperConfig) => {
    setEditorMode('edit');
    setDraft({ ...wp });
    onSelectWallpaperForScreen(targetScreen, wp.id);
    showStatus(`Applied "${wp.name}" to ${targetScreenMeta.label}`);
  };

  const handleStartAddNew = () => {
    setEditorMode('add');
    setDraft(createBlankDraft());
    setStatusMessage(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = draft.name.trim() || 'Custom Natural Backdrop';
    const cleanedVideoUrl =
      draft.videoUrl && /^https:\/\/\S+/i.test(draft.videoUrl.trim())
        ? draft.videoUrl.trim()
        : '';

    if (editorMode === 'add') {
      const next: LiveWallpaperConfig = {
        ...draft,
        id: `wp_custom_${Date.now()}`,
        name: cleanedName,
        videoUrl: cleanedVideoUrl || undefined,
        isBuiltin: false,
        updatedAt: new Date().toISOString(),
      };
      onSaveWallpaper(next, 'add', targetScreen);
      setEditorMode('edit');
      setDraft(next);
      showStatus(`Added "${next.name}" for ${targetScreenMeta.label} (synced cross-device)`);
    } else {
      const next: LiveWallpaperConfig = {
        ...draft,
        name: cleanedName,
        videoUrl: cleanedVideoUrl || undefined,
        updatedAt: new Date().toISOString(),
      };
      onSaveWallpaper(next, 'update', targetScreen);
      showStatus(`Updated "${next.name}" for ${targetScreenMeta.label}`);
    }
  };

  const handleSaveAsCopy = () => {
    const cleanedName = `${(draft.name.trim() || 'Wallpaper').replace(/\s+\(Copy\)$/i, '')} (Copy)`;
    const copy: LiveWallpaperConfig = {
      ...draft,
      id: `wp_custom_${Date.now()}`,
      name: cleanedName,
      isBuiltin: false,
      updatedAt: new Date().toISOString(),
    };
    onSaveWallpaper(copy, 'add', targetScreen);
    setEditorMode('edit');
    setDraft(copy);
    showStatus(`Saved copy "${copy.name}" on ${targetScreenMeta.label}`);
  };

  const handleImageUpload = (evt: React.ChangeEvent<HTMLInputElement>) => {
    const file = evt.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      showStatus('Please choose an image under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, enabled: true, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    evt.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallpaper-studio-title"
    >
      <div className="coin-flip-popup-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="wallpaper-studio-title"
                className="text-base font-extrabold text-slate-900 dark:text-white truncate"
              >
                Live Wallpaper &amp; Screen Theme Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Set a unique natural landscape, custom photo, or live video per screen — synced across all devices
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Wallpaper Studio"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Screen Bar */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none max-w-full py-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 shrink-0">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Screen:</span>
            </span>
            {PLATFORM_SCREENS.map((scr) => {
              const active = scr.id === targetScreen;
              return (
                <button
                  key={scr.id}
                  type="button"
                  onClick={() => handleChangeTargetScreen(scr.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                  }`}
                >
                  {scr.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onResetScreenDefaults();
              showStatus('Restored distinct natural landscape defaults for every screen.');
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Screen Defaults</span>
          </button>
        </div>

        {/* Scrollable Two-Column Workspace */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Saved & Natural Preset Library */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Natural &amp; Live Library ({wallpapers.length})
              </h3>
              <button
                type="button"
                onClick={handleStartAddNew}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[54vh] overflow-y-auto pr-1">
              {wallpapers.map((wp) => {
                const isAssignedToTarget = wp.id === assignedWallpaperIdForTarget;
                const isBeingEdited = editorMode === 'edit' && draft.id === wp.id;
                return (
                  <div
                    key={wp.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-3 transition-all ${
                      isBeingEdited
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : isAssignedToTarget
                        ? 'border-sky-400 bg-sky-50/60 dark:bg-sky-950/25'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadIntoEditor(wp)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <div
                        className="w-12 h-10 rounded-lg border border-white/20 shrink-0 relative overflow-hidden"
                        style={{
                          background: wp.enabled
                            ? `linear-gradient(180deg, ${wp.skyTop}, ${wp.skyMiddle}, ${wp.skyBottom})`
                            : '#1e293b',
                        }}
                      >
                        {wp.imageUrl && (
                          <img
                            src={wp.imageUrl}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover opacity-55"
                          />
                        )}
                        {wp.enabled && wp.moonEnabled && (
                          <span
                            className="absolute top-1.5 left-1.5 w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: wp.moonColor }}
                          />
                        )}
                        {wp.enabled && wp.cloudsEnabled && (
                          <span
                            className="absolute bottom-0 inset-x-0 h-2.5 rounded-t-full opacity-90"
                            style={{ backgroundColor: wp.cloudTint }}
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{wp.name}</span>
                          {isAssignedToTarget && (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {wp.enabled
                            ? `${(wp.terrainStyle || 'mountains')} · ${wp.particleStyle.replace('_', ' ')}`
                            : 'Background Disabled'}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {wp.isBuiltin ? (
                        <button
                          type="button"
                          onClick={() => onResetBuiltin(wp.id)}
                          title="Reset Preset to Default"
                          aria-label={`Reset ${wp.name}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDeleteWallpaper(wp.id)}
                          title="Delete Custom Wallpaper"
                          aria-label={`Delete ${wp.name}`}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Live Preview & Add/Update Editor */}
          <form onSubmit={handleSave} className="lg:col-span-7 space-y-3.5">
            {/* Interactive Live Preview Window */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                <span>
                  {editorMode === 'add'
                    ? `New Backdrop for ${targetScreenMeta.label}`
                    : `${targetScreenMeta.label} · ${draft.name}`}
                </span>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Live Theme Active</span>
                </label>
              </div>

              <div className="relative h-40 sm:h-44 w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900">
                {draft.enabled ? (
                  <LiveWallpaperLayer wallpaper={draft} darkMode={darkMode} contained />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-slate-400">
                    Wallpaper backdrop is turned off for this theme
                  </div>
                )}

                <div className="relative z-10 h-full p-4 flex flex-col justify-between pointer-events-none">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white tracking-tight drop-shadow">
                      {targetScreenMeta.label} Live Preview
                    </span>
                    <span className="text-[11px] font-mono text-sky-100 bg-slate-950/50 px-2 py-0.5 rounded-md">
                      {draft.enabled ? `${draft.animationSpeed.toFixed(1)}x speed` : 'Off'}
                    </span>
                  </div>
                  <div className="max-w-xs rounded-xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md p-2.5 border border-white/40 dark:border-slate-700 shadow-sm">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Cross-Device Synced Theme
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      Same look stays locked on refresh or any new device.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                {statusMessage}
              </div>
            )}

            {/* Wallpaper Name, Particles & Terrain */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Theme Name
                </label>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Himalayan Emerald Peaks"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Mountain className="w-3 h-3 text-emerald-600" />
                  <span>Natural Landscape</span>
                </label>
                <select
                  value={draft.terrainStyle || 'mountains'}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      terrainStyle: e.target.value as WallpaperTerrainStyle,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  {TERRAIN_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Atmosphere Particles
                </label>
                <select
                  value={draft.particleStyle}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      particleStyle: e.target.value as WallpaperParticleStyle,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  {PARTICLE_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sky Gradient Colors */}
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { key: 'skyTop', label: 'Sky Top' },
                  { key: 'skyMiddle', label: 'Sky Mid' },
                  { key: 'skyBottom', label: 'Horizon' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="text-[11px] font-mono text-slate-900 dark:text-white uppercase truncate">
                      {draft[item.key]}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={draft[item.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, [item.key]: e.target.value }))
                    }
                    className="w-7 h-7 rounded-md border-0 bg-transparent cursor-pointer shrink-0"
                  />
                </label>
              ))}
            </div>

            {/* Moon, Clouds, Density & Speed */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 flex items-center justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.moonEnabled}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, moonEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <Moon className="w-3.5 h-3.5 text-sky-500" />
                  <span>Moon</span>
                </span>
                <input
                  type="color"
                  value={draft.moonColor}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, moonColor: e.target.value }))
                  }
                  aria-label="Moon Color"
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 flex items-center justify-between gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={draft.cloudsEnabled}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, cloudsEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <Cloud className="w-3.5 h-3.5 text-sky-500" />
                  <span>Clouds</span>
                </span>
                <input
                  type="color"
                  value={draft.cloudTint}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, cloudTint: e.target.value }))
                  }
                  aria-label="Cloud Tint"
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
                <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                  <span>Density</span>
                  <span className="font-mono">{draft.particleDensity}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={draft.particleDensity}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, particleDensity: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600"
                />
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
                <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-slate-400">
                  <span>Speed</span>
                  <span className="font-mono">{draft.animationSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2}
                  step={0.1}
                  value={draft.animationSpeed}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, animationSpeed: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-600"
                />
              </div>
            </div>

            {/* Custom Background Image & Live Video URL */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
                  <span>Custom Photo Upload or HTTPS Image URL</span>
                </span>
                <label className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Upload className="w-3 h-3" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={draft.imageUrl || ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, imageUrl: e.target.value }))
                  }
                  placeholder="https://... custom landscape photo URL or upload above"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {draft.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, imageUrl: '' }))}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Film className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <input
                  type="url"
                  value={draft.videoUrl || ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, enabled: true, videoUrl: e.target.value }))
                  }
                  placeholder="Optional Live Looping Video URL (https://.../nature.mp4)"
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {draft.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, videoUrl: '' }))}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
              </div>

              {(draft.imageUrl || draft.videoUrl) && (
                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <span className="whitespace-nowrap">Media Opacity</span>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.05}
                    value={draft.imageOpacity ?? 0.45}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, imageOpacity: Number(e.target.value) }))
                    }
                    className="flex-1 accent-emerald-600"
                  />
                  <span className="font-mono tabular-nums w-10 text-right">
                    {Math.round((draft.imageOpacity ?? 0.45) * 100)}%
                  </span>
                </div>
              )}
            </div>

            {/* Save / Apply Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onApplyToAllScreens(draft.id);
                  showStatus(`Applied "${draft.name}" to all screens.`);
                }}
                className="px-3 py-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-xs font-bold text-sky-800 dark:text-sky-300 whitespace-nowrap"
              >
                Apply to All Screens
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {editorMode === 'edit' && (
                  <button
                    type="button"
                    onClick={handleSaveAsCopy}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Save Copy</span>
                  </button>
                )}

                <button
                  type="submit"
                  className="btn-3d btn-3d-emerald px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {editorMode === 'add'
                      ? `Add & Apply to ${targetScreenMeta.label}`
                      : `Save & Apply to ${targetScreenMeta.label}`}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
