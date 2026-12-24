import type { Customer } from '../../types';
import type { FormField, FormValues } from '../../types/appraisal';

const roles: Record<string, number[]> = { BM11:[9,12,15,18,23,24,27,30,34,37,40,43,46,49,56,59,62,71,72,73,74,75,77,82,83,84,91,92,93,94,95], BM06:[13,16,19,22,25,28], BM07:[12,15,18], BM09:[33,35,36,39,41,43,46,49] };
export const supportsPartner = (id:string) => Object.hasOwn(roles,id);
export function partnerField(id:string,key:string) {
  const p = parseInt(key);
  return roles[id]?.includes(p) || (id==='BM06' && p>=145 && p<=185) || (id==='BM07' && p>=124 && p<=164);
}

export function resetPartner(id:string, draft:FormValues, spouse:string):FormValues {
  return { ...Object.fromEntries(Object.entries(draft).filter(([key])=>!partnerField(id,key))), spouse };
}

export function partnerValues(id:string, draft:FormValues, borrower:Customer | undefined, customers:Customer[]):FormValues {
  if (!supportsPartner(id)) return {};
  const relation = borrower?.KhlqRelationship?.trim() ?? '';
  const married = /^(vợ|chồng|vợ\s*\/\s*chồng)$/i.test(relation) || (!relation && borrower?.MaritalStatus==='Đã kết hôn');
  const joint = id !== 'BM09' && id !== 'BM11' && /^(người )?đồng (ký vay|vay|ký|trả nợ)$/i.test(relation);
  const automatic = draft.spouse === undefined;
  const linked = automatic && (married || joint) ? borrower : undefined;
  const cif = linked?.CifKhlq?.trim();
  const nationalId = linked?.SpouseNationalId?.trim();
  const matches = customers.filter(c=>c.Id!==borrower?.Id && (automatic
    ? !!(cif || nationalId) && (!cif || c.CifKh===cif) && (!nationalId || c.NationalId===nationalId)
    : c.Id===Number(draft.spouse)));
  const person = matches.length===1 ? matches[0] : undefined;
  const name = linked?.SpouseName?.trim() || person?.FullName || '';
  const active = Boolean(name || draft.spouse==='manual' || (linked && (nationalId || cif)));
  const result:FormValues = { partner:active?'yes':'', partnerId:person?String(person.Id):'', partnerName:name };
  const document = nationalId || person?.NationalId || '';
  const issued = (linked?.SpouseIdCardIssueDate || person?.IdCardIssueDate)?.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1') ?? '';
  const address = linked?.KhlqAddress?.trim() || person?.Address || '';
  if (active && id==='BM11') {
    const gender = linked?.SpouseGender ?? person?.Gender;
    if (gender === 'male') result['15.0']='X';
    if (gender === 'female') result['15.1']='X';
  }
  if (id==='BM11') Object.assign(result,{'9.0':name,
    '12.0':(linked?.SpouseBirthDate || person?.BirthDate)?.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1') ?? '',
    '30.0':linked?.SpouseTemporaryAddress || person?.TemporaryAddress || '','23.0':document,'24.0':issued,'27.0':address,
    '40.0':linked?.SpousePhone || person?.Phone || '','43.0':person?.Email || ''});
  const birth=linked?.SpouseBirthDate || person?.BirthDate;
  if(id==='BM09')result['35.0']=birth?.match(/^\d{4}/)?.[0]??'';
  if (id==='BM06') Object.assign(result,{'16.0':birth?.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1')??'',
    '25.0':linked?.SpouseTemporaryAddress || person?.TemporaryAddress || '','13.0':name,'19.0':document,'19.1':issued,'22.0':address,'28.0':linked?.SpousePhone || person?.Phone || ''});
  if (id==='BM07') Object.assign(result,{'12.0':name,'15.0':document,'15.1':issued,'18.0':cif || person?.CifKh || ''});
  if (id==='BM09') Object.assign(result,{'33.0':name,'39.0':document,'41.0':issued,'43.0':linked?.SpouseIdCardIssuePlace || person?.IdCardIssuePlace || '','46.0':address});
  return result;
}

export function soloFields(id:string, fields:FormField[]) {
  const expanded = id==='BM06' ? [12,15,21,24,27] : id==='BM07' ? [11,17] : [];
  return fields.filter(field=>!partnerField(id,field.id)).map(field=>{
    const paragraph = parseInt(field.id);
    if (!expanded.includes(paragraph)) return field;
    return { ...field, width:(id==='BM06'?569:558)-field.x,
      erase:[11,12,21].includes(paragraph)?0:field.erase };
  });
}
