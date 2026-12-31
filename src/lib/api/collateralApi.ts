import { supabase } from '../supabase';
import { allPages } from './paging';
import type { Collateral, CreditContract, LoanContract, CollateralAppraisal } from '../../types';
import { defaultLtvForAssetType } from '../collateralMath';
import { mortgageLinkErrorMessage } from '../mortgageContract';
import { fetchCustomerIdsInScopeAPI } from './customerApi';
import { fetchByCustomerScope, type OwnerScope } from '../ownerScope';
import { getActiveOwnerScope } from '../ownerScopeStore';

export async function fetchCollateralsStrictAPI(scope: OwnerScope = getActiveOwnerScope(), scopedIds?: number[] | null): Promise<Collateral[]> {
  const ids = scope.kind !== 'all' && scopedIds ? scopedIds : await fetchCustomerIdsInScopeAPI(scope);
  return fetchByCustomerScope<Collateral>(
    ids,
    async (part) => {
      let query = supabase.from('Collaterals').select('*').is('MovedToSavingsBookId', null).order('Id', { ascending: false });
      if (part) query = query.in('CustomerId', part);
      return allPages<Collateral>((from, to) => query.range(from, to));
    },
    (a, b) => b.Id - a.Id
  );
}

export async function fetchCollateralsAPI(scope: OwnerScope = getActiveOwnerScope()): Promise<Collateral[]> {
  try {
    return await fetchCollateralsStrictAPI(scope);
  } catch (err) {
    console.error("fetchCollateralsAPI error:", err);
    return [];
  }
}

export async function fetchCollateralsByCustomerAPI(customerId: number, strict = false): Promise<Collateral[]> {
  try {
    const query = supabase.from('Collaterals').select('*').eq('CustomerId', customerId)
      .is('MovedToSavingsBookId', null).order('Id');
    return await allPages<Collateral>((from, to) => query.range(from, to));
  } catch (err) {
    if (strict) throw err;
    console.error('fetchCollateralsByCustomerAPI error:', err);
    return [];
  }
}

export async function saveCollateralAPI(collateral: Partial<Collateral>): Promise<Collateral> {
  const isUpdate = !!collateral.Id;
  const assetCode = (collateral.AssetCode || '').trim();

  if (!collateral.CustomerId) {
    throw new Error('Khách hàng chủ sở hữu là bắt buộc!');
  }

  if (assetCode) {
    const { data: codeCheck } = await supabase
      .from('Collaterals')
      .select('Id, AssetCode')
      .eq('AssetCode', assetCode);

    const duplicateCode = (codeCheck || []).find(c => c.Id !== collateral.Id);
    if (duplicateCode) {
      throw new Error(`Mã chứng thư TSĐB "${assetCode}" đã tồn tại trên hệ thống!`);
    }
  }

  if (!isUpdate) {
    delete collateral.Id;
  }

  collateral.AssetCode = assetCode || null;

  collateral.LtvPercent =
    (collateral.LtvPercent !== undefined && collateral.LtvPercent !== null && !isNaN(collateral.LtvPercent))
      ? collateral.LtvPercent
      : defaultLtvForAssetType(collateral.AssetType);

  if (isUpdate) {
    const { data, error } = await supabase.from('Collaterals').update(collateral).eq('Id', collateral.Id).select();
    if (error) throw error;
    if (!data || data.length === 0) {
      throw new Error('Cập nhật thất bại: bạn không có quyền sửa TSĐB này, hoặc bản ghi không còn tồn tại.');
    }
    return data[0];
  } else {
    const { data, error } = await supabase.from('Collaterals').insert([collateral]).select().single();
    if (error) throw error;
    return data;
  }
}

function hasCollateralIdInCsv(collateralIds: string | null | undefined, collateralId: number): boolean {
  if (!collateralIds) return false;
  const target = String(collateralId);
  return String(collateralIds)
    .split(',')
    .map((s) => s.trim())
    .includes(target);
}

export async function findContractsUsingCollateralAPI(collateralId: number): Promise<LoanContract[]> {
  const rows = await allPages<LoanContract>((from, to) =>
    supabase
      .from('LoanContracts')
      .select('Id, ContractNumber, CollateralId, CollateralIds')
      .or(`CollateralId.eq.${collateralId},CollateralIds.not.is.null`)
      .order('Id', { ascending: true })
      .range(from, to)
  );

  return rows.filter(
    (c) => c.CollateralId === collateralId || hasCollateralIdInCsv(c.CollateralIds, collateralId)
  );
}

