export const folders = ['Tờ trình KHCN','Giấy đề nghị kiêm phương án','Thông báo gửi khách hàng'];
export const forms = [
  { id:'BM06', folder:0, title:'Tờ trình cấp tín dụng KHCN' },
  { id:'BM07', folder:0, title:'Tờ trình thay đổi điều kiện cấp tín dụng KHCN' },
  { id:'BM08', folder:0, title:'Tờ trình giải trình bổ sung thông tin KHCN' },
  { id:'BM09', folder:0, title:'Tờ trình chủ trương KHCN' },
  { id:'BM11', folder:1, title:'Giấy đề nghị kiêm phương án cấp tín dụng KHCN' },
  { id:'BM22', folder:2, title:'Thông báo đồng ý cấp tín dụng' },
  { id:'BM23', folder:2, title:'Thông báo từ chối cấp tín dụng' },
];

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim();

export function filterForms(query: string, folder?:number) {
  const term = normalize(query);
  return forms.filter(f => term ? normalize(f.id+' '+f.title+' '+folders[f.folder]).includes(term) : folder===undefined || f.folder===folder);
}
