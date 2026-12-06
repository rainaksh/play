import { LiveWallpaperConfig, PlatformScreenId } from '../types';

export const PLATFORM_SCREENS: Array<{
  id: PlatformScreenId;
  label: string;
  defaultWallpaperId: string;
}> = [
  { id: 'home', label: 'Home Portal', defaultWallpaperId: 'wp_emerald_peaks' },
  { id: 'arena', label: 'Game Arena', defaultWallpaperId: 'wp_midnight_moon' },
  { id: 'voice3d', label: '3D Voice Stage', defaultWallpaperId: 'wp_emerald_aurora' },
  { id: 'social', label: 'Social & Chat', defaultWallpaperId: 'wp_ocean_twilight' },
  { id: 'shop', label: 'Shop & Music', defaultWallpaperId: 'wp_golden_dunes' },
  { id: 'squad', label: 'Squad & Sponsor', defaultWallpaperId: 'wp_pine_mist' },
  { id: 'daily', label: 'Daily Spin', defaultWallpaperId: 'wp_meadow_aurora' },
  { id: 'maps', label: 'Maps Explorer', defaultWallpaperId: 'wp_winter_frost' },
  { id: 'workspace', label: 'Workspace Hub', defaultWallpaperId: 'wp_cosmic_crown' },
  { id: 'admin', label: 'Staff Console', defaultWallpaperId: 'wp_midnight_moon' },
];

export const DEFAULT_PAGE_WALLPAPERS: Record<PlatformScreenId, string> = {
  home: 'wp_emerald_peaks',
  arena: 'wp_midnight_moon',
  voice3d: 'wp_emerald_aurora',
  social: 'wp_ocean_twilight',
  shop: 'wp_golden_dunes',
  squad: 'wp_pine_mist',
  daily: 'wp_meadow_aurora',
  maps: 'wp_winter_frost',
  workspace: 'wp_cosmic_crown',
  admin: 'wp_midnight_moon',
};

export const BUILTIN_WALLPAPERS: LiveWallpaperConfig[] = [
  {
    id: 'wp_emerald_peaks',
    name: 'Himalayan Emerald Peaks',
    isBuiltin: true,
    enabled: true,
    skyTop: '#062028',
    skyMiddle: '#0D4A4E',
    skyBottom: '#2B8A78',
    moonEnabled: true,
    moonColor: '#ECFDF5',
    cloudsEnabled: true,
    cloudTint: '#D1FAE5',
    particleStyle: 'fireflies',
    particleDensity: 70,
    animationSpeed: 1,
    terrainStyle: 'mountains',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_pine_mist',
    name: 'Misty Pine Valley',
    isBuiltin: true,
    enabled: true,
    skyTop: '#081C15',
    skyMiddle: '#1B4332',
    skyBottom: '#40916C',
    moonEnabled: true,
    moonColor: '#E8F5E9',
    cloudsEnabled: true,
    cloudTint: '#D8F3DC',
    particleStyle: 'aurora_motes',
    particleDensity: 72,
    animationSpeed: 0.9,
    terrainStyle: 'forest',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_golden_dunes',
    name: 'Sunset Golden Dunes',
    isBuiltin: true,
    enabled: true,
    skyTop: '#241332',
    skyMiddle: '#7C2D52',
    skyBottom: '#D97736',
    moonEnabled: true,
    moonColor: '#FEF3C7',
    cloudsEnabled: true,
    cloudTint: '#FDE68A',
    particleStyle: 'fireflies',
    particleDensity: 65,
    animationSpeed: 0.95,
    terrainStyle: 'dunes',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_ocean_twilight',
    name: 'Pacific Ocean Twilight',
    isBuiltin: true,
    enabled: true,
    skyTop: '#061A3A',
    skyMiddle: '#0E4C75',
    skyBottom: '#2589BD',
    moonEnabled: true,
    moonColor: '#E0F2FE',
    cloudsEnabled: true,
    cloudTint: '#BAE6FD',
    particleStyle: 'stars',
    particleDensity: 75,
    animationSpeed: 1.05,
    terrainStyle: 'ocean',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_meadow_aurora',
    name: 'Moonlit Meadow Glow',
    isBuiltin: true,
    enabled: true,
    skyTop: '#0B1D26',
    skyMiddle: '#164E54',
    skyBottom: '#32907C',
    moonEnabled: true,
    moonColor: '#FEF9C3',
    cloudsEnabled: true,
    cloudTint: '#CCFBF1',
    particleStyle: 'fireflies',
    particleDensity: 85,
    animationSpeed: 1.1,
    terrainStyle: 'meadow',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_midnight_moon',
    name: 'Midnight Moon & Alpine Ridge',
    isBuiltin: true,
    enabled: true,
    skyTop: '#061534',
    skyMiddle: '#0E3366',
    skyBottom: '#235DA0',
    moonEnabled: true,
    moonColor: '#F4F8FF',
    cloudsEnabled: true,
    cloudTint: '#EFF6FF',
    particleStyle: 'stars',
    particleDensity: 80,
    animationSpeed: 1,
    terrainStyle: 'mountains',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_emerald_aurora',
    name: 'Northern Aurora Pines',
    isBuiltin: true,
    enabled: true,
    skyTop: '#031217',
    skyMiddle: '#063B32',
    skyBottom: '#0F6A57',
    moonEnabled: true,
    moonColor: '#D1FAE5',
    cloudsEnabled: true,
    cloudTint: '#ECFDF5',
    particleStyle: 'aurora_motes',
    particleDensity: 80,
    animationSpeed: 1.1,
    terrainStyle: 'forest',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_cosmic_crown',
    name: 'Starlit Canyon Horizon',
    isBuiltin: true,
    enabled: true,
    skyTop: '#080B1A',
    skyMiddle: '#1B1948',
    skyBottom: '#312E81',
    moonEnabled: true,
    moonColor: '#FEF3C7',
    cloudsEnabled: true,
    cloudTint: '#E0E7FF',
    particleStyle: 'stars',
    particleDensity: 75,
    animationSpeed: 0.9,
    terrainStyle: 'dunes',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_winter_frost',
    name: 'Arctic Alpine Snowfall',
    isBuiltin: true,
    enabled: true,
    skyTop: '#0A192F',
    skyMiddle: '#173A5E',
    skyBottom: '#2F6690',
    moonEnabled: true,
    moonColor: '#FFFFFF',
    cloudsEnabled: true,
    cloudTint: '#F8FAFC',
    particleStyle: 'snow',
    particleDensity: 85,
    animationSpeed: 1,
    terrainStyle: 'mountains',
    imageOpacity: 0.45,
  },
  {
    id: 'wp_minimal_off',
    name: 'Minimal Studio (Off)',
    isBuiltin: true,
    enabled: false,
    skyTop: '#0F172A',
    skyMiddle: '#1E293B',
    skyBottom: '#334155',
    moonEnabled: false,
    moonColor: '#F8FAFC',
    cloudsEnabled: false,
    cloudTint: '#F8FAFC',
    particleStyle: 'none',
    particleDensity: 0,
    animationSpeed: 1,
    terrainStyle: 'none',
    imageOpacity: 0.4,
  },
];

