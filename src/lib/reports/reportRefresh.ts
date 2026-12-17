type ReportChange = { kind: 'kqkd'; deposits?: boolean } | { kind: 'disbursement' | 'loan-tracking'; period: string }
  | { kind: 'kpi'; teamId: string; period: string };

const changes = new EventTarget();

export function notifyReportSaved(change: ReportChange): void {
  changes.dispatchEvent(new CustomEvent('saved', { detail: change }));
}

export function onReportSaved(callback: (change: ReportChange) => void): () => void {
  const listener = (event: Event) => callback((event as CustomEvent<ReportChange>).detail);
  changes.addEventListener('saved', listener);
  return () => changes.removeEventListener('saved', listener);
}
