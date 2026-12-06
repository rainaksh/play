import { useCallback, useEffect, useState } from 'react';
import type { ArenaGameTab } from '../components/GamingArena';

export const APP_ROUTE_TABS = new Set([
  'home',
  'arena',
  'voice3d',
  'social',
  'shop',
  'daily',
  'squad',
  'maps',
  'workspace',
  'admin',
]);

function parseTabFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const queryTab = searchParams.get('tab')?.trim().toLowerCase();
  if (queryTab && APP_ROUTE_TABS.has(queryTab)) {
    return queryTab;
  }
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (rawHash) {
    const [hashTab] = rawHash.split(/[?/]/);
    if (hashTab && APP_ROUTE_TABS.has(hashTab)) {
      return hashTab;
    }
  }
  return null;
}

export function useTabRouter(initialTab = 'home') {
  const [activeTab, setActiveTabState] = useState<string>(() => parseTabFromLocation() || initialTab);
  const [requestedArenaTab, setRequestedArenaTab] = useState<ArenaGameTab | null>(null);

  const syncUrlHash = useCallback((nextTab: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const normalized = APP_ROUTE_TABS.has(nextTab) ? nextTab : 'home';
    const targetHash = normalized === 'home' ? '' : `#${normalized}`;
    if (window.location.hash === targetHash) return;
    const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
    try {
      if (replace) {
        window.history.replaceState({ tab: normalized }, '', nextUrl);
      } else {
        window.history.pushState({ tab: normalized }, '', nextUrl);
      }
    } catch {
      window.location.hash = targetHash;
    }
  }, []);

  const navigateTab = useCallback(
    (tab: string, arenaSubTab?: ArenaGameTab) => {
      const normalized = APP_ROUTE_TABS.has(tab) ? tab : 'home';
      setActiveTabState(normalized);
      if (arenaSubTab) {
        setRequestedArenaTab(arenaSubTab);
      } else if (normalized !== 'arena') {
        setRequestedArenaTab(null);
      }
      syncUrlHash(normalized, false);
    },
    [syncUrlHash]
  );

  useEffect(() => {
    const handlePopOrHash = () => {
      const parsed = parseTabFromLocation() || 'home';
      setActiveTabState(parsed);
    };
    window.addEventListener('popstate', handlePopOrHash);
    window.addEventListener('hashchange', handlePopOrHash);
    return () => {
      window.removeEventListener('popstate', handlePopOrHash);
      window.removeEventListener('hashchange', handlePopOrHash);
    };
  }, []);

  return {
    activeTab,
    setActiveTab: navigateTab,
    setActiveTabSilent: setActiveTabState,
    requestedArenaTab,
    setRequestedArenaTab,
  };
}
