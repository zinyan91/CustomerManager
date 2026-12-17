import { createContext } from 'react';
import type { CurrentExport } from '../lib/reports/exportReport';

export const ExportContext = createContext<Map<string, CurrentExport> | null>(null);
