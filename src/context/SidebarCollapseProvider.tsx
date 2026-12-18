import React, { useState, useEffect } from 'react';
import { SidebarCollapseContext } from './SidebarCollapseContext';

function readFlag(key: string, fallback: () => boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback() : saved === 'true';
  } catch {
    return false;
  }
}

function usePersistentFlag(key: string, fallback: () => boolean) {
  const [value, setValue] = useState<boolean>(() => readFlag(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Ignore localStorage errors
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export const SidebarCollapseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSecondaryCollapsed, setIsSecondaryCollapsed] = usePersistentFlag('cm_secondary_collapsed', () => false);

  return (
    <SidebarCollapseContext.Provider value={{ isSecondaryCollapsed, setIsSecondaryCollapsed }}>
      {children}
    </SidebarCollapseContext.Provider>
  );
};
