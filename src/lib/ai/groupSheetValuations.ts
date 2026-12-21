import type { CreditExtraction, ExtractedCollateral } from './creditExtract';

export function groupSheetValuations(profiles: (CreditExtraction | Error)[]) {
  const result: (CreditExtraction | Error)[] = [];
  const groups = new Map<string, { index: number; assets: Map<string, ExtractedCollateral> }>();
  for (const profile of profiles) {
    if (profile instanceof Error || profile.documentType !== 'valuation' || !profile.customer.cif) {
      result.push(profile);
      continue;
    }
    const { cif, nationalId, fullName } = profile.customer;
    let group = groups.get(cif);
    if (!group) {
      group = { index: result.length, assets: new Map() };
      groups.set(cif, group);
      result.push({ ...profile, customer: { ...profile.customer }, collaterals: [] });
    }
    const target = result[group.index];
    if (target instanceof Error) continue;
    const customer = target.customer;
    if ((nationalId && customer.nationalId && nationalId !== customer.nationalId) ||
        (fullName && customer.fullName && fullName.toLowerCase() !== customer.fullName.toLowerCase())) {
      result[group.index] = new Error(`CIF ${cif} có thông tin khách hàng không khớp giữa các dòng.`);
      continue;
    }
    customer.nationalId ||= nationalId;
    customer.fullName ||= fullName;
    for (const asset of profile.collaterals) {
      const previous = group.assets.get(asset.assetCode);
      if (!previous) {
        if (asset.assetCode) group.assets.set(asset.assetCode, asset);
        target.collaterals.push(asset);
      } else if (JSON.stringify(previous) !== JSON.stringify(asset)) {
        result[group.index] = new Error(`CIF ${cif} có dữ liệu khác nhau cho tài sản ${asset.assetCode}. Hãy kiểm tra lại tệp.`);
        break;
      }
    }
  }
  return result;
}
