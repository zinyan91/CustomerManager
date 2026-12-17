import type {Customer} from '../../types';
import type {FormValues} from '../../types/appraisal';
import {bm06Values,editBM06} from './bm06';
import {customerValues} from './customers';
import {partnerValues,resetPartner} from './partner';
import {dateField,submissionValues} from './submission';
import type {Proposal} from './proposal';

const identities:Record<string,Record<string,string>>={
  BM06:{8:'12.0',9:'13.0',11:'15.0',12:'16.0',29:'24.0',30:'25.0',21:'18.0',22:'18.1',23:'19.0',24:'19.1',26:'21.0',27:'22.0',39:'27.0',40:'28.0'},
  BM07:{8:'11.0',9:'12.0',21:'14.0',22:'14.1',23:'15.0',24:'15.1'},
  BM08:{8:'16.0',26:'22.0'},
  BM09:{8:'11.0',9:'33.0',21:'17.0',22:'19.0',23:'39.0',24:'41.0',26:'24.0',27:'46.0'}
};
export function reportIdentity(row:Proposal):FormValues{
  const v=row.values;
  if(!row.form || row.form==='BM11')return v;
  const result:FormValues={partner:v.partner};
  for(const [n,key] of Object.entries(identities[row.form]))result[n+'.0']=v[key];
  if(row.form==='BM06'){
    result['32.0']=v['30.1'];
    result['32.1']=v['30.0'];
  }
  if(row.form==='BM09'){
    result['32.0']=v['30.0'];
    result['32.1']=v['30.1'];
  }
  return result;
}
function names(form:string,v:FormValues,previous?:FormValues){
  const fields=identities[form];
  for(const [key,sources] of Object.entries(form==='BM06'?{'12.0':['103.0','1132.0'],'13.0':['145.0']}:form==='BM07'?{'11.0':['82.0'],'12.0':['124.0']}:{})){
    for(const dest of sources)if(previous?previous[dest]===previous[key]:!v[dest])v[dest]=v[key]??'';
  }
  if(fields[9])v.partnerName=v[fields[9]]??'';
}
export function createReport(form:string,id:string,customers:Customer[],customer?:Customer,name='',spouse?:string|number):Proposal{
  const fields=identities[form];
  const source=customer?.SpouseName && !customer.KhlqRelationship && !customer.MaritalStatus?{...customer,KhlqRelationship:'Vợ / Chồng'}:customer;
  const draft:FormValues=customer?{}:{[fields[8]]:name};
  if(!customer && fields[9] && spouse!==undefined){
    draft.spouse=typeof spouse==='number'?String(spouse):'manual';
    if(typeof spouse==='string')draft[fields[9]]=spouse;
    if(form==='BM06')draft['30.1']='X';
    if(form==='BM09')draft['30.0']='X';
  }
  const values=form==='BM06'?bm06Values(draft,source,customers):{
    ...customerValues(form,source),...partnerValues(form,draft,source,customers),...draft,...submissionValues(form,draft)};
  if(form==='BM09' && customer){
    if(customer.MaritalStatus==='Đã kết hôn')values['30.0']='X';
    if(customer.MaritalStatus==='Độc thân')values['30.1']='X';
    if(['Ly hôn','Góa','Goá'].includes(customer.MaritalStatus??''))values['30.2']='X';
    values['13.0']=customer.BirthDate?.match(/^\d{4}/)?.[0]??'';
  }
  names(form,values);
  return {form,id,customerId:customer?.Id??null,name:customer?.FullName??name,cif:customer?.CifKh??'',part:1,saved:0,values};
}
export function editReport(row:Proposal,key:string,value:string,customer:Customer|undefined,customers:Customer[]){
  const form=row.form!;
  const values=key==='spouse'?{...resetPartner(form,row.values,value),...partnerValues(form,{spouse:value},customer,customers)}:
    form==='BM06'?editBM06(row.values,key,value):{...row.values,[key]:value};
  if(form==='BM09' && value && /^30\.[012]$/.test(key)){
    for(const other of ['30.0','30.1','30.2'])if(other!==key)values[other]='';
  }
  if(key==='date'||key==='unit'){
    for(const k of form==='BM09'?['0.2','0.3','0.4']:[dateField(form)])delete values[k];
    Object.assign(values,submissionValues(form,values));
  }
  if(key==='spouse' && !customer && (form==='BM06'||form==='BM09')){
    const married=form==='BM06'?'30.1':'30.0';
    if(values.partner){
      for(const k of form==='BM06'?['30.0','31.0']:['30.1','30.2'])values[k]='';
      values[married]='X';
    }else values[married]='';
  }
  if(key==='loans' && form==='BM06')Object.assign(values,bm06Values(values));
  names(form,values,row.values);
  return {...row,values,name:row.customerId===null?values[identities[form][8]]?.trim()||'Khách hàng mới':row.name};
}
