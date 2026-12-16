import { listStorageRepos } from '../../api/storageReposApi';
import { listDriveFolder } from '../../drive/driveClient';
import { driveContext } from '../../drive/driveToken';
import { DRIVE_FOLDER_MIME } from '../../drive/driveTypes';
import { normalizeSearch } from '../../officialDoc/normalize';
import { reposForScope } from '../../storageRepos';
import type { ToolTable } from '../toolLoop';

const NAME = 'traCuuKhoLuuTruCrm';

export const KHAI_BAO_CONG_CU_KHO_CRM = {
  name: NAME,
  description: 'Liệt kê kho lưu trữ được cấp quyền hoặc tra tên tệp và thư mục ở cấp gốc của một kho. Công cụ trả thông tin tệp, không đọc nội dung.',
  parameters: {
    type: 'OBJECT',
    properties: {
      kho: { type: 'STRING', description: 'Tên chính xác của kho. Bỏ trống để liệt kê kho.' },
      tuKhoa: { type: 'STRING', description: 'Một phần tên tệp hoặc thư mục.' },
      trang: { type: 'INTEGER', description: 'Trang kết quả, từ 1.' },
    },
  },
};

export function taoCongCuDocKhoCrm(role: string | null | undefined, userId: string): ToolTable {
  return {
    [NAME]: async (args) => {
      const timeout = AbortSignal.timeout(12_000);
      const repos = reposForScope(await listStorageRepos(timeout), role, userId, 'storage');
      const label = typeof args.kho === 'string' ? normalizeSearch(args.kho.trim()) : '';
      const found = label ? repos.filter((repo) => normalizeSearch(repo.name) === label) : [];
      if (found.length !== 1) {
        return { nguon: '/storage', danhSachKho: repos.map(({ name, kind }) => ({ ten: name, loai: kind })) };
      }
      const [repo] = found;
      const keyword = typeof args.tuKhoa === 'string' ? normalizeSearch(args.tuKhoa.trim()) : '';
      const files = (await listDriveFolder(driveContext, repo.repoId, timeout))
        .filter((file) => normalizeSearch(file.name).includes(keyword));
      const page = typeof args.trang === 'number' && Number.isSafeInteger(args.trang) && args.trang > 0 ? args.trang : 1;
      return { nguon: '/storage', kho: repo.name, phamVi: 'Thư mục gốc', soKetQua: files.length, trang: page,
        tep: files.slice((page - 1) * 15, page * 15).map((file) => ({
          ten: file.name, loai: file.mimeType === DRIVE_FOLDER_MIME ? 'Thư mục' : file.mimeType, capNhat: file.modifiedTime,
        })),
      };
    },
  };
}
