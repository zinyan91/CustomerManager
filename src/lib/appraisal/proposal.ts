import {editReport} from './reportDraft';
import {editBankRows} from './bm11Banks';
import {calculateMoney,calculatedCell} from './bm11Money';
import type { Customer } from '../../types';
import type { FormValues } from '../../types/appraisal';
import { customerValues } from './customers';
import { partnerValues, resetPartner } from './partner';
import { editBM11 } from './bm11';
import { submissionValues } from './submission';


export interface Proposal {
  form?:string;
  id:string;
  customerId:number|null;
  name:string;
  cif:string;
  part:number;
  saved:number;
  values:FormValues;
}

function linked(customer:Customer,customers:Customer[],spouse?:string) {
  const source=customer.SpouseName?.trim() && !customer.KhlqRelationship?.trim() && !customer.MaritalStatus
    ? {...customer,KhlqRelationship:'Vợ / Chồng'}:customer;
  const data=partnerValues('BM11',spouse===undefined?{}:{spouse},source,customers);
  const person=customers.find(c=>String(c.Id)===data.partnerId);
  if (data.partner && (person?.MaritalStatus==='Đã kết hôn' || (spouse===undefined && customer.MaritalStatus==='Đã kết hôn'))) data['34.0']='X';
  const income=spouse===undefined?customer.SpouseIncome??person?.MonthlyIncome:person?.MonthlyIncome;
  if (data.partner && income!=null) data['75.0']=String(income);
  return data;
}

export function newProposal(id:string,customer:Customer,customers:Customer[]):Proposal {
  const values={...customerValues('BM11',customer),...linked(customer,customers),...submissionValues('BM11',{})};
  if (customer.MonthlyIncome!=null) values['68.0']=String(customer.MonthlyIncome);
  return {id,customerId:customer.Id,name:customer.FullName,cif:customer.CifKh,part:1,saved:0,values};
}

export function manualProposal(id:string,name:string,spouse:string|number|undefined,customers:Customer[]):Proposal {
  const values:FormValues={'8.0':name,...submissionValues('BM11',{})};
  if(spouse!==undefined){
    const partner=typeof spouse==='number'?String(spouse):'manual';
    Object.assign(values,partnerValues('BM11',{spouse:partner},undefined,customers),
      {spouse:partner,'32.0':'X','34.0':'X'});
    if(typeof spouse==='string'){
      values['9.0']=spouse;
      values.partnerName=spouse;
    }else{
      const income=customers.find(c=>c.Id===spouse)?.MonthlyIncome;
      if(income!=null)values['75.0']=String(income);
    }
  }
  return {id,customerId:null,name,cif:'',part:1,saved:0,values};
}

export function updateProposal(row:Proposal,key:string,value:string,customer:Customer|undefined,customers:Customer[]) {
  if(row.form && row.form!=='BM11')return editReport(row,key,value,customer,customers);
  if(key==='bankRows')return {...row,values:editBankRows(row.values,value)};
  if(calculatedCell(key))return row;
  const values=key==='spouse' && customer?{...resetPartner('BM11',row.values,value),...linked(customer,customers,value)}
    :editBM11(row.values,key,value);
  if (key==='date' || key==='unit') {
    delete values['288.1'];
    Object.assign(values,submissionValues('BM11',values));
  }
  const name=row.customerId===null && key==='8.0'?value.trim() || 'Khách hàng mới':row.name;
  return {...row,name,values:calculateMoney(values,key)};
}
