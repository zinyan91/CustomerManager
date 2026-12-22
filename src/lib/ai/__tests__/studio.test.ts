import { expect, it } from 'vitest';
import { isTableHeader, markdownCells } from '../markdownCells';
import { studioInstruction } from '../studio';

it('giữ ô trống và dấu phân cách trong nội dung', () => {
  expect(markdownCells('| A | | B \\| C | |')).toEqual(['A', '', 'B | C', '']);
  expect(markdownCells('A |  | 20')).toEqual(['A', '', '20']);
  expect(isTableHeader('| A | B |', '| :--- | ---: |')).toBe(true);
  expect(isTableHeader('A | B', '--- | mô tả')).toBe(false);
});

it('phân biệt báo cáo, tóm tắt, bảng và câu hỏi ngoài nghiệp vụ', () => {
  expect(studioInstruction('detail')).toContain('phân tích theo từng nhóm');
  expect(studioInstruction('summary')).toContain('tối đa 5 ý');
  expect(studioInstruction('table')).toContain('mỗi đối tượng một hàng');
  expect(studioInstruction('auto')).toContain('không truy vấn hồ sơ nội bộ');
});
