import { canOpenScreen, type ModuleId } from './modules';
import type { ScreenId } from './navigation';

export const applications = {
  office: {
    title: 'Office',
    pages: [
      { id: 'dispatches', label: 'Quản lý văn thư' },
      { id: 'storage', label: 'Kho lưu trữ' },
      { id: 'blog', label: 'Blog' },
    ],
  },
  tracuu: {
    title: 'Tra cứu',
    pages: [
      { id: 'mdsdv', label: 'Mục đích sử dụng vốn' },
      { id: 'card-policies', label: 'Chính sách thẻ' },
      { id: 'service-fees', label: 'Biểu phí dịch vụ' },
      { id: 'rate-quote', label: 'Chào lãi suất' },
      { id: 'cof', label: 'COF' },
      { id: 'quiz-bank', label: 'Ngân hàng câu hỏi' },
    ],
  },
  docs: { title: 'Hồ sơ chứng từ', pages: [{ id: 'templates', label: 'Hồ sơ chứng từ' }] },
} as const satisfies Record<string, { title: string; pages: readonly { id: ScreenId; label: string }[] }>;

export type AppId = keyof typeof applications;
export type PageId = typeof applications[AppId]['pages'][number]['id'];

export function applicationPages(app: AppId, allowed: readonly ModuleId[], disabled: readonly string[]) {
  return applications[app].pages.filter(page => canOpenScreen(allowed, page.id, disabled));
}
