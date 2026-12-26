import { fetchBlogPostsAPI, isMissingBlogTableError } from '../../api/blogApi';
import type { BlogPost } from '../../blog/types';
import { CARD_POLICY_RULES, CARD_STK_LTV_PERCENT } from '../../cardPolicyRules';
import { countMdsdvEntries, findMdsdvByCode, searchMdsdv } from '../../mdsdv';
import { PL09_CHARGE_CODES } from '../../serviceFees/chargeCodes2932';
import {
  GENERAL_PRINCIPLES,
  PL01_BEAUTIFUL_ACCOUNTS,
  PL01_NOTES,
  PL02_SECTIONS,
  PL03_SECTIONS,
  PL04_SECTIONS,
  SERVICE_FEE_SOURCE,
} from '../../serviceFees/schedule2932Part1';
import { PL05_SECTIONS, PL06_SECTIONS, PL07_CARD_TABLES, PL08_SECTIONS } from '../../serviceFees/schedule2932Part2';
import { calculateSmsBankingFee, filterChargeCodes, filterFeeSections } from '../../serviceFees/search';
import { foldSearch } from '../../textFold';
import { fmtMoney } from '../../utils';
import type { ToolTable } from '../toolLoop';

export const TEN_CONG_CU_QUY_DINH = 'traCuuQuyDinhNghiepVu';

export type DanhMucQuyDinh = 'tat-ca' | 'bieu-phi' | 'charge-code' | 'chinh-sach-the' | 'muc-dich-sdv' | 'blog';

export const KHAI_BAO_CONG_CU_QUY_DINH = {
  name: TEN_CONG_CU_QUY_DINH,
  description:
    'Tra cứu quy định & danh mục nghiệp vụ sẵn có trong CustomerManager: Biểu phí dịch vụ & Charge Code QĐ 2932/2026/QĐ-BĐH (kể cả tính phí SMS Banking), Chính sách cấp hạn mức thẻ tín dụng, Mã mục đích sử dụng vốn (MĐSDV / VSIC / FBE) và Blog nghiệp vụ.',
  parameters: {
    type: 'OBJECT',
    properties: {
      danhMuc: {
        type: 'STRING',
        description:
          'Mục cần tra: "tat-ca" (mặc định), "bieu-phi", "charge-code", "chinh-sach-the", "muc-dich-sdv", hoặc "blog".',
      },
      tuKhoa: {
        type: 'STRING',
        description: 'Từ khóa lọc (tên phí, loại thẻ, mã charge code, mã MĐSDV, ngành nghề, tiêu đề bài viết...).',
      },
      soTinNhanSms: {
        type: 'NUMBER',
        description: 'Tùy chọn: số lượng tin nhắn SMS trong tháng để tính phí SMS Banking theo QĐ 2932.',
      },
    },
  },
};

export interface QuyDinhToolDeps {
  canReadServiceFees?: boolean;
  canReadCardPolicies?: boolean;
  canReadMdsdv?: boolean;
  canReadBlog?: boolean;
  fetchBlogPosts?: () => Promise<BlogPost[]>;
}

const ALL_FEE_SECTIONS = [
  ...PL02_SECTIONS,
  ...PL03_SECTIONS,
  ...PL04_SECTIONS,
  ...PL05_SECTIONS,
  ...PL06_SECTIONS,
  ...PL08_SECTIONS,
];

function chonDanhMuc(raw: unknown): DanhMucQuyDinh {
  const s = foldSearch(typeof raw === 'string' ? raw : '');
  if (s === 'bieu-phi' || s === 'bieu phi') return 'bieu-phi';
  if (s === 'charge-code' || s === 'charge code') return 'charge-code';
  if (s === 'chinh-sach-the' || s === 'chinh sach the') return 'chinh-sach-the';
  if (s === 'muc-dich-sdv' || s === 'muc dich sdv' || s === 'mdsdv') return 'muc-dich-sdv';
  if (s === 'blog') return 'blog';
  return 'tat-ca';
}

