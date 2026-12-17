import type { ContractDraft } from './contractIntake';
import type { ArchiveAppraisalDraft } from './appraisalArchive';
import { screenPathFor } from './customerRoutes';
import { crmOrigin } from './sessionOrigins';

const officeOrigin = 'https://office.felixhome.tech';

export const openCrmContract = (draft: ContractDraft, onError: (message: string) => void) =>
  openDraft(draft, onError, 'credit-contracts', 'credit-contract', import.meta.env.MODE === 'office' ? crmOrigin : window.location.origin);

export const receiveCrmContract = (customerId: number | null, accept: (draft: ContractDraft) => void) =>
  receiveDraft(customerId, accept, 'credit-contract',
    window.location.hash === '#credit-contract-office' ? officeOrigin : window.location.origin);

export function openCrmAppraisal(draft: ArchiveAppraisalDraft, onError: (message: string) => void) {
  openDraft(draft, onError, 'collaterals', 'archive-appraisal', crmOrigin);
}

function openDraft(draft: ContractDraft | ArchiveAppraisalDraft, onError: (message: string) => void,
  screen: 'collaterals' | 'credit-contracts', type: string, origin: string) {
  const marker = type === 'credit-contract' && origin !== window.location.origin ? type + '-office' : type;
  const tab = window.open(origin + screenPathFor(screen, draft.customerId) + '#' + marker, '_blank');
  if (!tab) {
    onError('Trình duyệt đã chặn cửa sổ CRM. Hãy cho phép mở cửa sổ rồi thử lại.');
    return;
  }
  const send = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== tab ||
        event.data?.type !== (type === 'archive-appraisal' ? 'appraisal-ready' : 'contract-ready') || event.data.customerId !== draft.customerId) return;
    window.clearTimeout(timeout);
    window.removeEventListener('message', send);
    tab.postMessage({ type, draft }, origin);
  };
  const timeout = window.setTimeout(() => {
    window.removeEventListener('message', send);
    onError('Chưa chuyển được bản nháp. Hãy kiểm tra đăng nhập CRM rồi thử lại.');
  }, 60000);
  window.addEventListener('message', send);
}

export function receiveCrmAppraisal(customerId: number | null, accept: (draft: ArchiveAppraisalDraft) => void) {
  return receiveDraft(customerId, accept, 'archive-appraisal', officeOrigin);
}

function receiveDraft<T>(customerId: number | null, accept: (draft: T) => void, type: string, origin: string) {
  const office = window.opener as Window | null;
  const marker = type === 'credit-contract' && origin === officeOrigin ? type + '-office' : type;
  if (!office || !customerId || window.location.hash !== '#' + marker) return;
  const receive = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== office ||
        event.data?.type !== type || event.data.draft?.customerId !== customerId) return;
    window.removeEventListener('message', receive);
    accept(event.data.draft);
  };
  window.addEventListener('message', receive);
  const ready = type === 'archive-appraisal' ? 'appraisal-ready' : 'contract-ready';
  office.postMessage({ type: ready, customerId }, origin);
  return () => window.removeEventListener('message', receive);
}
