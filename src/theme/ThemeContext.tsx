import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppThemeId, PublicAppSettings } from '../types';
import { getThemeDefinition, isThemeId, resolveEffectiveTheme } from './themes';
import {
  fetchPublicSettingsApi,
  subscribeRealtimeEvents,
  updatePersonalThemeApi,
} from '../services/permissionsApi';
import { updatePersonalThemeInFirestore } from '../services/firebaseDataService';

const DEFAULT_PUBLIC_SETTINGS: PublicAppSettings = {
  globalTheme: 'royal-red',
  allowPersonalThemes: true,
  storeEnabled: true,
  giftsEnabled: true,
  gamesEnabled: true,
  liveEnabled: true,
  roomsEnabled: true,
  maintenanceMode: false,
  updatedAt: new Date(0).toISOString(),
  updatedBy: 'system',
};

const PERSONAL_THEME_STORAGE_KEY = 'vidmate_personal_theme';

interface ThemeContextValue {
  settings: PublicAppSettings;
  globalTheme: AppThemeId;
  allowPersonalThemes: boolean;
  personalTheme: AppThemeId | null;
  effectiveTheme: AppThemeId;
  isLightTheme: boolean;
  refreshPublicSettings: () => Promise<void>;
  setPersonalTheme: (theme: AppThemeId) => Promise<{ ok: boolean; error?: string }>;
  applyServerSettings: (next: PublicAppSettings) => void;
  syncPersonalThemeFromProfile: (theme?: AppThemeId | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredPersonalTheme(): AppThemeId | null {
  try {
    const raw = localStorage.getItem(PERSONAL_THEME_STORAGE_KEY);
    return isThemeId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<PublicAppSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [personalTheme, setPersonalThemeState] = useState<AppThemeId | null>(readStoredPersonalTheme);

  const applyServerSettings = useCallback((next: PublicAppSettings) => {
    setSettings((prev) => ({
      ...prev,
      ...next,
      globalTheme: isThemeId(next.globalTheme) ? next.globalTheme : prev.globalTheme,
    }));
  }, []);

  const refreshPublicSettings = useCallback(async () => {
    const data = await fetchPublicSettingsApi();
    if (data?.settings) {
      applyServerSettings(data.settings);
    }
  }, [applyServerSettings]);

  const syncPersonalThemeFromProfile = useCallback((theme?: AppThemeId | null) => {
    if (theme && isThemeId(theme)) {
      setPersonalThemeState(theme);
      try {
        localStorage.setItem(PERSONAL_THEME_STORAGE_KEY, theme);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const setPersonalTheme = useCallback(
    async (theme: AppThemeId): Promise<{ ok: boolean; error?: string }> => {
      if (!isThemeId(theme)) {
        return { ok: false, error: 'Unsupported theme selected' };
      }
      if (!settings.allowPersonalThemes) {
        return {
          ok: false,
          error: 'Personal theme selection is currently locked by the platform administrator.',
        };
      }
      const prev = personalTheme;
      setPersonalThemeState(theme);
      try {
        localStorage.setItem(PERSONAL_THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
      const res = await updatePersonalThemeApi(theme).catch(() => ({ ok: false, error: 'Network error' }));
      if (!res.ok) {
        if (res.error?.toLowerCase().includes('locked')) {
          setPersonalThemeState(prev);
          await refreshPublicSettings();
          return { ok: false, error: res.error };
        }
      }
      void updatePersonalThemeInFirestore(theme);
      return { ok: true };
    },
    [personalTheme, refreshPublicSettings, settings.allowPersonalThemes]
  );

  const effectiveTheme = useMemo(
    () =>
      resolveEffectiveTheme({
        globalTheme: settings.globalTheme,
        allowPersonalThemes: settings.allowPersonalThemes,
        personalTheme,
      }),
    [personalTheme, settings.allowPersonalThemes, settings.globalTheme]
  );

  const isLightTheme = useMemo(() => getThemeDefinition(effectiveTheme).isLight, [effectiveTheme]);

  // Apply data-vm-theme and .dark class cleanly on root documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-vm-theme', effectiveTheme);
    if (isLightTheme) {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [effectiveTheme, isLightTheme]);

  // Initial load + live SSE sync across devices
  useEffect(() => {
    void refreshPublicSettings();
    const unsub = subscribeRealtimeEvents({
      onThemeUpdated: (payload) => {
        setSettings((prev) => ({
          ...prev,
          globalTheme: isThemeId(payload.globalTheme) ? payload.globalTheme : prev.globalTheme,
          allowPersonalThemes:
            typeof payload.allowPersonalThemes === 'boolean'
              ? payload.allowPersonalThemes
              : prev.allowPersonalThemes,
        }));
      },
      onAppSettingsUpdated: (payload) => {
        if (payload.settings && typeof payload.settings === 'object') {
          applyServerSettings(payload.settings as PublicAppSettings);
        } else {
          void refreshPublicSettings();
        }
      },
    });
    return unsub;
  }, [applyServerSettings, refreshPublicSettings]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      settings,
      globalTheme: settings.globalTheme,
      allowPersonalThemes: settings.allowPersonalThemes,
      personalTheme,
      effectiveTheme,
      isLightTheme,
      refreshPublicSettings,
      setPersonalTheme,
      applyServerSettings,
      syncPersonalThemeFromProfile,
    }),
    [
      applyServerSettings,
      effectiveTheme,
      isLightTheme,
      personalTheme,
      refreshPublicSettings,
      setPersonalTheme,
      settings,
      syncPersonalThemeFromProfile,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
