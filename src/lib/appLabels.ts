import { apps } from '../../apps/portal/catalog.js';
import type { TranslationKey } from './i18n';

const keys: Record<string, TranslationKey> = {
  office: 'header.office',
  tracuu: 'header.tracuu',
  docs: 'header.docs',
  reports: 'header.reports',
};

export function appLabel(name: string, t: (key: TranslationKey) => string) {
  const app = apps.find(item => item.name === name);
  return app && keys[app.id] ? t(keys[app.id]) : name;
}
