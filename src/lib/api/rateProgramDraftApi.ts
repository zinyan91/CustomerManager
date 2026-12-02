import { supabase } from '../supabase';
import { cloneRateProgramAPI } from './rateQuoteApi';
import type { RateProgram } from '../rateQuote';
import {
  PROGRAM_FIELDS, draftSection, sectionsFor, type DraftRow, type DraftSectionId, type RateProgramData,
} from '../rateProgramDraft';

const pick = (row: DraftRow, keys: readonly string[]) =>
  Object.fromEntries(keys.map(k => [k, row[k] ?? null]));

/** Đọc thông tin chung và các bảng con của một chương trình theo đúng các phần của loại chương trình đó. */
export async function fetchRateProgramDataAPI(program: RateProgram): Promise<RateProgramData> {
  const sections: RateProgramData['sections'] = {};
  await Promise.all(sectionsFor(program.Kind).map(async section => {
    const { data, error } = await supabase
      .from(section.table)
      .select('*')
      .eq('ProgramId', program.Id)
      .order('SortOrder', { ascending: true, nullsFirst: false })
      .order('Id', { ascending: true });
    if (error) throw new Error(`Không đọc được ${section.label.toLowerCase()}: ${error.message}`);
    sections[section.id] = (data ?? []) as DraftRow[];
  }));
  return { program: { ...program }, sections };
}

/** Sửa thông tin chung của bản nháp. Máy chủ từ chối nếu chương trình đã xác nhận. */
export async function updateDraftProgramAPI(id: number, program: RateProgramData['program']): Promise<void> {
  const { data, error } = await supabase
    .from('RatePrograms')
    .update({ ...pick(program, PROGRAM_FIELDS.map(f => f.key)), UpdatedAt: new Date().toISOString() })
    .eq('Id', id)
    .eq('SourceVerified', false)
    .select('Id');
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Không lưu được: chỉ admin sửa được, và chỉ khi chương trình còn là bản nháp.');
}

/**
 * Thay toàn bộ dòng của một phần trong bản nháp. Thêm dòng mới trước rồi mới xóa dòng cũ, nên lỗi giữa chừng
 * không làm mất dữ liệu (cùng lắm còn dòng cũ, lưu lại là sạch).
 */
export async function replaceDraftSectionAPI(programId: number, id: DraftSectionId, rows: DraftRow[]): Promise<void> {
  const section = draftSection(id);
  const keys = section.fields.map(f => f.key);
  const { data: old, error: readError } = await supabase.from(section.table).select('Id').eq('ProgramId', programId);
  if (readError) throw new Error(readError.message);
  if (rows.length > 0) {
    const payload = rows.map((r, i) => ({ ...pick(r, keys), ProgramId: programId, SortOrder: (i + 1) * 10 }));
    const { error } = await supabase.from(section.table).insert(payload);
    if (error) throw new Error(`Không lưu được ${section.label.toLowerCase()}: ${error.message}`);
  }
  const oldIds = (old ?? []).map(r => r.Id as number);
  if (oldIds.length > 0) {
    const { error } = await supabase.from(section.table).delete().in('Id', oldIds);
    if (error) throw new Error(`Đã thêm dòng mới nhưng chưa xóa được dòng cũ của ${section.label.toLowerCase()}: ${error.message}. Lưu lại lần nữa.`);
  }
}

/** Lưu cả bản nháp: thông tin chung rồi từng phần. */
export async function saveDraftAPI(programId: number, data: RateProgramData, kind: RateProgram['Kind']): Promise<void> {
  await updateDraftProgramAPI(programId, data.program);
  for (const section of sectionsFor(kind)) {
    const rows = data.sections[section.id];
    if (rows) await replaceDraftSectionAPI(programId, section.id, rows);
  }
}

/** Admin xác nhận đã đối chiếu văn bản gốc. Máy chủ ghi người và lúc xác nhận, rồi khóa số liệu. */
export async function verifyRateProgramAPI(id: number): Promise<RateProgram> {
  const { data, error } = await supabase
    .from('RatePrograms')
    .update({ SourceVerified: true })
    .eq('Id', id)
    .select();
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error('Không xác nhận được: chỉ admin xác nhận được chương trình.');
  return data[0] as RateProgram;
}

/**
 * Ghi số liệu trợ lý AI đọc từ công văn thành bản nháp: nhân bản chương trình kỳ trước cùng loại
 * (để giữ các bảng AI không đọc), rồi thay bằng số liệu mới. Bản nháp chưa chào khách được cho tới khi admin xác nhận.
 */
export async function createDraftFromDataAPI(source: RateProgram, data: RateProgramData): Promise<number> {
  const p = data.program;
  const newId = await cloneRateProgramAPI({
    sourceId: source.Id,
    documentNumber: String(p.DocumentNumber ?? '').trim(),
    name: String(p.Name ?? '').trim() || source.Name,
    documentDate: (p.DocumentDate as string | null) ?? null,
    effectiveFrom: String(p.EffectiveFrom ?? ''),
    effectiveTo: (p.EffectiveTo as string | null) ?? null,
  });
  try {
    // Phần AI không đọc được (mảng rỗng) giữ nguyên bản chép từ kỳ trước, không xóa trắng
    const read = Object.fromEntries(Object.entries(data.sections).filter(([, rows]) => (rows?.length ?? 0) > 0));
    await saveDraftAPI(newId, { ...data, sections: read }, source.Kind);
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new Error(`Đã tạo bản nháp ${String(p.DocumentNumber)} nhưng chưa ghi đủ số liệu (${why}). Mở bản nháp ở Chào lãi suất để sửa tiếp.`);
  }
  return newId;
}
