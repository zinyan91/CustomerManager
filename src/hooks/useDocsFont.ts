import { useSyncExternalStore } from 'react';
import { subscribe, readDocsFont } from '../lib/docsFontStore';
export { readDocsFont, setDocsFont } from '../lib/docsFontStore';

export const useDocsFont = () => useSyncExternalStore(subscribe, readDocsFont, () => 'original' as const);
