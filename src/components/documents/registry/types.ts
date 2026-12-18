import type { ComponentType } from 'react';
import type { Attachment, DossierCommon } from '../../../lib/dossier';
export * from '../../../lib/dossier';

export interface DocTemplate<S> {
  filename?: string;
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; size?: number }>;
  specificDefaults: S;
  standalone?: boolean;   // true = buildHtml trả tài liệu HTML hoàn chỉnh (tự style/khổ), preview & in riêng
  buildHtml: (common: DossierCommon, specific: S) => string;
  buildXlsx?: (common: DossierCommon, specific: S) => Uint8Array;
  attachments?: (common: DossierCommon, specific: S) => Attachment[];
}

export interface Dossier {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; size?: number }>;
  commonDefaults?: Partial<DossierCommon>;
  documents: Array<{ templateId: string; optional?: boolean }>;
}
