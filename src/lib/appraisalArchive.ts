import type { Collateral } from '../types';
import { matchCollateralAssetType } from './collateralAssetOptions';
import { COLLATERAL_APPRAISAL_GRADES } from './collateralMath';
import { toIsoDate } from './utils';
import { foldSearch } from './textFold';

export interface ScannedAppraisal {
  assetCode?: string;
  noticeNumber?: string;
  assetType?: string;
  address?: string;
  newAddress?: string;
  appraisedValue?: number;
  appraisalDate?: string;
  tenorMonths?: number;
}

export interface ArchiveAppraisalDraft extends ScannedAppraisal {
  customerId: number;
  fileName: string;
}

export function appraisalGradeOf(value: unknown) {
  const label = typeof value === 'string' ? foldSearch(value).replace(/^bds\s*-?\s*/, '') : '';
  return COLLATERAL_APPRAISAL_GRADES.find(([name]) => foldSearch(name) === label)?.[0];
}

export function appraisalIdentifiers(heading: string) {
  const source = heading.normalize('NFC');
  const codes = new Set(Array.from(source.matchAll(/Mã\s+tài\s+sản\s*:\s*([\w./-]+)/giu), m => m[1]));
  const grades = new Set(Array.from(source.matchAll(/(?:Xếp loại tài sản|Phân loại tài sản bảo đảm)\s*:\s*(Loại\s*[1-4]\b|Hạn chế nhận TS)/giu), m => m[1]));
  if (codes.size > 1 || grades.size > 1) return {};
  const noticeNumber = /Số\s*:\s*(\d+\/\d{4}\/TBKQ[DĐ]G[\w.-]*)/iu.exec(source)?.[1];
  return { noticeNumber: codes.size === 1 ? noticeNumber : undefined, assetCode: [...codes][0], assetGrade: [...grades][0]?.replace(/\s+/g, ' ') };
}

export function readScannedAppraisal(fields: Record<string, unknown>, heading = ''): ScannedAppraisal {
  const text = (value: unknown) => typeof value === 'string' ? value.trim() || undefined : undefined;
  const positiveInteger = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
  const ids = appraisalIdentifiers(heading);
  const code = ids.assetCode ?? text(fields.assetCode);
  const assetCode = code && !/TBKQ[DĐ]G|\/\d{4}\//i.test(code) ? code : undefined;
  const rawAddress = text(fields.address);
  const separator = rawAddress?.indexOf(' - ') ?? -1;
  const address = rawAddress && assetCode && separator >= 0 &&
    rawAddress.slice(0, separator).trim().toUpperCase() === assetCode.toUpperCase()
    ? text(rawAddress.slice(separator + 3))
    : rawAddress;
  const grade = appraisalGradeOf(ids.assetGrade ?? fields.assetGrade) ?? appraisalGradeOf(fields.assetType);
  const type = matchCollateralAssetType(text(fields.assetType) ?? '');
  return {
    ...(ids.noticeNumber ? { noticeNumber: ids.noticeNumber } : {}),
    assetCode,
    assetType: grade ?? type,
    address,
    appraisedValue: positiveInteger(fields.appraisedValue),
    appraisalDate: toIsoDate(text(fields.validityStartDate)) ?? toIsoDate(text(fields.appraisalDate)) ?? undefined,
    tenorMonths: positiveInteger(fields.tenorMonths),
  };
}

export function matchAppraisalAsset(draft: ArchiveAppraisalDraft, assets: readonly Collateral[]) {
  const code = draft.assetCode?.trim().toUpperCase();
  if (!code) return undefined;
  const matches = assets.filter(asset => asset.CustomerId === draft.customerId && asset.AssetCode?.trim().toUpperCase() === code);
  if (matches.length || !draft.noticeNumber) return matches.length === 1 ? matches[0] : undefined;
  const legacy = assets.filter(asset => asset.CustomerId === draft.customerId && asset.AssetCode === draft.noticeNumber);
  return legacy.length === 1 ? legacy[0] : undefined;
}