export function mergeWallpapersWithBuiltins(
  savedList?: LiveWallpaperConfig[] | null,
  savedActiveId?: string | null
): {
  wallpapers: LiveWallpaperConfig[];
  activeId: string;
} {
  let list: LiveWallpaperConfig[] = BUILTIN_WALLPAPERS.map((w) => ({ ...w }));
  if (Array.isArray(savedList) && savedList.length > 0) {
    const parsedById = new Map(savedList.map((item) => [item.id, item]));
    const mergedBuiltins = BUILTIN_WALLPAPERS.map((def) => {
      const saved = parsedById.get(def.id);
      return saved ? { ...def, ...saved, isBuiltin: true } : { ...def };
    });
    const customOnes = savedList.filter(
      (item) => !BUILTIN_WALLPAPERS.some((b) => b.id === item.id)
    );
    list = [...mergedBuiltins, ...customOnes];
  }

  const activeId =
    savedActiveId && list.some((w) => w.id === savedActiveId)
      ? savedActiveId
      : BUILTIN_WALLPAPERS[0].id;

  return { wallpapers: list, activeId };
}

export function normalizePageWallpapers(
  saved?: Record<string, string> | null
): Record<PlatformScreenId, string> {
  const result: Record<PlatformScreenId, string> = { ...DEFAULT_PAGE_WALLPAPERS };
  if (saved && typeof saved === 'object') {
    for (const scr of PLATFORM_SCREENS) {
      const candidate = saved[scr.id];
      if (typeof candidate === 'string' && candidate.trim()) {
        result[scr.id] = candidate.trim();
      }
    }
  }
  return result;
}

export function getWallpaperForScreen(
  wallpapers: LiveWallpaperConfig[],
  pageWallpapers: Record<string, string> | undefined,
  globalActiveId: string,
  screenId: string
): LiveWallpaperConfig {
  const mappedId = pageWallpapers?.[screenId] || DEFAULT_PAGE_WALLPAPERS[screenId as PlatformScreenId] || globalActiveId;
  return (
    wallpapers.find((w) => w.id === mappedId) ||
    wallpapers.find((w) => w.id === globalActiveId) ||
    wallpapers[0] ||
    BUILTIN_WALLPAPERS[0]
  );
}

export function loadWallpaperState(): {
  wallpapers: LiveWallpaperConfig[];
  activeId: string;
} {
  return {
    wallpapers: BUILTIN_WALLPAPERS.map((w) => ({ ...w })),
    activeId: BUILTIN_WALLPAPERS[0].id,
  };
}
