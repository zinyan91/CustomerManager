// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { openCrmAppraisal, receiveCrmAppraisal, receiveCrmContract } from '../archiveAppraisalTransfer';
import { crmOrigin } from '../sessionOrigins';

const draft = { customerId: 99, fileName: 'test.pdf', assetCode: 'TS-99' };
const office = 'https://office.felixhome.tech';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

it('chỉ chuyển một lần cho đúng tab CRM và khách hàng', () => {
  const tab = { postMessage: vi.fn() } as unknown as Window;
  const open = vi.spyOn(window, 'open').mockReturnValue(tab);
  openCrmAppraisal(draft, vi.fn());
  expect(open).toHaveBeenCalledWith(crmOrigin + '/customers/99/collaterals#archive-appraisal', '_blank');
  const ready = (origin = crmOrigin, source = tab, customerId = 99) =>
    window.dispatchEvent(new MessageEvent('message', { origin, source, data: { type: 'appraisal-ready', customerId } }));
  ready(office);
  ready(crmOrigin, window);
  ready(crmOrigin, tab, 10);
  expect(tab.postMessage).not.toHaveBeenCalled();
  ready();
  ready();
  expect(tab.postMessage).toHaveBeenCalledTimes(1);
  expect(tab.postMessage).toHaveBeenCalledWith({ type: 'archive-appraisal', draft }, crmOrigin);
});

it('CRM chỉ nhận bản nháp từ cửa sổ Office đã mở form', () => {
  const source = { postMessage: vi.fn() } as unknown as Window;
  vi.stubGlobal('opener', source);
  history.replaceState(null, '', '/customers/99/collaterals#archive-appraisal');
  const accept = vi.fn();
  receiveCrmAppraisal(99, accept);
  expect(source.postMessage).toHaveBeenCalledWith({ type: 'appraisal-ready', customerId: 99 }, office);
  const data = { type: 'archive-appraisal', draft };
  window.dispatchEvent(new MessageEvent('message', { origin: crmOrigin, source, data }));
  window.dispatchEvent(new MessageEvent('message', { origin: office, source: window, data }));
  expect(accept).not.toHaveBeenCalled();
  window.dispatchEvent(new MessageEvent('message', { origin: office, source, data }));
  expect(accept).toHaveBeenCalledWith(draft);
});

it('báo lỗi khi không mở được tab', () => {
  vi.spyOn(window, 'open').mockReturnValue(null);
  const error = vi.fn();
  openCrmAppraisal(draft, error);
  expect(error).toHaveBeenCalledWith(expect.stringContaining('chặn'));
});

it('chỉ nhận HĐTD từ đúng tab Office và đúng mã khách hàng', () => {
  const source = { postMessage: vi.fn() } as unknown as Window;
  vi.stubGlobal('opener', source);
  history.replaceState(null, '', '/customers/99/credit-contracts#credit-contract-office');
  const accept = vi.fn();
  receiveCrmContract(99, accept);
  expect(source.postMessage).toHaveBeenCalledWith({ type: 'contract-ready', customerId: 99 }, office);
  const send = (origin: string, customerId: number) => window.dispatchEvent(new MessageEvent('message', {
    source, origin, data: { type: 'credit-contract', draft: { customerId, document: { number: 'TEST' } } },
  }));
  send(window.location.origin, 99);
  send(office, 1);
  expect(accept).not.toHaveBeenCalled();
  send(office, 99);
  expect(accept).toHaveBeenCalledTimes(1);
});
