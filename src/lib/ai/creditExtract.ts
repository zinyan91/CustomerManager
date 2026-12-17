import { creditDocumentType, type CreditDocumentType } from './creditDocument';
import { startPdfIndex } from './pdfAttachments';
import type { AiAttachment } from '../../types/ai';
import { COLLATERAL_ASSET_TYPES, defaultLtvForAssetType, normalizeAssetTypeInput } from '../collateralMath';
import { NATIONAL_ID_CCCD_LENGTH, PHONE_LENGTH, capDigits } from '../customerValidation';
import { toIsoDate } from '../utils';
import { generateJsonFromAttachment } from './geminiJson';

/** Khách hàng AI trích từ hồ sơ. Chuỗi rỗng = hồ sơ không nêu. */
export interface ExtractedCustomer {
  cif: string;
  fullName: string;
  nationalId: string;
  birthDate?: string;
  temporaryAddress?: string;
  spouseBirthDate?: string;
  spouseIdCardIssueDate?: string;
  spouseIdCardIssuePlace?: string;
  spouseAddress?: string;
  spouseTemporaryAddress?: string;
  idCardIssueDate: string; // YYYY-MM-DD hoặc ''
  idCardIssuePlace: string;
  phone: string;
  email: string;
  address: string;
  accountNumber: string;
  maritalStatus: 'Đã kết hôn' | 'Độc thân';
  spouseName: string;
  spouseNationalId: string;
  spousePhone: string;
  monthlyIncome: number | null;
}

/** Một tài sản bảo đảm AI trích từ hồ sơ. */
export interface ExtractedCollateral {
  assetCode: string;
  assetType: string;
  address: string;
  newAddress?: string;
  ownerName: string;
  appraisedValue: number | null;
  appraisalDate: string; // YYYY-MM-DD hoặc ''
  tenorMonths: number;
  ltvPercent: number;
  note: string;
}

export interface CreditExtraction {
  documentType?: CreditDocumentType;
  customer: ExtractedCustomer;
  collaterals: ExtractedCollateral[];
}

export const DEFAULT_APPRAISAL_TENOR_MONTHS = 12;

