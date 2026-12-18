import React, { useState, useCallback, useMemo } from 'react';
import { loadFormatSettings, saveFormatSettings } from '../lib/formatSettings';
import type { FormatSettings } from '../lib/formatSettings';
import { FormatSettingsContext, type FormatSettingsContextType } from './FormatSettingsContext';

export const FormatSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [formatSettings, setFormatSettings] = useState<FormatSettings>(() => loadFormatSettings());

  const updateFormatSettings = useCallback((patch: Partial<FormatSettings>) => {
    setFormatSettings(saveFormatSettings(patch));
  }, []);

  const value = useMemo<FormatSettingsContextType>(() => ({
    formatSettings,
    updateFormatSettings,
  }), [formatSettings, updateFormatSettings]);

  return (
    <FormatSettingsContext.Provider value={value}>
      {children}
    </FormatSettingsContext.Provider>
  );
};