function dinhDangBieuPhi(tuKhoa: string, soTinNhanSms: number | null): string {
  const lines: string[] = [
    `### Biểu phí dịch vụ (${SERVICE_FEE_SOURCE.decision} — hiệu lực từ ${SERVICE_FEE_SOURCE.effectiveFrom})`,
  ];

  if (soTinNhanSms !== null) {
    const sms = calculateSmsBankingFee(soTinNhanSms);
    lines.push(
      `- **Tính phí SMS Banking cho ${soTinNhanSms} tin nhắn/tháng:** Phí thực thu **${fmtMoney(sms.billedFee)}** (chưa VAT; vượt ${sms.extraMessages} tin${sms.capped ? ', đã chạm trần 200.000 VNĐ' : ''}).`
    );
  }

  const kw = foldSearch(tuKhoa);
  if (!kw || kw.includes('vat') || kw.includes('gtgt') || kw.includes('cam ket') || kw.includes('nguyen tac')) {
    lines.push('**Nguyên tắc chung:**');
    GENERAL_PRINCIPLES.forEach((g) => lines.push(`- **${g.title}:** ${g.bullets.join(' ')}`));
  }

  const matchedSections = filterFeeSections(ALL_FEE_SECTIONS, tuKhoa);
  if (matchedSections.length > 0) {
    let rowCount = 0;
    for (const sec of matchedSections) {
      if (rowCount >= 30) break;
      lines.push('', `**${sec.title}**`);
      for (const r of sec.rows) {
        if (rowCount >= 30) break;
        const staff = r.staffFee ? ` | CBNV: ${r.staffFee}` : '';
        const note = r.note ? ` (${r.note})` : '';
        lines.push(`- ${r.item}: **${r.customerFee}**${staff}${note}`);
        rowCount++;
      }
    }
  }

  if (!kw || kw.includes('so dep') || kw.includes('tai khoan so dep')) {
    lines.push('', `**Phụ lục 01 — Tài khoản số đẹp (${PL01_BEAUTIFUL_ACCOUNTS.length} bậc độ dài):**`);
    PL01_BEAUTIFUL_ACCOUNTS.forEach((b) => {
      lines.push(`- ${b.length}: Tùy chọn ${b.freeDigits} | Thần tài/Lộc phát: ${b.thanTaiLocPhat} | Ngũ/Lục quý: ${b.sameOthers}`);
    });
    lines.push(`- Ghi chú: ${PL01_NOTES.join(' ')}`);
  }

  const cardTables = kw
    ? PL07_CARD_TABLES.filter((t) =>
        foldSearch(`${t.title} ${t.cardNames.join(' ')} ${t.rows.map((r) => r.label).join(' ')}`).includes(kw)
      )
    : PL07_CARD_TABLES;
  if (cardTables.length > 0) {
    lines.push('', '**Phụ lục 07 — Biểu phí dịch vụ Thẻ (đã gồm VAT):**');
    cardTables.slice(0, 3).forEach((tbl) => {
      lines.push(`- *${tbl.title}* (${tbl.cardNames.join(', ')})`);
      tbl.rows
        .filter((r) => !kw || foldSearch(`${r.label} ${tbl.title}`).includes(kw))
        .slice(0, 8)
        .forEach((r) => lines.push(`  • ${r.label}: ${r.values.join(' | ')}`));
    });
  }

  return lines.join('\n');
}

function dinhDangChargeCode(tuKhoa: string): string {
  const matched = filterChargeCodes(PL09_CHARGE_CODES, tuKhoa);
  const lines = [`### Phụ lục 09 — Bảng mã Charge Code thu phí (${matched.length}/${PL09_CHARGE_CODES.length} mã)`];
  if (matched.length === 0) {
    lines.push(`- Không tìm thấy mã Charge Code nào khớp "${tuKhoa}".`);
    return lines.join('\n');
  }
  lines.push('| Nhóm | Tên phí | Charge Code | Account Pseudonym |');
  lines.push('| --- | --- | --- | --- |');
  matched.slice(0, 30).forEach((r) => {
    lines.push(`| ${r.group} | ${r.name} | \`${r.chargeCode}\` | \`${r.accountPseudonym}\` |`);
  });
  if (matched.length > 30) {
    lines.push(`*(Đang hiển thị 30/${matched.length} mã; truyền thêm \`tuKhoa\` để lọc chính xác.)*`);
  }
  return lines.join('\n');
}

