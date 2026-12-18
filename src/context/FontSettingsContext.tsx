import { createContext, useContext } from 'react';
import { type FontSettings } from '../lib/fontSettings';

export interface Value {
  fontSettings: FontSettings;
  updateFontSettings: (patch: Partial<FontSettings>) => void;
  resetFontSettings: () => void;
}

export const Ctx = createContext<Value | null>(null);

export function useFontSettings(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFontSettings phải nằm trong FontSettingsProvider');
  return v;
}
