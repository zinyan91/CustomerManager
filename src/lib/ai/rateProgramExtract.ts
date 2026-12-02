import type { AiAttachment } from '../../types/ai';
import {
  DRAFT_SECTIONS, PROGRAM_FIELDS, sectionsFor, type DraftField, type DraftRow, type RateProgramData,
} from '../rateProgramDraft';
import { KIND_LABELS, type RateProgramKind } from '../rateQuote';
import { generateJsonFromAttachment } from './geminiJson';

const KINDS = Object.keys(KIND_LABELS) as RateProgramKind[];

/** Kết quả AI đọc công văn lãi suất: loại chương trình, số liệu dạng lưu được và những chỗ AI tự thấy chưa chắc. */
export interface RateExtraction {
  kind: RateProgramKind;
  data: RateProgramData;
  uncertain: string[];
}

/** Một ô AI đọc lại thấy khác số đã trích. */
export interface RateCheckIssue {
  where: string;
  document: string;
  extracted: string;
}

const describe = (f: DraftField) => {
  if (f.kind === 'percent') return `${f.label}: số phần trăm như văn bản ghi, vd 8.45 cho 8,45%`;
  if (f.kind === 'int') return `${f.label}: số nguyên`;
  if (f.kind === 'money') return `${f.label}: số đồng, không dấu chấm`;
  if (f.kind === 'date') return `${f.label}: YYYY-MM-DD`;
  if (f.kind === 'choice') return `${f.label}: một trong ${f.options!.map(o => `"${o.value}" (${o.label})`).join(', ')}`;
  return f.label;
};

const template = (fields: readonly DraftField[]) =>
  `{ ${fields.map(f => `"${f.key}": "${describe(f)}"`).join(', ')} }`;

/** Câu lệnh dựng từ chính danh sách cột của bản nháp, nên thêm cột ở `rateProgramDraft.ts` là AI đọc theo. */
export function buildRateExtractionPrompt(): string {
  const sections = DRAFT_SECTIONS.map(s =>
    `  "${s.id}": [ ${template(s.fields)} ]   // ${s.label}; chỉ khi loại là ${s.kinds.map(k => `"${k}"`).join(' hoặc ')}`,
  ).join(',\n');
  return `Đọc công văn / thông báo lãi suất của ngân hàng đính kèm và trích số liệu để nhập vào hệ thống. Chỉ trả về một đối tượng JSON, không giải thích.

{
  "kind": "một trong ${KINDS.map(k => `"${k}" (${KIND_LABELS[k]})`).join(', ')}",
  "program": ${template(PROGRAM_FIELDS)},
${sections},
  "uncertain": ["mỗi chỗ đọc không chắc chắn (chữ mờ, bảng gộp ô, số mâu thuẫn), nêu rõ phần, dòng, cột"]
}

Quy tắc:
- Giữ ĐÚNG số trong văn bản, không làm tròn, không suy đoán. Ô văn bản không nêu thì để null, không ghi 0.
- Phần trăm ghi đúng con số phần trăm (8,45% → 8.45), không đổi sang thập phân.
- Mỗi dòng của bảng lãi suất là một phần tử; bảng có nhiều cột kỳ hạn hoặc kênh thì tách mỗi ô lãi suất thành một dòng.
- Phần không áp dụng cho loại chương trình thì trả mảng rỗng.
- "DocumentNumber" là số hiệu văn bản (vd "2518/2026/TB-BĐH"); "Name" là tên chương trình hoặc trích yếu ngắn.`;
}

