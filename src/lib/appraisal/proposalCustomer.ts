import {reportIdentity} from './reportDraft';
import type {Customer} from '../../types';
import {validateCustomerForm} from '../customerValidation';
import type {Proposal} from './proposal';

export function initialStatus(row:Proposal) {
  const v=reportIdentity(row);
  if(v.partner || v['32.0'])return 'Đã kết hôn';
  return v['32.1']?'Độc thân':'';
}

function issueDate(text:string,label='Ngày cấp CCCD') {
  if(!text)return null;
  const parts=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const iso=parts?parts[3]+'-'+parts[2].padStart(2,'0')+'-'+parts[1].padStart(2,'0'):text;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso)
    throw Error(label+' không hợp lệ.');
  return iso;
}

function income(text:string) {
  if(!text)return undefined;
  if(!/^\d+$|^\d{1,3}([.,]\d{3})+$/.test(text))throw Error('Tổng thu nhập không hợp lệ.');
  const value=Number(text.replace(/[.,]/g,''));
  if(!Number.isSafeInteger(value))throw Error('Tổng thu nhập vượt giới hạn lưu.');
  return value;
}

export function proposalCustomer(row:Proposal,cif:string,status:string,partnerCif:string):Partial<Customer> {
  if(row.customerId!==null)throw Error('Hồ sơ đã có trong Danh sách KH.');
  const v=reportIdentity(row);
  function gender(n: number) {
    const male = v[n+'.0'] === 'X';
    const female = v[n+'.1'] === 'X';
    return male === female ? undefined : male ? 'male' : 'female';
  }
  const get=(n:number)=>v[n+'.0']?.trim()??'';
  const partner=Boolean(row.values.partner);
  if(!cif.trim() || !get(8))throw Error('Vui lòng nhập CIF và họ tên người vay.');
  if(!status)throw Error('Vui lòng chọn tình trạng hôn nhân.');
  if(partner && (!get(9) || status!=='Đã kết hôn'))throw Error('Vui lòng kiểm tra họ tên người hôn phối và tình trạng hôn nhân.');
  if(partner && cif.trim()===partnerCif.trim())throw Error('CIF người hôn phối trùng với người vay.');
  const nationalId=get(21).replace(/\s/g,'');
  const spouseNationalId=partner?get(23).replace(/\s/g,''):'';
  if(nationalId && nationalId===spouseNationalId)throw Error('Số giấy tờ người hôn phối trùng với người vay.');
  const phone=get(39);
  const spousePhone=partner?get(40):'';
  const errors=validateCustomerForm({nationalId,phone,spouseNationalId,spousePhone});
  if(errors.length)throw Error(errors.join(' '));
  return {
    Gender:gender(14),CifKh:cif.trim(),FullName:get(8).toUpperCase(),NationalId:nationalId||null,
    IdCardIssueDate:issueDate(get(22)),BirthDate:issueDate(get(11),'Ngày sinh'),
    Address:get(26)||null,TemporaryAddress:get(29)||null,
    Phone:phone||null,Email:get(42)||null,MaritalStatus:status,MonthlyIncome:income(get(68)),
    ...(partner?{
      SpouseGender:gender(15),KhlqRelationship:'Vợ / Chồng',CifKhlq:partnerCif.trim()||null,
      SpouseName:get(9).toUpperCase(),SpouseNationalId:spouseNationalId||null,
      SpousePhone:spousePhone||null,KhlqAddress:get(27)||null,SpouseTemporaryAddress:get(30)||null,
      SpouseBirthDate:issueDate(get(12),'Ngày sinh hôn phối'),SpouseIdCardIssueDate:issueDate(get(24)),SpouseIncome:income(get(75))
    }:{})
  };
}
