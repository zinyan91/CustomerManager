import { useCallback, useEffect, useRef, useState } from 'react';
import type { AiAttachment } from '../types/ai';
import { checkRateExtraction, extractRateProgram, type RateCheckIssue, type RateExtraction } from '../lib/ai/rateProgramExtract';
import { createDraftFromDataAPI, fetchRateProgramDataAPI } from '../lib/api/rateProgramDraftApi';
import { fetchRateProgramsAPI } from '../lib/api/rateQuoteApi';
import { diffRateProgram, draftErrors, previousVerifiedProgram, type RateProgramChange, type RateProgramData } from '../lib/rateProgramDraft';
import type { RateProgram } from '../lib/rateQuote';

export type RateProposalStatus = 'reading' | 'checking' | 'ready' | 'saving' | 'saved' | 'error';

export interface RateProposal {
  id: string;
  attachment: AiAttachment;
  status: RateProposalStatus;
  extraction: RateExtraction | null;
  /** Bản sẽ ghi: phần AI không đọc được lấy theo kỳ trước. */
  data: RateProgramData | null;
  previous: RateProgram | null;
  changes: RateProgramChange[];
  /** Lỗi chặn ghi (thiếu số văn bản, ngày hiệu lực...). */
  blockers: string[];
  /** Chỗ AI soát lại thấy khác văn bản; null khi bước soát lại lỗi. */
  issues: RateCheckIssue[] | null;
  checkError: string | null;
  error: string | null;
}

const message = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

/** Ghép số AI đọc với kỳ trước: phần AI trả rỗng giữ nguyên dòng kỳ trước, đúng như khi ghi. */
function mergeWithPrevious(extraction: RateExtraction, previous: RateProgramData | null): RateProgramData {
  const sections = { ...extraction.data.sections };
  for (const [id, rows] of Object.entries(sections) as [keyof typeof sections, RateProgramData['sections'][keyof typeof sections]][]) {
    if ((rows?.length ?? 0) === 0 && previous?.sections[id]) sections[id] = previous.sections[id];
  }
  return { program: extraction.data.program, sections };
}

/**
 * Trợ lý AI đọc công văn lãi suất: trích số liệu, tự soát lại với văn bản, so với kỳ trước,
 * rồi chờ admin bấm ghi thành bản nháp. Xác nhận đã đối chiếu vẫn do người làm ở màn Chào lãi suất.
 */
export function useAiRateProposals({ model, enabled }: { model: string; enabled: boolean }) {
  const [proposals, setProposals] = useState<RateProposal[]>([]);
  const mounted = useRef(true);
  const ref = useRef<RateProposal[]>([]);
  ref.current = proposals;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const patch = useCallback((id: string, change: Partial<RateProposal>) => {
    if (!mounted.current) return;
    setProposals(list => list.map(p => (p.id === id ? { ...p, ...change } : p)));
  }, []);

  const run = useCallback(async (p: RateProposal) => {
    try {
      const extraction = await extractRateProgram(p.attachment, model);
      const programs = await fetchRateProgramsAPI();
      const probe = { Id: -1, Kind: extraction.kind, EffectiveFrom: String(extraction.data.program.EffectiveFrom ?? '9999-12-31') } as RateProgram;
      const previous = previousVerifiedProgram(programs, probe);
      const prevData = previous ? await fetchRateProgramDataAPI(previous) : null;
      const data = mergeWithPrevious(extraction, prevData);
      const blockers = [
        ...(previous ? [] : ['Chưa có chương trình đã xác nhận cùng loại để làm nền; loại chương trình mới phải nạp bằng migration.']),
        ...draftErrors(extraction.kind, data),
      ];
      patch(p.id, { status: 'checking', extraction, data, previous, changes: diffRateProgram(extraction.kind, prevData, data), blockers });
      try {
        const issues = await checkRateExtraction(p.attachment, extraction, model);
        patch(p.id, { status: 'ready', issues });
      } catch (err) {
        patch(p.id, { status: 'ready', checkError: message(err, 'AI không soát lại được.') });
      }
    } catch (err) {
      patch(p.id, { status: 'error', error: message(err, 'AI không đọc được công văn.') });
    }
  }, [model, patch]);

  const propose = useCallback((attachments: AiAttachment[]) => {
    if (!enabled || attachments.length === 0) return;
    const added: RateProposal[] = attachments.map(attachment => ({
      id: `rate_${attachment.id}`, attachment, status: 'reading', extraction: null, data: null, previous: null,
      changes: [], blockers: [], issues: null, checkError: null, error: null,
    }));
    setProposals(list => [...list.filter(p => !added.some(a => a.id === p.id)), ...added]);
    for (const p of added) void run(p);
  }, [enabled, run]);

  const record = useCallback(async (id: string) => {
    const p = ref.current.find(x => x.id === id);
    if (!p?.extraction || !p.previous || p.blockers.length > 0 || p.status !== 'ready') return;
    patch(id, { status: 'saving', error: null });
    try {
      await createDraftFromDataAPI(p.previous, p.extraction.data);
      patch(id, { status: 'saved' });
    } catch (err) {
      patch(id, { status: 'ready', error: message(err, 'Không ghi được bản nháp.') });
    }
  }, [patch]);

  const dismiss = useCallback((id: string) => {
    setProposals(list => list.filter(p => p.id !== id));
  }, []);

  return { proposals, propose, record, dismiss };
}
