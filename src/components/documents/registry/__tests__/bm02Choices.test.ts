// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { buildBm02Html } from '../templates/bm02ToTrinhGiaiNgan';
import { zipPart } from '../../../../lib/__tests__/zipRead';
import { htmlToDocx } from '../../../../lib/docxWriter';

it('chỉ xuất phần đã chọn, đọc tiền ở cả hai vị trí và giữ nội dung lãi suất', () => {
  const html = buildBm02Html(undefined, {
    amount: '1,000,000', amountWords: 'cũ', sections: ['loan','single'],
    method: 'cash', rateText: '7%/năm\nA & B <8', cashName: 'Nguyễn A', benBank: 'Ẩn đi',
  });
  expect(html.match(/Một triệu đồng/g)).toHaveLength(2);
  expect(html).toContain('A &amp; B &lt;8');
  expect(html).toContain('Nguyễn A');
  expect(html).toContain('Hạn mức từng lần');
  expect(html).not.toMatch(/Hạn mức tuần hoàn|Loại bảo lãnh|Ẩn đi|Chuyển khoản|Tài sản bảo đảm/);
  const xml = zipPart(htmlToDocx(html),'word/document.xml');
  expect(xml).toContain('Nguyễn A');
  expect(xml).toContain('7%/năm');
  expect(xml).toContain('A &amp; B &lt;8');
  expect(xml).not.toContain('Chuyển khoản');
});

it('giữ nhiều nhóm hạn mức và đọc riêng số tiền bảo lãnh', () => {
  const html = buildBm02Html(undefined, { sections: ['single','revolving','guarantee'],
    guaranteeAmount: '2,000,000', rateText: 'ẩn', tables: { single: [['CMT1'],['CMT2']] } });
  expect(html).toContain('Hai triệu đồng');
  expect(html).toContain('Hạn mức tuần hoàn');
  expect(html).toMatch(/CMT1[\s\S]*CMT2/);
  expect(html).not.toContain('Lãi suất:');
});

it('cộng đúng số tiền tài trợ, chỉ đánh dấu một trạng thái mỗi điều kiện', () => {
  const html = buildBm02Html(undefined, { sections:['loan','before','payment'], tables:{
    payment:[['A','','','','100'],['B','','','','200']],
    before:[['Hồ sơ','Hoàn thành'],['Kiểm tra','Chưa đến hạn thực hiện']],
  }});
  const doc = new DOMParser().parseFromString(html,'text/html');
  const tables = doc.querySelectorAll<HTMLTableElement>('table.table-bordered');
  expect(tables[0].rows[3].cells[5].textContent).toBe('300');
  for (const row of Array.from(tables[1].rows).slice(-2)) expect(row.textContent?.match(/☒/g)).toHaveLength(1);
  expect(html).toContain('☒ Chuyển khoản');
  expect(html).not.toContain('Tiền mặt');
});
