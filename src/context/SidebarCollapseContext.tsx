import { createContext, useContext } from 'react';

interface SidebarCollapseContextType {
  isSecondaryCollapsed: boolean;
  setIsSecondaryCollapsed: (collapsed: boolean) => void;
}

export const SidebarCollapseContext = createContext<SidebarCollapseContextType>({
  isSecondaryCollapsed: false,
  setIsSecondaryCollapsed: () => {},
});

export function useSidebarCollapse(): SidebarCollapseContextType {
  return useContext(SidebarCollapseContext);
}
