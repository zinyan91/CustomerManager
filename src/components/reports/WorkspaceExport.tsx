import { useContext, useLayoutEffect, type ReactNode } from 'react';
import type { CurrentExport } from '../../lib/reports/exportReport';

import { ExportContext } from '../../context/ReportExportContext';

export function WorkspaceExport({ id, source, children }: {
  id: string; source: CurrentExport; children: ReactNode;
}) {
  const registry = useContext(ExportContext);
  useLayoutEffect(() => {
    if (!registry) return;
    registry.set(id, source);
    return () => { registry.delete(id); };
  }, [registry, id, source]);
  return registry ? null : children;
}
