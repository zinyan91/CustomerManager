import { createContext, useContext } from 'react';
import { type ModuleId } from '../lib/modules';

export interface ModulesContextType {
  /** Module tài khoản được dùng; rỗng cho tới khi tra xong. */
  allowed: ModuleId[];
  disabledFeatures: readonly string[];
  /** Đã tra xong cờ module; các màn chưa nên nạp trước đó. */
  ready: boolean;
  error: string | null;
  reload: () => void;
}

export const ModulesContext = createContext<ModulesContextType | undefined>(undefined);

export const useOptionalModules = (): ModulesContextType | undefined => useContext(ModulesContext);

export const useModules = () => {
  const context = useContext(ModulesContext);
  if (!context) {
    throw new Error('useModules must be used within a ModulesProvider');
  }
  return context;
};
