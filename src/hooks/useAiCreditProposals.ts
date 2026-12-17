import { fetchCustomersStrictAPI } from '../lib/api/customerApi';
import { customersNamed, identityCandidates, linkCreditBatch } from '../lib/ai/creditBatch';
import { creditReceipt } from '../lib/creditReceipt';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AiAttachment } from '../types/ai';
import type { Customer } from '../types';
import { extractCreditProfiles, type CreditExtraction, type ExtractedCollateral, type ExtractedCustomer } from '../lib/ai/creditExtract';
import { findCustomerForIntake, recordCreditIntake } from '../lib/api/creditIntakeApi';
import { swapIdentityHolders, validateCreditIntake } from '../lib/creditIntake';

export type CreditProposalStatus = 'reading' | 'ready' | 'saving' | 'saved' | 'error';

export interface CustomerMatchState {
  state: 'idle' | 'checking' | 'found' | 'new' | 'error';
  customer?: Customer;
  by?: 'cif' | 'nationalId';
  message?: string;
}

export interface CreditProposal {
  id: string;
  attachment: AiAttachment;
  status: CreditProposalStatus;
  data: CreditExtraction | null;
  match: CustomerMatchState;
  /** Song song với data.collaterals: tài sản nào đã lưu (không lưu lại khi bấm ghi lần nữa). */
  saved: boolean[];
  savedCustomerId?: number;
  chooseHolder?: boolean;
  cifChoices?: Customer[];
  written?: Partial<Customer>;
  receipt?: ReturnType<typeof creditReceipt>;
  summary: string | null;
  error: string | null;
}

interface Options {
  model: string;
  /** Sau khi ghi xong (cả khi chỉ ghi được một phần) để làm mới danh sách nơi khác. */
  onRecorded?: () => void;
}

const activeCustomers = () => fetchCustomersStrictAPI({ includeArchived: false });
const matchedStates = (m: CustomerMatchState) => m.state === 'found';

/**
 * Đề xuất nhập hồ sơ tín dụng từ tệp gửi cho AI: AI đọc tờ trình hoặc định giá TSĐB, trích khách hàng và tài sản,
 * báo khách hàng đã có hay sẽ tạo mới, người dùng xem và sửa rồi bấm ghi. AI không tự ghi vào CSDL.
 */