const asText = (v: unknown) => (v === null || v === undefined ? null : String(v).trim() || null);

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace('%', '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Đổi một giá trị AI trả về theo kiểu cột: phần trăm chia 100, ngày phải đúng YYYY-MM-DD, lựa chọn phải hợp lệ. */
function convert(f: DraftField, v: unknown): unknown {
  switch (f.kind) {
    case 'percent': {
      const n = toNumber(v);
      return n === null ? null : Math.round((n / 100) * 1e8) / 1e8;
    }
    case 'int': {
      const n = toNumber(v);
      return n === null ? null : Math.round(n);
    }
    case 'money':
      return toNumber(typeof v === 'string' ? v.replace(/\./g, '') : v);
    case 'date': {
      const t = asText(v);
      return t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
    }
    case 'choice': {
      const t = asText(v);
      return t && f.options?.some(o => o.value === t) ? t : null;
    }
    default:
      return asText(v);
  }
}

const convertRow = (fields: readonly DraftField[], raw: unknown): DraftRow =>
  Object.fromEntries(fields.map(f => [f.key, convert(f, (raw as Record<string, unknown> | null)?.[f.key])]));

const isEmptyRow = (row: DraftRow) => Object.values(row).every(v => v === null);

/** Đọc chuỗi JSON của AI thành bản nháp lưu được. Sai khuôn thì ném lỗi tiếng Việt. */
export function parseRateExtraction(raw: string): RateExtraction {
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new Error('AI trả về dữ liệu không đọc được. Thử lại hoặc dùng tệp rõ hơn.');
  }
  const kind = json.kind as RateProgramKind;
  if (!KINDS.includes(kind)) throw new Error('AI không xác định được đây là chương trình cho vay ngắn hạn, trung dài hạn hay huy động.');
  const program = convertRow(PROGRAM_FIELDS, json.program) as RateProgramData['program'];
  const sections: RateProgramData['sections'] = {};
  for (const s of sectionsFor(kind)) {
    const rows = Array.isArray(json[s.id]) ? (json[s.id] as unknown[]) : [];
    sections[s.id] = rows.map(r => convertRow(s.fields, r)).filter(r => !isEmptyRow(r));
  }
  const uncertain = Array.isArray(json.uncertain) ? json.uncertain.map(String).filter(Boolean) : [];
  return { kind, data: { program, sections }, uncertain };
}

export async function extractRateProgram(attachment: AiAttachment, model: string, fetchFn: typeof fetch = fetch): Promise<RateExtraction> {
  const raw = await generateJsonFromAttachment({
    attachment, prompt: buildRateExtractionPrompt(), model, errorPrefix: 'Không đọc được công văn bằng AI', fetchFn,
  });
  return parseRateExtraction(raw);
}

/** Câu lệnh soát lại: đưa số đã trích (phần trăm đổi về dạng văn bản) để AI so từng ô với văn bản gốc. */
export function buildRateCheckPrompt(extraction: RateExtraction): string {
  const toDoc = (fields: readonly DraftField[], row: DraftRow) =>
    Object.fromEntries(fields.map(f => [f.key, f.kind === 'percent' && typeof row[f.key] === 'number'
      ? Math.round((row[f.key] as number) * 100 * 1e6) / 1e6 : row[f.key]]));
  const shown = {
    program: toDoc(PROGRAM_FIELDS, extraction.data.program),
    ...Object.fromEntries(sectionsFor(extraction.kind).map(s => [s.id, (extraction.data.sections[s.id] ?? []).map(r => toDoc(s.fields, r))])),
  };
  return `Dưới đây là số liệu đã trích từ văn bản đính kèm (phần trăm ghi dạng 8.45 cho 8,45%). Đối chiếu lại TỪNG ô với văn bản gốc, kể cả dòng bị sót hoặc thừa. Chỉ trả về JSON, không giải thích.

${JSON.stringify(shown)}

{ "issues": [ { "where": "phần, dòng, cột", "document": "văn bản ghi gì", "extracted": "đã trích gì" } ] }

Khớp hết thì trả "issues": [].`;
}

export function parseRateCheck(raw: string): RateCheckIssue[] {
  try {
    const json = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    if (!Array.isArray(json?.issues)) throw new Error();
    return json.issues.map((i: Record<string, unknown>) => ({
      where: String(i.where ?? ''), document: String(i.document ?? ''), extracted: String(i.extracted ?? ''),
    }));
  } catch {
    throw new Error('AI soát lại không trả kết quả đọc được.');
  }
}

export async function checkRateExtraction(attachment: AiAttachment, extraction: RateExtraction, model: string, fetchFn: typeof fetch = fetch): Promise<RateCheckIssue[]> {
  const raw = await generateJsonFromAttachment({
    attachment, prompt: buildRateCheckPrompt(extraction), model, errorPrefix: 'Không soát lại được bằng AI', fetchFn,
  });
  return parseRateCheck(raw);
}