export function buildCreditExtractionPrompt(kind?: CreditDocumentType): string {
  const assetTypes = COLLATERAL_ASSET_TYPES.map((t) => `"${t.value}"`).join(', ');
  const task = kind ? `Loại tệp: ${kind}. Tuân thủ đúng phạm vi của loại này.` : 'Phân loại theo tiêu đề chính của tài liệu.';
  return `${task} Đọc căn cước hoặc hồ sơ tín dụng đính kèm (tờ trình tín dụng, biên bản hoặc chứng thư định giá tài sản bảo đảm) và trích thông tin để nhập vào hệ thống quản lý khách hàng. Chỉ trả về một đối tượng JSON, không giải thích.

{
  "documentType": "proposal cho tờ trình, identity cho căn cước, valuation cho kết quả định giá",
  "customer": {
    "birthDate": "Ngày sinh, YYYY-MM-DD",
    "temporaryAddress": "Địa chỉ tạm trú",
    "spouseBirthDate": "Ngày sinh hôn phối, YYYY-MM-DD",
    "spouseIdCardIssueDate": "Ngày cấp CCCD hôn phối, YYYY-MM-DD",
    "spouseIdCardIssuePlace": "Nơi cấp CCCD hôn phối",
    "spouseAddress": "Thường trú hôn phối",
    "spouseTemporaryAddress": "Tạm trú hôn phối",
    "cif": "mã CIF của khách hàng vay nếu có",
    "fullName": "họ tên đầy đủ của khách hàng VAY VỐN (không phải cán bộ ngân hàng, không phải chủ tài sản nếu khác người vay)",
    "nationalId": "số CCCD hoặc CMND, chỉ chữ số",
    "idCardIssueDate": "ngày cấp CCCD, YYYY-MM-DD",
    "idCardIssuePlace": "nơi cấp",
    "phone": "số điện thoại, chỉ chữ số",
    "email": "",
    "address": "địa chỉ thường trú của người vay",
    "accountNumber": "số tài khoản thanh toán nếu có",
    "maritalStatus": "Đã kết hôn hoặc Độc thân",
    "spouseName": "họ tên vợ hoặc chồng nếu có",
    "spouseNationalId": "CCCD vợ hoặc chồng, chỉ chữ số",
    "spousePhone": "",
    "monthlyIncome": số thu nhập bình quân mỗi tháng của khách hàng, VNĐ, số nguyên hoặc null
  },
  "collaterals": [
    {
      "assetCode": "số hoặc mã chứng thư định giá / mã tài sản nếu có",
      "assetType": "một trong: ${assetTypes}",
      "address": "địa chỉ hoặc mô tả tài sản (số thửa, tờ bản đồ, biển số xe, số sổ tiết kiệm...)",
      "newAddress": "địa chỉ mới của tài sản nếu ghi rõ, kể cả dòng Ghi chú: Địa chỉ mới; giữ địa chỉ gốc ở address",
      "ownerName": "chủ sở hữu tài sản ghi trong hồ sơ",
      "appraisedValue": giá trị định giá, VNĐ, số nguyên (không dấu chấm, không chữ), hoặc null,
      "appraisalDate": "ngày định giá, YYYY-MM-DD",
      "tenorMonths": số tháng hiệu lực của chứng thư định giá nếu hồ sơ nêu, hoặc null,
      "note": "thông tin khác cần nhớ về tài sản"
    }
  ]
}

Quy tắc:
- Chỉ ghi điều thấy trong hồ sơ. Không suy đoán: trường nào không có thì để chuỗi rỗng, số thì để null.
- Số tiền quy ra đồng (VNĐ), số nguyên: 2,5 tỷ đồng thành 2500000000.
- Với proposal hoặc identity, chỉ trả customer, collaterals luôn là []. Bỏ qua toàn bộ phần tài sản, kể cả bảng định giá trong tờ trình.
- Với căn cước, đọc đúng chủ thẻ. Không lấy ngày hết hạn làm ngày cấp, quê quán làm thường trú hoặc tự suy ra tạm trú. Không suy đoán dữ liệu bị che.
- Với tờ trình cấp tín dụng, lấy thông tin từng người từ phần Thông tin khách hàng, theo đúng cột người vay và hôn phối. Đọc kỹ từng số căn cước, ngày sinh, ngày cấp, nơi cấp, địa chỉ thường trú và tạm trú. Giữ số 0 đầu. Không lấy chủ tài sản, cán bộ hay người bảo lãnh làm hôn phối. Không dùng địa chỉ tài sản. Chỉ sao chép thường trú sang tạm trú khi ghi rõ giống nhau.
- Với valuation, chỉ lấy CIF, CCCD và tên người VAY để đối chiếu, không lấy chủ tài sản thay người vay. Liệt kê riêng từng tài sản theo kết quả định giá, đúng mã chứng thư, loại, địa chỉ cũ và mới, thửa, tờ bản đồ hoặc biển số trong mô tả, tất cả chủ sở hữu, giá trị định giá cuối cùng từng tài sản, ngày và thời hạn hiệu lực. Không dùng giá trị cho vay, tổng cộng hoặc giá trị phân bổ thay giá định giá.`;
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/** Số tiền AI trả (số hoặc chuỗi như "2.500.000.000 đồng") thành số đồng nguyên; không có hoặc không hợp lệ thì null. */
export function toVnd(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  if (typeof v !== 'string') return null;
  const digits = v.replace(/\D/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

const isoOrEmpty = (v: unknown) => toIsoDate(text(v)) ?? '';

export function normalizeCustomer(raw: Record<string, unknown> | undefined | null): ExtractedCustomer {
  const c = raw ?? {};
  const spouseName = text(c.spouseName);
  const marital = /kết hôn|ket hon/i.test(text(c.maritalStatus)) || spouseName !== '' ? 'Đã kết hôn' : 'Độc thân';
  return {
    cif: text(c.cif),
    fullName: text(c.fullName),
    nationalId: capDigits(text(c.nationalId), NATIONAL_ID_CCCD_LENGTH),
    birthDate: isoOrEmpty(c.birthDate),
    temporaryAddress: text(c.temporaryAddress),
    spouseBirthDate: isoOrEmpty(c.spouseBirthDate),
    spouseIdCardIssueDate: isoOrEmpty(c.spouseIdCardIssueDate),
    spouseIdCardIssuePlace: text(c.spouseIdCardIssuePlace),
    spouseAddress: text(c.spouseAddress),
    spouseTemporaryAddress: text(c.spouseTemporaryAddress),
    idCardIssueDate: isoOrEmpty(c.idCardIssueDate),
    idCardIssuePlace: text(c.idCardIssuePlace),
    phone: capDigits(text(c.phone), PHONE_LENGTH),
    email: text(c.email),
    address: text(c.address),
    accountNumber: capDigits(text(c.accountNumber), 20),
    maritalStatus: marital,
    spouseName,
    spouseNationalId: capDigits(text(c.spouseNationalId), NATIONAL_ID_CCCD_LENGTH),
    spousePhone: capDigits(text(c.spousePhone), PHONE_LENGTH),
    monthlyIncome: toVnd(c.monthlyIncome),
  };
}

export function normalizeCollateral(raw: Record<string, unknown>): ExtractedCollateral {
  const assetType = normalizeAssetTypeInput(text(raw.assetType));
  const tenor = Number(raw.tenorMonths);
  return {
    assetCode: text(raw.assetCode),
    assetType,
    address: text(raw.address),
    newAddress: text(raw.newAddress),
    ownerName: text(raw.ownerName),
    appraisedValue: toVnd(raw.appraisedValue),
    appraisalDate: isoOrEmpty(raw.appraisalDate),
    tenorMonths: Number.isFinite(tenor) && tenor > 0 ? Math.round(tenor) : DEFAULT_APPRAISAL_TENOR_MONTHS,
    ltvPercent: defaultLtvForAssetType(assetType),
    note: text(raw.note),
  };
}

/**
 * Chuẩn hóa JSON AI trả về thành khách hàng và tài sản hợp lệ cho form. Ném lỗi khi không đọc được JSON
 * hoặc hồ sơ không có khách hàng lẫn tài sản, để người dùng biết thay vì thấy thẻ trống.
 */
export function parseCreditExtraction(raw: string, detected?: CreditDocumentType): CreditExtraction {
  const body = raw.replace(/```(?:json)?/gi, '');
  const match = body.match(/\{[\s\S]*\}/);
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(match ? match[0] : '');
  } catch {
    throw new Error('AI không trả về dữ liệu đọc được. Thử lại hoặc nhập tay.');
  }

  const kind = detected ?? (data.documentType === 'proposal' || data.documentType === 'identity' || data.documentType === 'valuation'
    ? data.documentType : undefined);
  const source = data.customer as Record<string, unknown> | undefined;
  const customer = normalizeCustomer(kind === 'valuation'
    ? { cif: source?.cif, nationalId: source?.nationalId, fullName: source?.fullName } : source);
  const list = kind !== 'proposal' && kind !== 'identity' && Array.isArray(data.collaterals) ? (data.collaterals as unknown[]) : [];
  const collaterals = list
    .filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
    .map(normalizeCollateral)
    .filter((c) => c.assetCode || c.address || c.appraisedValue !== null);

  if (!customer.fullName && !customer.cif && !customer.nationalId && collaterals.length === 0) {
    throw new Error('AI không tìm thấy thông tin khách hàng hay tài sản bảo đảm trong tệp này.');
  }
  if (kind === 'valuation' && !collaterals.length) throw new Error('Không tìm thấy tài sản trong kết quả định giá.');
  return { documentType: kind, customer, collaterals };
}

/** Gọi Gemini đọc tờ trình, định giá TSĐB (PDF/ảnh) và trả khách hàng, tài sản đã chuẩn hóa. */
export async function extractCreditProfile(attachment: AiAttachment, model: string, fetchFn: typeof fetch = fetch): Promise<CreditExtraction> {
  const heading = attachment.textData ?? await startPdfIndex(attachment)?.heading ?? '';
  const filenameKind = creditDocumentType(attachment.name);
  const headingKind = creditDocumentType(heading);
  const kind = filenameKind === 'proposal' || headingKind === 'proposal' ? 'proposal' : filenameKind ?? headingKind;
  const raw = await generateJsonFromAttachment({
    attachment,
    prompt: buildCreditExtractionPrompt(kind),
    model,
    errorPrefix: 'Không đọc được hồ sơ bằng AI',
    fetchFn,
  });
  const result = parseCreditExtraction(raw, kind);
  if (!result.documentType) throw new Error('Chưa xác định được loại giấy tờ. Kiểm tra tên tệp và tiêu đề.');
  return result;
}