export async function findCreditContractsUsingCollateralAPI(
  collateralId: number
): Promise<Pick<CreditContract, 'Id' | 'HdtdNumber' | 'CollateralIds'>[]> {
  const rows = await allPages<Pick<CreditContract, 'Id' | 'HdtdNumber' | 'CollateralIds'>>((from, to) =>
    supabase
      .from('CreditContracts')
      .select('Id, HdtdNumber, CollateralIds')
      .not('CollateralIds', 'is', null)
      .order('Id', { ascending: true })
      .range(from, to)
  );

  return rows.filter((cc) => hasCollateralIdInCsv(cc.CollateralIds, collateralId));
}

export async function deleteCollateralAPI(id: number): Promise<void> {
  const linked = await findContractsUsingCollateralAPI(id);
  if (linked.length > 0) {
    const names = linked.map(c => c.ContractNumber || `HĐ #${c.Id}`).join(', ');
    throw new Error(
      `Không thể xoá: TSĐB đang được thế chấp cho ${linked.length} hợp đồng (${names}). Vui lòng gỡ liên kết khỏi hợp đồng trước.`
    );
  }

  const linkedCreditContracts = await findCreditContractsUsingCollateralAPI(id);
  if (linkedCreditContracts.length > 0) {
    const names = linkedCreditContracts.map(cc => cc.HdtdNumber || `HĐTD #${cc.Id}`).join(', ');
    throw new Error(
      `Không thể xoá: TSĐB đang gắn với ${linkedCreditContracts.length} HĐTD (${names}). Vui lòng gỡ liên kết khỏi HĐTD trước.`
    );
  }

  const { data, error } = await supabase.from('Collaterals').delete().eq('Id', id).select('Id');
  if (error) throw new Error(mortgageLinkErrorMessage(error, 'collateral') ?? error.message);
  if (!data || data.length === 0) {
    throw new Error('Xoá thất bại: bạn không có quyền xoá TSĐB này, hoặc bản ghi đã bị xoá trước đó.');
  }
}

export async function fetchCollateralAppraisalsAPI(collateralId?: number): Promise<CollateralAppraisal[]> {
  return allPages<CollateralAppraisal>((from, to) => {
    let query = supabase
      .from('CollateralAppraisals')
      .select('*')
      .order('AppraisalDate', { ascending: false })
      .order('Id', { ascending: false });
    if (collateralId) query = query.eq('CollateralId', collateralId);
    return query.range(from, to);
  });
}

export async function saveCollateralAppraisalAPI(
  appraisal: Partial<CollateralAppraisal>
): Promise<CollateralAppraisal> {
  if (!appraisal.CollateralId) throw new Error('Thiếu tài sản bảo đảm!');
  if (!appraisal.AppraisalDate) throw new Error('Vui lòng nhập ngày định giá!');
  if (!appraisal.AppraisedValue || appraisal.AppraisedValue <= 0) {
    throw new Error('Vui lòng nhập giá trị định giá!');
  }

  const ltvPercent =
    appraisal.LtvPercent !== undefined && appraisal.LtvPercent !== null && !Number.isNaN(appraisal.LtvPercent)
      ? appraisal.LtvPercent
      : defaultLtvForAssetType(appraisal.AssetType);

  const { data: { session } } = await supabase.auth.getSession();
  const payload = {
    CollateralId: appraisal.CollateralId,
    AppraisalDate: appraisal.AppraisalDate,
    TenorMonths: appraisal.TenorMonths ?? 12,
    AppraisedValue: appraisal.AppraisedValue,
    AssetType: appraisal.AssetType ?? null,
    LtvPercent: ltvPercent,
    PerformedBy: session?.user?.id ?? null,
    Note: appraisal.Note ?? null,
  };

  const { data, error } = await supabase
    .from('CollateralAppraisals')
    .insert([payload])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export function fetchProposalAssets(customerId:number) {
  return allPages<Collateral>((from,to)=>supabase.from('Collaterals').select('*')
    .eq('CustomerId',customerId).is('MovedToSavingsBookId',null).order('Id').range(from,to));
}
