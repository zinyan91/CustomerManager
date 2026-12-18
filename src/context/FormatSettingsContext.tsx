import { createContext, useContext } from 'react';
import { DEFAULT_FORMAT_SETTINGS } from '../lib/formatSettings';
import type { FormatSettings } from '../lib/formatSettings';

export interface FormatSettingsContextType {
  formatSettings: FormatSettings;
  updateFormatSettings: (patch: Partial<FormatSettings>) => void;
}

export const FormatSettingsContext = createContext<FormatSettingsContextType | undefined>(undefined);

export const useFormatSettings = () => {
  const context = useContext(FormatSettingsContext);
  if (!context) {
    return {
      formatSettings: DEFAULT_FORMAT_SETTINGS,
      updateFormatSettings: () => {},
    };
  }
  return context;
};
