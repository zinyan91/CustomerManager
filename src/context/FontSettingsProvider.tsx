import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { type FontSettings, loadFontSettings, saveFontSettings, applyFontSettings, DEFAULT_FONT_SETTINGS, normalizeFontSettings } from '../lib/fontSettings';
import { Ctx, type Value } from './FontSettingsContext';

export const FontSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fontSettings, setFontSettings] = useState<FontSettings>(() => loadFontSettings());

  useEffect(() => {
    applyFontSettings(fontSettings);
    saveFontSettings(fontSettings);
  }, [fontSettings]);

  const updateFontSettings = useCallback((patch: Partial<FontSettings>) => {
    setFontSettings(prev => normalizeFontSettings({ ...prev, ...patch }));
  }, []);

  const resetFontSettings = useCallback(() => {
    setFontSettings(DEFAULT_FONT_SETTINGS);
  }, []);

  const value = useMemo<Value>(() => ({
    fontSettings,
    updateFontSettings,
    resetFontSettings,
  }), [fontSettings, updateFontSettings, resetFontSettings]);

  return (
    <Ctx.Provider value={value}>
      {children}
    </Ctx.Provider>
  );
};
