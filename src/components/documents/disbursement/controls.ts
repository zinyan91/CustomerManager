import type { Data, Patch } from '../../../lib/disbursement/draft';
export type Form = { data: Data; patch: Patch };
export const field =
  'block w-full min-w-0 rounded-lg border border-line bg-panel py-2.5 px-3 text-sm font-normal focus:border-accent';
export const cell = 'w-full min-w-0 bg-transparent p-2.5 text-sm focus:bg-accent-soft';
export const grid = 'grid sm:grid-cols-2 xl:grid-cols-3 gap-3';
