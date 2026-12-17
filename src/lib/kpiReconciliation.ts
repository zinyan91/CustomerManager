export const branch = 'TTKD Nguyễn Ảnh Thủ';

// SHA-256 để tránh lưu tên nhân sự trực tiếp trong mã nguồn.
const excludedNames = new Set([
  '4a5e2b8ec670a3eaebcb5e02f43d899b34cc5faf0c901dd8da6a97fc85910fa5',
  'e17486b422a3cf7441bf72378407d609d005538942d33cd94551d08afe915ec0',
  '1646a0b634a20da0d7d50995e20dc1c2fc780ab56feb661b188627f6071d1474',
  '8b9d4be9905e5d3b179e29b6fce4dda4d00feb7be86f5a7e89d5d9ca740cf815',
]);

async function isExcluded(value: unknown) {
  const normalized = String(value).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return excludedNames.has(Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join(''));
}

export async function parseReconciliation(name: string, rows: unknown[][]) {
  const date = name.match(/(?:^|\D)\d{2}(0[1-9]|1[012])(20\d{2})(?!\d)/);
  if (!date) throw new Error('Tên tệp thiếu ngày dạng DDMMYYYY.');
  const header = rows[5]?.map(value => String(value ?? '').trim()) ?? [];
  if (header[8] !== 'Tên TTKD' || header[9] !== 'Mã NV' || header[11] !== 'Họ và tên')
    throw new Error('Sai tiêu đề nhân sự ở dòng 6 của DSNS.');

  const columns = [11,9,12,10,13,14,15,16,65,17,19,20,52,53,72];
  for (let i = 21; i <= 33; i++) {
    if (!header[i]?.startsWith('TH - ') || header[i+18] !== header[i].replace('TH - ', 'Điểm - '))
      throw new Error('Không khớp cột thực hiện và điểm trong DSNS.');
    columns.push(i, i+18);
  }
  columns.push(55,56,57,58,59,60,66,67,68,70,71,79,80);
  const labels = columns.map(i => {
    const label = header[i];
    if (!label || /TTKD|khu vực|tổng điểm|pass/i.test(label)) throw new Error('Sai cấu trúc cột DSNS.');
    return label.replace(/\d+$/, '');
  });
  const candidates = rows.slice(6).filter(row => String(row[8]).trim().normalize('NFC').toLowerCase() === branch.toLowerCase());
  const excluded = await Promise.all(candidates.map(row => isExcluded(row[11])));
  const staff = candidates.filter((_, index) => !excluded[index]);
  if (!staff.length) throw new Error('Không tìm thấy nhân sự tại ' + branch + '.');
  const ids = new Set<string>();
  const data = staff.map(row => {
    const id = String(row[9] ?? '').trim();
    if (!id || !row[11] || ids.has(id)) throw new Error('DSNS thiếu tên, thiếu mã hoặc trùng mã nhân viên.');
    ids.add(id);
    return columns.map(i => {
      const value = row[i];
      if (i === 13 && typeof value === 'number')
        return new Date((value - 25569) * 86400000).toLocaleDateString('vi-VN', { timeZone: 'UTC' });
      return typeof value === 'number' ? value : String(value ?? '');
    });
  });
  return { month: date[2] + '-' + date[1], labels, data };
}

export async function readReconciliation(file: File, buffer?: ArrayBuffer) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Tệp Excel vượt quá 5 MB.');
  const xlsx = await import('xlsx');
  const sheet = xlsx.read(buffer ?? await file.arrayBuffer(), { sheets: ['DSNS'], sheetRows: 10001 }).Sheets.DSNS;
  if (!sheet?.['!ref']) throw new Error('Không có dữ liệu DSNS.');
  const range = xlsx.utils.decode_range(sheet['!fullref'] ?? sheet['!ref']);
  if (range.e.r >= 10000 || range.e.c >= 256) throw new Error('DSNS vượt quá 10.000 dòng hoặc 256 cột.');
  return parseReconciliation(file.name, xlsx.utils.sheet_to_json<unknown[]>(sheet, { range: 0, header: 1, defval: null }));
}
