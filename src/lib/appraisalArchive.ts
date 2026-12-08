import type { Collateral } from '../types';
import { COLLATERAL_APPRAISAL_GRADES, COLLATERAL_ASSET_TYPES } from './collateralMath';
import { toIsoDate } from './utils';
import { foldSearch } from './textFold';

export interface ScannedAppraisal {
  assetCode?: string;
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

export function readScannedAppraisal(fields: Record<string, unknown>): ScannedAppraisal {
  const text = (value: unknown) => typeof value === 'string' ? value.trim() || undefined : undefined;
  const positiveInteger = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
  const assetCode = text(fields.assetCode);
  const rawAddress = text(fields.address);
  const separator = rawAddress?.indexOf(' - ') ?? -1;
  const address = rawAddress && assetCode && separator >= 0 &&
    rawAddress.slice(0, separator).trim().toUpperCase() === assetCode.toUpperCase()
    ? text(rawAddress.slice(separator + 3))
    : rawAddress;
  const grade = appraisalGradeOf(fields.assetGrade) ?? appraisalGradeOf(fields.assetType);
  const typeLabel = foldSearch(text(fields.assetType));
  const type = COLLATERAL_ASSET_TYPES.find(option => [option.value, option.label].some(label => foldSearch(label) === typeLabel));
  return {
    assetCode,
    assetType: grade ?? type?.value,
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
  return matches.length === 1 ? matches[0] : undefined;
}
