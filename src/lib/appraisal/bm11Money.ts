import type {FormValues} from '../../types/appraisal';

const sums=[
  [68,64,65,66,67],[75,71,72,73,74],[81,79,80],[84,82,83],
  [90,86,87,88,89],[95,91,92,93,94],[233,224,230]
];
const products=[[224,222,223],[230,228,229]];
const key=(n:number)=>n+'.0';
const computed=new Set([...sums,...products].map(([n])=>key(n)));
export const calculatedCell=(id:string)=>computed.has(id) || id==='261.0';
export const businessMoney=(id:string)=>/^(251\.[01]|(25[2-79]|26[01])\.0)$/.test(id);
export const quantityCell=(id:string)=>id==='223.0'||id==='229.0';
export const fundMoney=(id:string)=>/^(222|224|228|230|233)\.0$/.test(id);

function digits(value:string) {
  const compact=value.replace(/\s/g,'');
  return /^\d+$|^\d{1,3}([.,]\d{3})+$/.test(compact)?compact.replace(/[.,]/g,''):compact;
}

export function displayMoney(value:string) {
  const sign=value.startsWith('-')?'-':'';
  const number=digits(value.slice(sign.length));
  return /^\d+$/.test(number)?sign+number.replace(/\B(?=(\d{3})+(?!\d))/g,','):value;
}

export function sumMoney(items:string[]) {
  const amounts=items.map(digits).filter(Boolean);
  return amounts.length && amounts.every(n=>/^\d+$/.test(n))
      ? String(amounts.reduce((sum,n)=>sum+BigInt(n),0n)):'';
}

function multiply(price:string,quantity:string) {
  const unit=digits(price);
  const match=/^(\d+)(?:[.,](\d*))?$/.exec(quantity.trim());
  if (!match || !/^\d+$/.test(unit)) return '';
  const fraction=match[2]??'';
  const divisor=10n**BigInt(fraction.length);
  return String((BigInt(unit)*BigInt(match[1]+fraction)+divisor/2n)/divisor);
}

export function calculateMoney(values:FormValues,changed?:string) {
  const result={...values};
  if(changed==='251.0')result.capitalManual=values['251.0']?'yes':'';
  const equity=values['251.1']??'';
  const debt=values['255.0']??'';
  const previous=values['251.0'];
  if(changed!=='251.0' && previous && values.capitalManual===undefined)result.capitalManual='yes';
  if(!result.capitalManual && (equity || debt || previous)){
    result['251.0']=equity && debt?sumMoney([equity,debt]):'';
    result.capitalManual='';
  }
  const revenue=digits(values['259.0']??'');
  const cost=digits(values['260.0']??'');
  if(changed==='259.0' || changed==='260.0' || (revenue && cost)){
    result['261.0']=/^\d+$/.test(revenue) && /^\d+$/.test(cost)?String(BigInt(revenue)-BigInt(cost)):'';
  }
  const touched=new Set([changed]);
  for (const [total,price,quantity] of products) {
    const unit=values[key(price)]??'';
    const count=values[key(quantity)]??'';
    if (touched.has(key(price)) || touched.has(key(quantity)) || (unit && count)) {
      result[key(total)]=multiply(unit,count);
      touched.add(key(total));
    }
  }
  for (const [total,...fields] of sums) {
    const ids=fields.map(key);
    const amounts=ids.map(id=>digits(result[id]??'')).filter(Boolean);
    if (!amounts.length && !ids.some(id=>touched.has(id))) continue;
    result[key(total)]=sumMoney(amounts);
  }
  return result;
}
