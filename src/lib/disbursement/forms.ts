import type { Data } from './draft';

export const drawForms = [
  {id:'sale_contract', label:'Hợp đồng mua bán'},
  {id:'payment_request_sale', label:'Đề nghị thanh toán'},
  {id:'cam_ket', label:'Giấy cam kết không có tài khoản'},
  {id:'bang_ke', label:'Bảng kê bán hàng'},
];

export function drawTitle(data:Data){
  const id=data.selected[0];
  if(id==='payment_request_bang_ke') return 'Đề nghị thanh toán theo bảng kê';
  return drawForms.find(form=>form.id===id)?.label ?? 'Hồ sơ giải ngân';
}

export function drawParty(data:Data) {
  return data.selected[0]==='cam_ket' ? data.common.partyB : data.common.partyA;
}

export function drawPart(data:Data){
  return data.selected[0]==='cam_ket' || data.part>2 ? 0 : data.part;
}

export function attachments(id:string){
  if(id!=='sale_contract' && id!=='bang_ke') return [];
  return [{id:id==='sale_contract'?'payment_request_sale':'payment_request_bang_ke', label:'Kèm đề nghị thanh toán'},
    {id:'cam_ket',label:'Kèm giấy cam kết không có tài khoản'}];
}