function dinhDangChinhSachThe(tuKhoa: string): string {
  const kw = foldSearch(tuKhoa);
  const matched = kw
    ? CARD_POLICY_RULES.filter((r) =>
        foldSearch(`${r.code} ${r.subject} ${r.limitRule} ${r.conditions.join(' ')} ${r.documents.join(' ')}`).includes(kw)
      )
    : CARD_POLICY_RULES;

  const lines = [
    `### Chính sách cấp hạn mức thẻ tín dụng (LTV cầm cố STK mặc định ${CARD_STK_LTV_PERCENT}%)`,
  ];
  if (matched.length === 0) {
    lines.push(`- Không tìm thấy chính sách thẻ nào khớp "${tuKhoa}".`);
    return lines.join('\n');
  }
  matched.slice(0, 10).forEach((r) => {
    const min = r.minLimit !== null ? fmtMoney(r.minLimit) : '—';
    const max = r.maxLimit !== null ? fmtMoney(r.maxLimit) : 'Không trần riêng';
    lines.push(`- **${r.code}**: ${r.subject}`);
    lines.push(`  • Hạn mức: ${r.limitRule} (Tối thiểu: ${min} | Tối đa: ${max})`);
    if (r.conditions.length > 0) lines.push(`  • Điều kiện: ${r.conditions.slice(0, 3).join('; ')}`);
    if (r.documents.length > 0) lines.push(`  • Hồ sơ: ${r.documents.slice(0, 3).join('; ')}`);
  });
  return lines.join('\n');
}

function dinhDangMdsdv(tuKhoa: string): string {
  const exact = tuKhoa ? findMdsdvByCode(tuKhoa) : null;
  if (exact) {
    return [
      `### Mã mục đích sử dụng vốn (${exact.code})`,
      `- Tên FBE: \`${exact.fbeName}\``,
      `- Mục đích chi tiết: ${exact.purposeName}`,
      `- Phân ngành VSIC cấp 1 → 5: ${exact.level1Code} (${exact.level1Name}) → ${exact.level5Code} (${exact.level5Name})`,
      `- Thấu chi: ${exact.allowsOverdraft ? 'Được phép' : 'Không áp dụng'}`,
    ].join('\n');
  }

  const res = searchMdsdv({ query: tuKhoa, limit: 20 });
  const lines = [`### Mã mục đích sử dụng vốn (Tổng danh mục: ${countMdsdvEntries()} mã | Khớp: ${res.total})`];
  if (res.items.length === 0) {
    lines.push(`- Không tìm thấy mã MĐSDV nào khớp "${tuKhoa}".`);
    return lines.join('\n');
  }
  lines.push('| Mã MĐSDV | Tên FBE | Ngành cấp 5 | Mục đích | Thấu chi |');
  lines.push('| --- | --- | --- | --- | --- |');
  res.items.forEach((it) => {
    lines.push(`| \`${it.code}\` | ${it.fbeName} | ${it.level5Name} | ${it.purposeName} | ${it.allowsOverdraft ? 'Có' : 'Không'} |`);
  });
  return lines.join('\n');
}

