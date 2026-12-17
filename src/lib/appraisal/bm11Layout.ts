import {bankAmount} from './bm11Banks';
import {businessMoney,displayMoney,fundMoney} from './bm11Money';
import type { FormField, FormValues } from '../../types/appraisal';

export const amountField=/^(6[4-8]|7[1-5]|79|8[0-4]|8[6-9]|9[0-5])\.0$/;

const rows: [number,number,number,number,string?][] = [
  [8,9,191,24], [11,12,217,24], [17,18,269,24],
  [21,23,296,18,'Số: '], [22,24,316,18,'Ngày cấp '],
  [26,27,337,48], [29,30,387,48], [36,37,483,26], [39,40,511,26],
  [42,43,539,26], [48,49,595,48], [52,56,645,58], [58,59,74,49], [61,62,126,33],
];

export function applicantFields(fields:FormField[], solo:boolean) {
  return fields.map(field=>{
    if (field.id==='2.0') return {...field,x:58,y:121,width:507,
      cell:{height:20,heading:true,center:true,bold:true,caption:'Kính gửi: NGÂN HÀNG TMCP VIỆT NAM THƯƠNG TÍN – '}};
    if(field.page===1 && field.check){
      const partner=['15','34'].includes(field.id.split('.')[0]);
      const left=partner?373.8:181.6;
      const middle=solo?373.8:partner?469.9:277.7;
      const pos:Record<string,[number,number]>={
        '14.0':[middle-61,255],'14.1':[middle+31,255],'15.0':[middle-61,255],'15.1':[middle+31,255],
        '32.0':[left+6,450],'32.1':[left+99,450],'33.0':[left+6,468],
        '34.0':[left+6,450],'34.1':[left+99,450],'34.2':[left+6,468],
        '45.0':[left+6,580],'45.1':[left+61,580],'45.2':[left+131,580]
      };
      const point=pos[field.id];
      if(point)return {...field,x:point[0]-2,y:point[1]-5,box:[2,2,6,6] as [number,number,number,number]};
    }
    const n=Number(field.id);
    if (amountField.test(field.id)) return {...field,erase:0,cell:{height:13,leader:true}};
    if(n>=269 && n<=272 && field.section===9)return {...field,y:639,cell:{height:40}};
    const row=rows.find(([a,b])=>a===n || b===n);
    if (!row) return field;
    const [,partner,y,height,caption]=row;
    const first=field.page===1;
    const x=first?(n===partner?379:187):(n===partner?355:139);
    const width=first?(solo?373:181):(solo?421:205);
    return {...field,x,y,width,cell:{height,caption,
      center:n<=24 || n===61,red:n===8 || n===9,
      bold:[8,9,36,39,42].includes(n),italic:[8,26,27,29].includes(n)}};
  });
}

export function applicantOutput(values:FormValues) {
  const result={...values};
  if(!values['200.0'] && !values['201.0'])result['199.0']='X';
  for (const key of ['8.0','9.0']) if (values[key]) result[key]=values[key].toUpperCase();
  for (const key of ['21.0','23.0']) {
    const digits=values[key]?.replace(/\s/g,'');
    if (/^\d{12}$/.test(digits)) result[key]=digits.replace(/(.{4})(.{4})(.{4})/,'$1 $2 $3');
  }
  for (const key of Object.keys(values)) {
    if (amountField.test(key) || fundMoney(key) || bankAmount(key) || businessMoney(key)) {
      result[key]=displayMoney(values[key]);
    }
  }
  return result;
}