export function useAiCreditProposals({ model, onRecorded }: Options) {
  const [proposals, setProposals] = useState<CreditProposal[]>([]);
  const [revision, setRevision] = useState(0);
  const mounted = useRef(true);
  const lookups = useRef(new Map<string, symbol>());
  const ref = useRef<CreditProposal[]>([]);
  ref.current = proposals;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const patch = useCallback((id: string, change: Partial<CreditProposal>) => {
    if (!mounted.current) return;
    setProposals((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));
  }, []);

  const lookup = useCallback(
    async (id: string, data?: CreditExtraction, chosen = false, directory = activeCustomers) => {
      const current = data ?? ref.current.find((p) => p.id === id)?.data;
      if (!current) return;
      const token = Symbol();
      lookups.current.set(id, token);
      const { cif, nationalId } = current.customer;
      const couple = current.documentType === 'identity' && !cif.trim() && Boolean(current.customer.spouseName);
      patch(id, { match: { state: 'checking' } });
      try {
        if (current.documentType !== 'identity' && !cif.trim() && !nationalId.trim()) {
          const cifChoices = current.documentType === 'valuation' && current.customer.fullName.trim()
            ? customersNamed(await fetchCustomersStrictAPI(), current.customer.fullName) : [];
          if (lookups.current.get(id) === token) patch(id, { cifChoices, match: { state: 'new' } });
          return;
        }
        const [first, second] = await Promise.all([
          findCustomerForIntake(cif, nationalId),
          couple && current.customer.spouseNationalId ? findCustomerForIntake('', current.customer.spouseNationalId) : null,
        ]);
        if (lookups.current.get(id) !== token) return;
        if (!first && !second && !cif.trim() && current.documentType === 'identity') {
          const rows = await directory();
          if (lookups.current.get(id) !== token) return;
          const primary = identityCandidates(rows, current.customer);
          const spouse = couple && !chosen ? identityCandidates(rows, swapIdentityHolders(current.customer)) : [];
          const choices = [...primary, ...spouse];
          const swap = !primary.length && !!spouse.length;
          const holder = swap ? swapIdentityHolders(current.customer) : current.customer;
          const unique = choices.length === 1 ? choices[0] : undefined;
          patch(id, {
            chooseHolder: couple && !chosen && Boolean(primary.length) === Boolean(spouse.length),
            cifChoices: choices.length > 1 ? (swap ? spouse : primary) : [],
            data: { ...current, customer: { ...holder, cif: unique?.CifKh ?? '' } },
            match: unique ? { state: 'found', customer: unique, by: 'cif' } : { state: 'new' },
          });
          return;
        }
        const initial = couple && !!data && !chosen;
        const swap = initial && !first && !!second;
        const found = swap ? second : first;
        const holder = swap ? swapIdentityHolders(current.customer) : current.customer;
        patch(id, {
          ...(initial || chosen ? {
            chooseHolder: !chosen && Boolean(first) === Boolean(second),
            data: { ...current, customer: { ...holder, cif: found?.customer.CifKh ?? holder.cif } },
          } : {}),
          match: found ? { state: 'found', customer: found.customer, by: found.by } : { state: 'new' },
        });
      } catch (err) {
        if (lookups.current.get(id) !== token) return;
        patch(id, { match: { state: 'error', message: err instanceof Error ? err.message : String(err) } });
      }
    },
    [patch]
  );

  const propose = useCallback(
    (attachments: AiAttachment[]) => {
      if (attachments.length === 0) return;
      const added: CreditProposal[] = attachments.map((attachment) => ({
        id: `credit_${attachment.id}`,
        attachment,
        status: 'reading',
        data: null,
        match: { state: 'idle' },
        saved: [],
        summary: null,
        error: null,
      }));
      setProposals((list) => [...list.filter((p) => !added.some((a) => a.attachment.id === p.attachment.id)), ...added]);

      void Promise.allSettled(added.map(p => extractCreditProfiles(p.attachment, model))).then(results => {
        if (!mounted.current) return;
        const groups = results.map(result => result.status === 'fulfilled' ? result.value
          : [result.reason instanceof Error ? result.reason : new Error(String(result.reason))]);
        const linked = linkCreditBatch(groups.flat().filter((row): row is CreditExtraction => !(row instanceof Error)));
        let index = 0;
        const drafts = groups.map((rows, i) => rows.map((row, j): CreditProposal => {
          const base = added[i];
          const id = j ? `${base.id}:${j}` : base.id;
          if (row instanceof Error) return { ...base, id, status: 'error', error: row.message };
          const data = linked[index++];
          return { ...base, id, status: 'ready', data, saved: data.collaterals.map(() => false) };
        }));
        setProposals(list => list.flatMap(p => {
          const i = added.indexOf(p);
          return i < 0 ? [p] : drafts[i];
        }));
        let directory: Promise<Customer[]> | undefined;
        const loadOnce = () => directory ??= activeCustomers();
        for (const { id, data } of drafts.flat()) {
          if (data && !data.contract) void lookup(id, data, false, loadOnce);
        }
      });
    },
    [model, lookup]
  );

  const chooseCustomer = (id: string, swap: boolean) => {
    const data = ref.current.find(p => p.id === id)?.data;
    if (!data) return;
    const next = swap ? { ...data, customer: swapIdentityHolders(data.customer) } : data;
    patch(id, { data: next, chooseHolder: false, cifChoices: [] });
    void lookup(id, next, true);
  };

  const selectCif = (id: string, customerId: number) => {
    const p = ref.current.find(item => item.id === id);
    const row = p?.cifChoices?.find(c => c.Id === customerId);
    if (!p?.data || !row) return;
    const data = { ...p.data, customer: { ...p.data.customer, cif: row.CifKh, nationalId: p.data.documentType === 'identity' ? p.data.customer.nationalId : row.NationalId ?? '' } };
    patch(id, { data });
    void lookup(id, data);
  };

  const editCustomer = useCallback((id: string, change: Partial<ExtractedCustomer>) => {
    const changedId = 'cif' in change || 'nationalId' in change || 'spouseNationalId' in change;
    if (changedId) lookups.current.delete(id);
    setProposals(list => list.map(p => p.id === id && p.data ? {
      ...p, match: changedId ? { state: 'idle' } : p.match,
      data: { ...p.data, customer: { ...p.data.customer, ...change } },
    } : p));
  }, []);

  const editCollateral = useCallback((id: string, index: number, change: Partial<ExtractedCollateral>) => {
    setProposals((list) =>
      list.map((p) =>
        p.id === id && p.data ? { ...p, data: { ...p.data, collaterals: p.data.collaterals.map((c, i) => (i === index ? { ...c, ...change } : c)) } } : p
      )
    );
  }, []);

  const removeCollateral = useCallback((id: string, index: number) => {
    setProposals((list) =>
      list.map((p) =>
        p.id === id && p.data && !p.saved[index]
          ? { ...p, data: { ...p.data, collaterals: p.data.collaterals.filter((_, i) => i !== index) }, saved: p.saved.filter((_, i) => i !== index) }
          : p
      )
    );
  }, []);

  const record = useCallback(
    async (id: string, customerOnly = false) => {
      const current = ref.current.find((p) => p.id === id);
      if (!current?.data || current.data.contract || current.chooseHolder || current.match.state === 'checking' || current.match.state === 'error' || current.status === 'saving' || current.status === 'saved') return;

      const collaterals = customerOnly ? [] : current.data.collaterals;
      const pending = collaterals.filter((_, i) => !current.saved[i]);
      const invalid = validateCreditIntake(current.data.customer, pending, matchedStates(current.match), current.data.documentType === 'valuation');
      if (invalid) {
        patch(id, { error: invalid });
        return;
      }

      patch(id, { status: 'saving', error: null, summary: null });
      try {
        const skip = new Set(current.saved.flatMap((s, i) => (s ? [i] : [])));
        const result = await recordCreditIntake({
          customer: current.data.customer, collaterals, skip, documentType: current.data.documentType,
          expectedCustomerId: current.data.documentType === 'identity' ? current.match.customer?.Id : undefined,
          savedCustomerId: current.savedCustomerId ?? (current.data.documentType === 'valuation' ? current.match.customer?.Id : undefined),
        });

        const saved = current.saved.slice();
        for (const o of result.collaterals) if (o.ok) saved[o.index] = true;
        const failed = result.collaterals.filter((o) => !o.ok);
        const written = { ...current.written, ...result.written };
        const receipt = creditReceipt(written, current.data.collaterals, saved);
        const summary = result.customerAction === 'created' ? 'Đã tạo mới'
          : receipt.customer.length || receipt.collaterals.length ? 'Đã cập nhật' : 'Không có thay đổi';

        if (failed.length > 0) {
          const detail = failed.map((o) => `Tài sản ${o.index + 1}: ${o.error}`).join(' ');
          patch(id, { status: 'ready', written, saved, summary, error: `Chưa lưu được ${failed.length} tài sản. ${detail}` });
        } else {
          patch(id, { status: 'saved', saved, summary, written, receipt, savedCustomerId: result.customerId });
        }
        patch(id, { match: { state: 'found', customer: { ...current.match.customer, Id: result.customerId, FullName: result.customerName } as Customer, by: current.match.by } });
        setRevision(value => value + 1);
        for (const p of ref.current) {
          if (p.id !== id && p.status === 'ready' && p.data && !p.data.contract && !p.savedCustomerId) {
            void lookup(p.id);
          }
        }
        onRecorded?.();
      } catch (err) {
        patch(id, { status: 'ready', error: err instanceof Error ? err.message : 'Không ghi được hồ sơ.' });
      }
    },
    [patch, onRecorded, lookup]
  );

  const dismiss = useCallback((id: string) => {
    lookups.current.delete(id);
    setProposals((list) => list.filter((p) => p.id !== id));
  }, []);

  const reopen = (id: string) => patch(id, { status: 'ready', receipt: undefined, summary: null });
  const order = (p: CreditProposal) => p.data?.contract ? 2 : p.data?.documentType === 'valuation' ? 1 : 0;
  return { reopen, chooseCustomer, selectCif, revision, proposals: [...proposals].sort((a, b) => order(a) - order(b)), propose, editCustomer, editCollateral, removeCollateral, lookup, record, dismiss };
}