async function dinhDangBlog(tuKhoa: string, fetchPosts: () => Promise<BlogPost[]>): Promise<string> {
  let posts: BlogPost[];
  try {
    posts = await fetchPosts();
  } catch (err) {
    if (isMissingBlogTableError(err)) {
      return '### Blog nghiệp vụ\n- Bảng BlogPosts chưa được khởi tạo trên hệ thống.';
    }
    throw err;
  }

  const kw = foldSearch(tuKhoa);
  const matched = kw
    ? posts.filter((p) => foldSearch(`${p.title} ${p.category} ${p.summary} ${p.tags.join(' ')} ${p.content}`).includes(kw))
    : posts;

  const lines = [`### Blog nghiệp vụ (${matched.length}/${posts.length} bài viết)`];
  if (matched.length === 0) {
    lines.push(kw ? `- Không có bài viết nào khớp "${tuKhoa}".` : '- Chưa có bài viết nào.');
    return lines.join('\n');
  }

  matched.slice(0, 6).forEach((p) => {
    lines.push(`- **${p.title}** [${p.category}] — ${p.summary}`);
    if (kw && matched.length <= 3) {
      lines.push(`  Nội dung tóm lược: ${p.content.slice(0, 800)}`);
    }
  });
  return lines.join('\n');
}

export function taoCongCuQuyDinh(deps: QuyDinhToolDeps = {}): ToolTable {
  const getBlogPosts = deps.fetchBlogPosts ?? fetchBlogPostsAPI;
  const allowServiceFees = deps.canReadServiceFees === true;
  const allowCardPolicies = deps.canReadCardPolicies === true;
  const allowMdsdv = deps.canReadMdsdv === true;
  const allowBlog = deps.canReadBlog === true;
  const hasAnyAccess = allowServiceFees || allowCardPolicies || allowMdsdv || allowBlog;

  return {
    [TEN_CONG_CU_QUY_DINH]: async (args) => {
      if (!hasAnyAccess) {
        return {
          khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền xem quy định và danh mục nghiệp vụ.',
        };
      }
      const danhMuc = chonDanhMuc(args.danhMuc);
      const tuKhoa = typeof args.tuKhoa === 'string' ? args.tuKhoa.trim() : '';
      const soTinNhanSms = typeof args.soTinNhanSms === 'number' && Number.isFinite(args.soTinNhanSms)
        ? args.soTinNhanSms
        : null;

      if ((danhMuc === 'bieu-phi' || danhMuc === 'charge-code') && !allowServiceFees) {
        return { khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền xem Biểu phí dịch vụ.' };
      }
      if (danhMuc === 'chinh-sach-the' && !allowCardPolicies) {
        return { khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền xem Chính sách thẻ tín dụng.' };
      }
      if (danhMuc === 'muc-dich-sdv' && !allowMdsdv) {
        return { khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền xem Mã mục đích sử dụng vốn (MĐSDV).' };
      }
      if (danhMuc === 'blog' && !allowBlog) {
        return { khongCoQuyen: 'Tài khoản hiện tại chưa được cấp quyền xem Blog nghiệp vụ.' };
      }

      const sections: string[] = [];
      if (allowServiceFees && (danhMuc === 'tat-ca' || danhMuc === 'bieu-phi')) {
        sections.push(dinhDangBieuPhi(tuKhoa, soTinNhanSms));
      }
      if (allowServiceFees && (danhMuc === 'tat-ca' || danhMuc === 'charge-code')) {
        sections.push(dinhDangChargeCode(tuKhoa));
      }
      if (allowCardPolicies && (danhMuc === 'tat-ca' || danhMuc === 'chinh-sach-the')) {
        sections.push(dinhDangChinhSachThe(tuKhoa));
      }
      if (allowMdsdv && (danhMuc === 'muc-dich-sdv' || (danhMuc === 'tat-ca' && (Boolean(tuKhoa) || (!allowServiceFees && !allowCardPolicies && !allowBlog))))) {
        sections.push(dinhDangMdsdv(tuKhoa));
      }
      if (allowBlog && (danhMuc === 'tat-ca' || danhMuc === 'blog')) {
        sections.push(await dinhDangBlog(tuKhoa, getBlogPosts));
      }

      return {
        danhMuc,
        noiDung: sections.join('\n\n'),
      };
    },
  };
}
