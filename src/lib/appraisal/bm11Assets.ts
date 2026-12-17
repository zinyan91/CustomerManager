import type {Collateral} from '../../types';
import type {FormValues} from '../../types/appraisal';
import {displayMoney,sumMoney} from './bm11Money';

export const assetKeys=['269.0','270.0','271.0','272.0','273.0','274.0'];
export function assetRows(values:FormValues):FormValues[]{
  if(values.assets)return JSON.parse(values.assets);
  return [Object.fromEntries(assetKeys.map(k=>[k,values[k]??'']))];
}
export function crmAsset(item:Collateral,owner=''):FormValues{
  return {crmId:String(item.Id),'269.0':item.NewAddress?.trim() || item.Address?.trim() || item.AssetCode || '',
    '270.0':owner,ownerLoaded:'yes',
    amount:String(item.AppraisedValue??item.Value??'')};
}
export function assetTotal(rows:FormValues[]){
  return displayMoney(sumMoney(rows.map(r=>r.amount??'')));
}
export function addAsset(rows:FormValues[],item:FormValues){
  return [...rows.filter(r=>Object.values(r).some(Boolean)),item];
}

export function upgradeAssets(assets:string,items:Collateral[],customer:{Id:number;FullName:string}){
  const rows=assetRows({assets});
  let changed=false;
  for(const row of rows){
    if(!row.crmId || row.ownerLoaded)continue;
    const item=items.find(a=>a.CustomerId===customer.Id && String(a.Id)===row.crmId);
    if(!item)continue;
    const old=[item.AssetType,item.NewAddress?.trim() || item.Address].filter(Boolean).join(' – ');
    if(old && row['269.0']===old)row['269.0']=crmAsset(item)['269.0'];
    if(!row['270.0']?.trim())row['270.0']=customer.FullName;
    row.ownerLoaded='yes';
    changed=true;
  }
  return changed?JSON.stringify(rows):assets;
}
