import type {TemplateMap} from '../../types/appraisal';

export const tabs=[
  {id:1,title:'Khách hàng'},{id:2,title:'Đồng vay và bảo lãnh'},{id:3,title:'Quan hệ ngân hàng'},
  {id:6,title:'Nhu cầu tín dụng'},
  {id:7,title:'Sử dụng vốn'},{id:8,title:'Kinh doanh'},{id:9,title:'Tài sản bảo đảm'},
  {id:12,title:'Ngân hàng'},{id:14,title:'Phụ lục 2'}
];

export function tabIndex(part:number) {
  const target=part===4||part===5?6:part===10||part===11?9:part===13?12:part;
  return Math.max(0,tabs.findIndex(tab=>tab.id===target));
}

export function editableMap(map:TemplateMap) {
  return {...map,fields:map.fields.filter(f=>![4,10,11,13].includes(f.section))};
}
