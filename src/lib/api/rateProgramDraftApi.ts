import { supabase } from '../supabase';
import { cloneRateProgramAPI } from './rateQuoteApi';
import type { RateProgram } from '../rateQuote';
import {
  PROGRAM_FIELDS, draftSection, sectionsFor, type DraftRow, type DraftSectionId, type RateProgramData,
} from '../rateProgramDraft';

const normalizeCell = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : (value ?? null);

const pick = (row: DraftRow, keys: readonly string[]) =>
  Object.fromEntries(keys.map(k => [k, normalizeCell(row[k])]));

export async function fetchRateProgramDataAPI(program: RateProgram): Promise<RateProgramData> {
  const sections: RateProgramData['sections'] = {};
  await Promise.all(sectionsFor(program.Kind).map(async section => {
    let query = supabase
      .from(section.table)
      .select('*')
      .eq('ProgramId', program.Id);
    for (const column of section.orderBy) {
      query = query.order(column, { ascending: true, nullsFirst: false });
    }
    const { data, error } = await query;
    if (error) throw new Error(`Không đọc được ${section.label.toLowerCase()}: ${error.message}`);
    sections[section.id] = (data ?? []) as DraftRow[];
  }));
  return { program: { ...program }, sections };
}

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

// Xóa dòng cũ trước khi chèn dòng mới để không đụng partial unique index trên RateProgramPrepaymentFees;
// giữ bản sao dòng cũ trong RAM để khôi phục nếu bước chèn lỗi.
export async function replaceDraftSectionAPI(programId: number, id: DraftSectionId, rows: DraftRow[]): Promise<void> {
  const section = draftSection(id);
  const keys = section.fields.map(f => f.key);
  let readQuery = supabase.from(section.table).select('*').eq('ProgramId', programId);
  for (const column of section.orderBy) {
    readQuery = readQuery.order(column, { ascending: true, nullsFirst: false });
  }
  const { data: old, error: readError } = await readQuery;
  if (readError) throw new Error(readError.message);

  const oldRows = (old ?? []) as DraftRow[];
  const oldIds = oldRows.map(r => r.Id as number);

  if (oldIds.length > 0) {
    const { data: deleted, error: delError } = await supabase
      .from(section.table)
      .delete()
      .in('Id', oldIds)
      .select('Id');
    if (delError) throw new Error(`Không xóa được dòng cũ của ${section.label.toLowerCase()}: ${delError.message}`);
    if (!deleted || deleted.length < oldIds.length) {
      throw new Error(`Không xóa được dòng cũ của ${section.label.toLowerCase()}: chỉ admin sửa được bản nháp.`);
    }
  }

  if (rows.length > 0) {
    const payload = rows.map((r, i) => ({
      ...pick(r, keys),
      ProgramId: programId,
      ...(section.hasSortOrder ? { SortOrder: (i + 1) * 10 } : {}),
    }));
    const { error: insertError } = await supabase.from(section.table).insert(payload);
    if (insertError) {
      if (oldRows.length > 0) {
        const restorePayload = oldRows.map((r, i) => ({
          ...pick(r, keys),
          ProgramId: programId,
          ...(section.hasSortOrder ? { SortOrder: r.SortOrder ?? (i + 1) * 10 } : {}),
        }));
        const { error: restoreError } = await supabase.from(section.table).insert(restorePayload);
        if (restoreError) {
          throw new Error(
            `Không lưu được ${section.label.toLowerCase()}: ${insertError.message}. `
            + `Khôi phục dữ liệu cũ thất bại: ${restoreError.message}.`
          );
        }
      }
      throw new Error(`Không lưu được ${section.label.toLowerCase()}: ${insertError.message}`);
    }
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
