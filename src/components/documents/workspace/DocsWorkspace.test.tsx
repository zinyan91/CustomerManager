// @vitest-environment jsdom
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {useDocumentDossierController} from '../../../hooks/useDocumentDossierController';
import {readFileSync} from 'node:fs';
import template from '../../../../apps/standalone/appraisal/BM11.json';
import DocsWorkspace from './DocsWorkspace';
import type {SyncedDossier} from '../../../lib/dossierStore';
const completed:import('../../../lib/completedDocuments').CompletedDocument[]=[];
vi.mock('../../../lib/completedDocuments',()=>({
  listCompleted:async()=>[...completed],
  saveCompleted:vi.fn(async info=>{
    const row={...info,completed_at:new Date().toISOString()};
    completed.push(row);
    return row;
  }),
  readCompleted:async()=>new Uint8Array([1])
}));
vi.mock('../../../lib/completionPdf',()=>({disbursementPdf:async()=>new Uint8Array([1]),dossierPdf:async()=>new Uint8Array([1])}));
const leases = new Map<string, SyncedDossier>();
vi.mock('../../../lib/dossierStore', async importOriginal => ({
  ...await importOriginal<typeof import('../../../lib/dossierStore')>(),
  dossierStore: (_owner: string, kind: string) => ({
    list: async () => [...leases.values()].filter(r => (r.template.startsWith('bm') ? 'vhtt' : r.template === 'construction' ? 'repair' : r.template === 'cc_danh_muc' ? 'card' : 'lease') === kind),
    write: async (row: SyncedDossier, remove: boolean) => {
      if (remove) { leases.delete(row.id); return; }
      const saved = {...row, saved: Date.now(), revision: row.revision + 1};
      leases.set(row.id, saved);
      return saved;
    }
  })
}));
import {proposalStore} from '../../../lib/appraisal/proposalStore';

vi.mock('../../../lib/disbursement/store',()=>({listDrafts:vi.fn(async()=>[]),saveDraft:vi.fn(),removeDraft:vi.fn()}));
vi.mock('../../../lib/disbursement/payees',()=>({readPayees:async()=>[]}));
vi.mock('../../../lib/api/collateralApi',()=>({fetchProposalAssets:async()=>[{Id:4,CustomerId:1,AssetType:'Nhà',NewAddress:'12 Đường A',AppraisedValue:3000000}]}));
vi.mock('../../../lib/api/customerClassificationApi',()=>({fetchCustomerClassificationAPI:async()=>new Map([[2,{HasDeposit:true}]])}));
vi.mock('../../../lib/api/depositManagementApi',()=>({fetchAssignedDepositCustomers:async()=>[{Id:3}]}));
vi.mock('../../../context/AuthContext',()=>({useAuth:()=>({user:{id:'one'},can:()=>true})}));
vi.mock('../../../lib/api/customerApi',()=>({saveCustomerAPI:vi.fn(),fetchCustomersStrictAPI:async()=>[
  {Id:1,CifKh:'001',FullName:'Lê An',KhlqRelationship:'Vợ',SpouseName:'Lê Bình',SpousePhone:'012345',MonthlyIncome:0},
  {Id:2,CifKh:'002',FullName:'Lê Tâm'},{Id:3,CifKh:'003',FullName:'Hà An'}
]}));
vi.mock('../../../hooks/useAppraisalTemplate',()=>({useAppraisalTemplate:(id:string)=>({file:{map:!id||id==='BM11'?template:JSON.parse(readFileSync('apps/standalone/appraisal/'+id+'.json','utf8'))}})}));
vi.mock('../../../lib/appraisal/exportForm',()=>({exportPdf:async()=>new Uint8Array([1])}));
vi.mock('../../ui/CustomerPicker',()=>({CustomerPicker:({onSelectCustomer,customers}:{onSelectCustomer:(id:number)=>void;customers:{Id:number}[]})=><button type="button" data-ids={customers.map(c=>c.Id).join(',')} onClick={()=>onSelectCustomer(1)}>Chọn An</button>}));

function Harness(){
  return <DocsWorkspace ctrl={useDocumentDossierController()}/>;
}
afterEach(()=>{completed.length=0;leases.clear();cleanup();localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
beforeEach(()=>{
  const data:Record<string,string>={};
  vi.stubGlobal('localStorage',Object.assign(data,{getItem:(k:string)=>data[k]??null,setItem:(k:string,v:string)=>{data[k]=v;},removeItem:(k:string)=>{delete data[k];},clear:vi.fn()}));
  vi.stubGlobal('scrollTo',vi.fn());
  vi.stubGlobal('confirm',()=>true);
  HTMLElement.prototype.scrollIntoView=vi.fn();
  URL.createObjectURL=()=> 'blob:test';
  URL.revokeObjectURL=vi.fn();
});
function chooseAppraisal() {
  fireEvent.click(screen.getByText('Tạo mới'));
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Thẩm định và phê duyệt'));
}
function chooseBM11() {
  chooseAppraisal();
  fireEvent.click(within(screen.getByRole("dialog")).getByText(/^BM11 ·/));
}

it('tạo, lưu đúng phần, mở lại sau tải trang, xem và xóa riêng từng BM11',async()=>{
  const click=(name:string)=>fireEvent.click(screen.getByText(name));
  const view=render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  click('Tạo mới');
  const picker=within(screen.getByRole('dialog'));
  fireEvent.click(picker.getByText('Hồ sơ giải ngân'));
  expect(picker.getByText('Hợp đồng mua bán')).toBeTruthy();
  fireEvent.click(picker.getByLabelText('Đóng'));
  expect(screen.queryByText(/BM11 · Giấy đề nghị/)).toBeNull();
  chooseBM11();expect((await screen.findByText('Chọn An')).getAttribute('data-ids')).toBe('1');click('Chọn An');
  const leave = vi.spyOn(window,'confirm').mockReturnValueOnce(false);
  click('Tổng quan');
  expect(leave).toHaveBeenCalledWith('Rời biểu mẫu và bỏ thay đổi chưa lưu?');
  leave.mockRestore();
  expect(screen.getAllByLabelText('Họ và tên').map(e=>(e as HTMLInputElement).value)).toEqual(['Lê An','Lê Bình']);
  expect(screen.getByDisplayValue('012345')).toBeTruthy();
  expect(screen.getByDisplayValue('0')).toBeTruthy();
  expect(screen.getAllByRole('tab')).toHaveLength(9);
  expect(screen.getAllByRole('tab').some(el=>/^\d/.test(el.textContent??''))).toBe(false);
  expect(screen.queryByLabelText('Ngày ký')).toBeNull();
  expect(screen.getByLabelText('Lương khách hàng').closest('table')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Lương khách hàng'),{target:{value:'800'}});
  fireEvent.keyDown(screen.getByRole('tab',{selected:true}),{key:'End'});
  expect(screen.getByRole('tab',{selected:true}).textContent).toBe('Phụ lục 2');
  fireEvent.keyDown(screen.getByRole('tab',{selected:true}),{key:'Home'});
  expect(screen.getByRole('tab',{selected:true}).textContent).toBe('Khách hàng');
  click('Quan hệ ngân hàng');
  expect(screen.queryByLabelText('TCTD 2 · Tên TCTD')).toBeNull();
  click('Thêm TCTD');
  fireEvent.change(screen.getByLabelText('TCTD 2 · Tên TCTD'),{target:{value:'ACB'}});
  fireEvent.change(screen.getByLabelText('TCTD 2 · Mức cấp (trđ)'),{target:{value:'1234'}});
  expect(screen.getByText('1,234')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Xóa TCTD 1'));
  expect((screen.getByLabelText('TCTD 1 · Tên TCTD') as HTMLInputElement).value).toBe('ACB');
  expect(screen.queryByLabelText('TCTD 2 · Tên TCTD')).toBeNull();
  click('Phần tiếp theo');
  expect(screen.getByRole('tab',{selected:true}).textContent).toContain('Nhu cầu tín dụng');
  const group=screen.getByRole('group',{name:'Hình thức cấp tín dụng'});
  fireEvent.click(within(group).getByLabelText('Khác'));
  expect((within(group).getByLabelText('Khác') as HTMLInputElement).checked).toBe(true);
  click('Sử dụng vốn');
  expect(screen.getByLabelText('Khoản 2 · Thành tiền').closest('table')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Khoản 2 · Đơn giá'),{target:{value:'1200000'}});
  fireEvent.change(screen.getByLabelText('Khoản 2 · Số lượng/Diện tích'),{target:{value:'1,5'}});
  expect(screen.getByDisplayValue('1,200,000')).toBeTruthy();
  expect(screen.getAllByDisplayValue('1,800,000')).toHaveLength(2);
  click('Kinh doanh');
  expect(screen.getByLabelText('Tên hộ kinh doanh/tổ chức').closest('table')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Doanh thu dự kiến'),{target:{value:'10000000'}});
  fireEvent.change(screen.getByLabelText('Chi phí SXKD dự kiến'),{target:{value:'12000000'}});
  expect(screen.getByDisplayValue('-2,000,000')).toBeTruthy();
  expect(screen.getByDisplayValue('10,000,000')).toBeTruthy();
  click('Tài sản bảo đảm');
  await screen.findByRole('option',{name:/12 Đường A/});
  fireEvent.change(screen.getByLabelText('Chọn TSBĐ từ CRM'),{target:{value:'4'}});
  expect(screen.getByDisplayValue('12 Đường A')).toBeTruthy();
  expect((screen.getByLabelText('Tên chủ sở hữu 1') as HTMLTextAreaElement).value).toBe('Lê An');
  click('Thêm tài sản');
  fireEvent.change(screen.getByLabelText('Giá trị thẩm định 2'),{target:{value:'10000'}});
  expect(screen.getByText('3,010,000')).toBeTruthy();
  const secured=screen.getAllByRole('radio',{name:'Đang bảo đảm'}) as HTMLInputElement[];
  const unsecured=screen.getAllByRole('radio',{name:'Không'}) as HTMLInputElement[];
  fireEvent.click(unsecured[0]);
  fireEvent.click(secured[0]);
  expect(unsecured[0].checked).toBe(false);
  fireEvent.click(screen.getAllByLabelText('Không')[1]);
  expect((screen.getAllByLabelText('Đang bảo đảm')[0] as HTMLInputElement).checked).toBe(true);
  click('Phần tiếp theo');
  expect(screen.getByText('Phần dành cho ngân hàng')).toBeTruthy();
  click('Phần tiếp theo');
  expect(screen.getByText('Phụ lục 2 · Danh mục hồ sơ')).toBeTruthy();
  click('Nhu cầu tín dụng');
  fireEvent.change(screen.getByLabelText('Tổng nguồn vốn sử dụng'),{target:{value:'500'}});
  click('Lưu');
  expect(proposalStore('two').list()).toHaveLength(0);
  view.unmount();
  render(<Harness/>);
  await screen.findByText('Nhu cầu tín dụng');
  fireEvent.click(screen.getByLabelText('Sửa'));
  expect(screen.getByDisplayValue('500')).toBeTruthy();
  click('Tổng quan');chooseBM11();expect((await screen.findByText('Chọn An')).getAttribute('data-ids')).toBe('1');click('Chọn An');click('Lưu');click('Tổng quan');
  await screen.findAllByLabelText('Sửa');
  const rows=screen.getAllByRole('row');
  expect(rows).toHaveLength(3);
  fireEvent.click(within(rows[1]).getByLabelText('Xóa'));
  fireEvent.click(screen.getByLabelText('Xem'));
  await screen.findByTitle('BM11 PDF');
  expect(screen.queryByText('Lưu')).toBeNull();
  click('Sửa');
  expect(screen.getByDisplayValue('500')).toBeTruthy();
  click('Khách hàng');
  expect(screen.getAllByDisplayValue('800')).toHaveLength(2);
  click('Sử dụng vốn');
  expect(screen.getAllByDisplayValue('1,800,000')).toHaveLength(2);
});

it.each(['solo','manual','linked'])('lưu và mở lại khách hàng chưa có CIF · %s',async mode=>{
  const view=render(<Harness/>);
  const click=(text:string)=>fireEvent.click(screen.getByText(text));
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  chooseBM11();click('Khách hàng mới');
  fireEvent.change(screen.getByLabelText('Họ và tên người vay'),{target:{value:'Minh Anh'}});
  if(mode!=='solo'){
    click('Có người hôn phối');
    if(mode==='linked'){click('Chọn từ danh sách KH');click('Chọn An');}
    else fireEvent.change(screen.getByLabelText('Họ và tên người hôn phối'),{target:{value:'Bảo'}});
  }
  click('Tạo biểu mẫu');
  expect(screen.queryByLabelText('Đơn vị trình')).toBeNull();
  expect(screen.getAllByLabelText('Họ và tên')).toHaveLength(mode==='solo'?1:2);
  fireEvent.change(screen.getByDisplayValue('Minh Anh'),{target:{value:'Minh Anh A'}});
  click('Lưu');
  expect(proposalStore('one').list()[0].customerId).toBeNull();
  view.unmount();render(<Harness/>);
  await screen.findByText('Minh Anh A');
  fireEvent.click(screen.getByLabelText('Sửa'));
  expect(screen.getByDisplayValue('Minh Anh A')).toBeTruthy();
  if(mode!=='solo')expect(screen.getByDisplayValue(mode==='linked'?'Lê An':'Bảo')).toBeTruthy();
});


it('lưu người vay kèm hôn phối, báo lỗi trùng và liên kết bản nháp khi thành công',async()=>{
  const {saveCustomerAPI}=await import('../../../lib/api/customerApi');
  const save=vi.mocked(saveCustomerAPI);
  save.mockRejectedValueOnce({message:'CIF đã tồn tại'}).mockResolvedValueOnce({Id:3,FullName:'MINH',CifKh:'0003',MaritalStatus:'Đã kết hôn'});
  render(<Harness/>);
  const click=(label:string)=>fireEvent.click(screen.getByText(label));
  const fill=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  chooseBM11();click('Khách hàng mới');
  fill('Họ và tên người vay','Minh');
  click('Có người hôn phối');
  fill('Họ và tên người hôn phối','Kim');
  click('Tạo biểu mẫu');
  click('Lưu');
  expect(save).not.toHaveBeenCalled();
  click('Lưu vào Danh sách KH');
  fill('CIF khách hàng','0001');
  click('Lưu khách hàng');
  await screen.findByText('CIF đã tồn tại');
  expect(proposalStore('one').list()[0].customerId).toBeNull();
  fill('CIF khách hàng','0003');
  click('Lưu khách hàng');
  await screen.findByText('Đã lưu vào Danh sách KH.');
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({FullName:'MINH',SpouseName:'KIM',KhlqRelationship:'Vợ / Chồng',CifKh:'0003'}));
  expect(proposalStore('one').list()).toMatchObject([{customerId:3,cif:'0003'}]);
  expect(screen.queryByText('Lưu vào Danh sách KH')).toBeNull();
});


it.each(['BM06','BM07','BM08','BM09'])('%s dùng trình soạn theo khách hàng và lưu đúng tab',async id=>{
  const view=render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  chooseAppraisal();
  fireEvent.click(screen.getByText(new RegExp('^'+id+' ·')));
  fireEvent.click(await screen.findByText('Chọn An'));
  expect(screen.getAllByDisplayValue('Lê An').length).toBeGreaterThan(0);
  if(id!=='BM08')expect(screen.getAllByDisplayValue('Lê Bình').length).toBeGreaterThan(0);
  const tabs=screen.getAllByRole('tab');
  for(const tab of tabs){
    fireEvent.click(tab);
    expect(screen.getByRole('tabpanel').querySelector('input,textarea,select'),tab.textContent??'').toBeTruthy();
  }
  fireEvent.click(screen.getByText('Lưu'));
  view.unmount();
  render(<Harness/>);
  fireEvent.click(await screen.findByLabelText('Sửa'));
  expect(screen.getByRole('tab',{selected:true}).textContent).toContain('Thẩm định');
  fireEvent.click(screen.getByText('Xem PDF'));
  await screen.findByTitle(id+' PDF');
});

it('BM06 gộp quan hệ vào khách hàng, nhập quá hạn theo dòng và chọn TCTD riêng từng người',async()=>{
  render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  chooseAppraisal();
  fireEvent.click(screen.getByText(/^BM06 ·/));
  fireEvent.click(await screen.findByText('Chọn An'));
  expect(screen.queryByRole('tab',{name:'Quan hệ ngân hàng'})).toBeNull();
  expect(screen.queryByLabelText('Số ngày đang quá hạn')).toBeNull();
  fireEvent.click(screen.getByLabelText('Đang quá hạn'));
  fireEvent.change(screen.getByLabelText('Số ngày đang quá hạn'),{target:{value:'6'}});
  fireEvent.click(screen.getByLabelText('Chưa đầy đủ và đúng hạn'));
  fireEvent.click(screen.getByLabelText('6–10 ngày'));
  fireEvent.change(screen.getByLabelText('Số kỳ 6–10 ngày'),{target:{value:'2'}});
  fireEvent.click(screen.getByRole('tab',{name:'CIC'}));
  const borrower=within(screen.getByRole('region',{name:'CIC người vay'}));
  const spouse=within(screen.getByRole('region',{name:'CIC người hôn phối'}));
  fireEvent.change(borrower.getByRole('combobox',{name:'TCTD 1'}),{target:{value:'ACB'}});
  fireEvent.change(spouse.getByRole('combobox',{name:'TCTD 1'}),{target:{value:'BIDV'}});
  fireEvent.change(borrower.getByLabelText('TCTD 1 · Ngắn hạn'),{target:{value:'12345'}});
  expect(borrower.getAllByDisplayValue('12,345')).toHaveLength(4);
  expect(borrower.getByDisplayValue('ACB')).toBeTruthy();
  expect(spouse.getByDisplayValue('BIDV')).toBeTruthy();
  expect(borrower.getAllByRole('combobox')).toHaveLength(1);
  fireEvent.click(borrower.getByText('Thêm TCTD'));
  fireEvent.change(borrower.getByLabelText('TCTD 2'),{target:{value:'VIB'}});
  fireEvent.click(borrower.getByText('Thêm TCTD'));
  expect(borrower.getAllByRole('combobox')).toHaveLength(3);
  fireEvent.click(borrower.getByLabelText('Xóa TCTD 1'));
  expect((borrower.getByLabelText('TCTD 1') as HTMLSelectElement).value).toBe('VIB');
  expect(spouse.getAllByRole('combobox')).toHaveLength(1);
  expect(spouse.getByDisplayValue('BIDV')).toBeTruthy();
  fireEvent.click(borrower.getByLabelText('Nợ bán VAMC'));
  expect(borrower.getByLabelText('Chi tiết Nợ bán VAMC')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab',{name:'Khách hàng'}));
  expect((screen.getByLabelText('Số ngày đang quá hạn') as HTMLInputElement).value).toBe('6');
  expect((screen.getByLabelText('Số kỳ 6–10 ngày') as HTMLInputElement).value).toBe('2');
});

it('mở bản nháp ở tab Quan hệ ngân hàng cũ tại tab Khách hàng và giữ nguyên dữ liệu',()=>{
  const store=proposalStore('one');
  const values={'73.0':'X','73.1':'6'};
  store.write({id:'old',form:'BM06',customerId:null,name:'An',cif:'',part:3,values,saved:0});
  expect(store.list()[0]).toMatchObject({part:1,values});
});

it('tạo và lưu cả bộ giải ngân, mở lại đúng tab, nhân bản độc lập',async()=>{
  const store=await import('../../../lib/disbursement/store');
  const rows:import('../../../lib/disbursement/draft').Draft[]=[];
  vi.mocked(store.listDrafts).mockImplementation(async()=>[...rows]);
  vi.mocked(store.saveDraft).mockImplementation(async row=>{
    const saved={...row,updated_at:new Date().toISOString(),revision:1};
    rows.push(saved);
    return saved;
  });
  const view=render(<Harness/>);
  const click=(name:string)=>fireEvent.click(screen.getByText(name));
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  click('Tạo mới');click('Hồ sơ giải ngân');click('Hợp đồng mua bán');
  click('Kèm đề nghị thanh toán');click('Kèm giấy cam kết không có tài khoản');
  fireEvent.click(await screen.findByText('Chọn An'));
  expect(screen.getByDisplayValue('Lê An')).toBeTruthy();
  click('Hàng hóa');click('Thêm mặt hàng');
  fireEvent.change(screen.getByLabelText('Tên hàng hóa 1'),{target:{value:'Xi măng'}});
  fireEvent.change(screen.getByLabelText('Số lượng 1'),{target:{value:'5'}});
  fireEvent.change(screen.getByLabelText('Đơn giá 1'),{target:{value:'85000'}});
  click('Thanh toán');
  fireEvent.change(screen.getByLabelText('Số tiền giải ngân (VNĐ)'),{target:{value:'400000'}});
  expect((screen.getByLabelText('Số tiền 1') as HTMLInputElement).value.replace(/\D/g,'')).toBe('25000');
  expect(screen.queryByText('Chứng từ')).toBeNull();
  expect(screen.queryByLabelText('Ngày thanh toán 1')).toBeNull();
  expect(screen.queryByLabelText('Nội dung 1')).toBeNull();
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  view.unmount();
  render(<Harness/>);
  fireEvent.click(await screen.findByLabelText('Sửa'));
  expect(screen.getByRole('tab',{selected:true}).textContent).toContain('Thanh toán');
  fireEvent.click(await screen.findByText('Nhân bản'));
  click('Hàng hóa');
  expect(screen.getByDisplayValue('Xi măng')).toBeTruthy();
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  expect(rows[0].id).not.toBe(rows[1].id);
  vi.mocked(store.listDrafts).mockResolvedValue([]);
});

it('lưu, xem, sửa và xóa hợp đồng cho thuê trên bảng chung', async () => {
  const view = render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  click('Tạo mới');click('Hồ sơ cho thuê');
  click('HĐ Thuê Mặt Bằng');
  fireEvent.click(await screen.findByText('Chọn An'));
  click('Điều khoản hợp đồng');
  fireEvent.change(screen.getAllByRole('textbox')[0], {target: {value: 'Đường Mai'}});
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  view.unmount();
  render(<Harness/>);
  const row = within((await screen.findByText('Lê An')).closest('tr')!);
  expect(row.getAllByRole('cell').slice(0,5).map(cell => cell.textContent))
    .toEqual(['1','001','Lê An','HĐ Thuê Mặt Bằng','Điều khoản hợp đồng']);
  expect(row.getAllByRole('button').map(b => b.textContent)).toEqual(['Hoàn thành','','','']);
  fireEvent.click(row.getByLabelText('Xem'));
  expect(screen.queryByText('Lưu')).toBeNull();
  click('Sửa');
  expect(screen.getByDisplayValue('Đường Mai')).toBeTruthy();
  click('Tổng quan');
  await screen.findByText('001');
  fireEvent.click(screen.getByLabelText('Xóa'));
  await screen.findByText('Chưa có biểu mẫu đang soạn');
});

it('hiển thị cả năm hợp đồng cùng các bản nháp khác theo thời điểm lưu', async () => {
  render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  chooseBM11();
  fireEvent.click(await screen.findByText('Chọn An'));
  click('Lưu');
  click('Tổng quan');
  const names = ['HĐ Thuê Đất','HĐ Thuê Phòng Trọ','HĐ Thuê Nhà Ở','HĐ Thuê Nhà Kho','HĐ Thuê Mặt Bằng'];
  for (const name of names) {
    click('Tạo mới');click('Hồ sơ cho thuê');
    fireEvent.click(within(screen.getByRole('dialog')).getByText(name));
    click('Điều khoản hợp đồng');
    click('Lưu');
    await screen.findByText(/Đã lưu/);
    click('Tổng quan');
    await within(screen.getByRole('table')).findByText(name);
  }
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows).toHaveLength(6);
  expect(rows.slice(0,5).map(r => r.children[3].textContent)).toEqual(names.reverse());
  expect(screen.queryByLabelText('Lọc loại hồ sơ')).toBeNull();
});

it('dùng chung dữ liệu sửa chữa nhà, lưu lựa chọn chứng từ và mở lại đúng phần', async () => {
  const page = render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  click('Tạo mới');click('Hồ sơ sửa chữa nhà');
  click('Tạo hồ sơ sửa chữa nhà');
  fireEvent.click(await screen.findByText('Chọn An'));
  fireEvent.change(screen.getByLabelText('Tổng giá trị (VNĐ)'), {target:{value:'3000000'}});
  click('Hợp đồng thi công');
  fireEvent.change(screen.getAllByRole('textbox')[0], {target:{value:'Đường Hoa'}});
  click('Chứng từ');
  expect(screen.getByText('HĐ Thi Công Nhà Ở')).toBeTruthy();
  click('Đề nghị thanh toán');
  expect(screen.getByText('Đề Nghị TT (Thi Công)')).toBeTruthy();
  click('Giấy cam kết');
  expect(screen.getByText('Giấy Cam Kết')).toBeTruthy();
  click('Kèm giấy cam kết');
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  page.unmount();
  render(<Harness/>);
  const row = within((await screen.findByText('001')).closest('tr')!);
  expect(row.getByText('Hồ sơ sửa chữa nhà')).toBeTruthy();
  expect(row.getByText('Chứng từ')).toBeTruthy();
  fireEvent.click(row.getByLabelText('Xem'));
  expect(screen.queryByText('Giấy cam kết')).toBeNull();
  expect(screen.queryByText('Lưu')).toBeNull();
  click('Sửa');
  expect(screen.getByRole('tab',{selected:true}).textContent).toContain('Chứng từ');
  fireEvent.click(screen.getByRole('tab',{name:'Hợp đồng thi công'}));
  expect(screen.getByDisplayValue('Đường Hoa')).toBeTruthy();
  click('Thông tin và thanh toán');
  expect((screen.getByLabelText('Tổng giá trị (VNĐ)') as HTMLInputElement).value.replace(/\D/g,'')).toBe('3000000');
  click('Tổng quan');
  fireEvent.click(await screen.findByLabelText('Xóa'));
  await screen.findByText('Chưa có biểu mẫu đang soạn');
});

it('lưu bộ thẻ theo chủ thẻ CRM, xem bốn mẫu và mở lại đúng phần', async () => {
  const page = render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  click('Tạo mới');click('Thẻ tín dụng');
  click('Tạo hồ sơ thẻ tín dụng');
  fireEvent.click(await screen.findByText('Chọn An'));
  click('Thẻ và chính sách');
  fireEvent.change(screen.getByLabelText('Hạn mức đề xuất (VNĐ)'), {target:{value:'45,000,000'}});
  click('Cán bộ và đơn vị');
  fireEvent.change(screen.getByLabelText('Đơn vị kinh doanh (TTKD)'), {target:{value:'TTKD TEST'}});
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  page.unmount();
  render(<Harness/>);
  const row = within((await screen.findByText('001')).closest('tr')!);
  expect([...leases.values()][0].specific.customerId).toBe(1);
  expect(row.getByText('Lê An')).toBeTruthy();
  expect(row.getByText('Hồ sơ thẻ tín dụng')).toBeTruthy();
  expect(row.getByText('Cán bộ và đơn vị')).toBeTruthy();
  fireEvent.click(row.getByLabelText('Xem'));
  expect(screen.queryByText('Lưu')).toBeNull();
  for (const name of ['Danh mục hồ sơ và điều kiện','Tờ trình cấp hạn mức thẻ','Phiếu yêu cầu phát hành thẻ','Hướng dẫn điền Phiếu yêu cầu']) {
    fireEvent.click(screen.getByRole('button',{name}));
    expect(screen.getByRole('heading',{name})).toBeTruthy();
  }
  click('Sửa');
  expect(screen.getByDisplayValue('TTKD TEST')).toBeTruthy();
  click('Thẻ và chính sách');
  expect(screen.getByDisplayValue('45,000,000')).toBeTruthy();
  click('Chứng từ');
  expect(screen.getByRole('heading',{name:'Hướng dẫn điền Phiếu yêu cầu'})).toBeTruthy();
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  click('Tổng quan');
  await screen.findByText('Chứng từ');
  fireEvent.click(screen.getByLabelText('Xóa'));
  await screen.findByText('Chưa có biểu mẫu đang soạn');
});

it('giữ bản nháp thẻ nhập CIF thủ công trên Tổng quan', async () => {
  render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  click('Tạo mới');click('Thẻ tín dụng');
  click('Tạo hồ sơ thẻ tín dụng');
  fireEvent.change(screen.getByLabelText('Mã CIF / Customer ID'), {target:{value:'00999'}});
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  click('Tổng quan');
  await screen.findByText('00999');
});

it.each(['BM01','BM02','BM07','BM09','BM11','BM14'])('lưu và mở lại %s của Vận hành tập trung', async code => {
  const view = render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  fireEvent.click(screen.getByText('Tạo mới'));
  fireEvent.click(screen.getByText('Vận hành tập trung'));
  const button = screen.getByText(new RegExp('^'+code+' -'));
  const label = button.textContent!;
  fireEvent.click(button);
  if (code === 'BM09') fireEvent.click(await screen.findByText('Chọn An'));
  if (code === 'BM14') {
    fireEvent.change(screen.getByLabelText('Số HĐTD khoản 1'), { target: { value: 'HD-A' } });
    fireEvent.click(screen.getByText('Thêm khoản vay'));
    fireEvent.click(screen.getByText('Thêm khoản vay'));
    fireEvent.change(screen.getByLabelText('Số HĐTD khoản 3'), { target: { value: 'HD-C' } });
    fireEvent.click(screen.getByLabelText('Xóa khoản vay 2'));
  }
  fireEvent.click(screen.getByText('Lưu'));
  await screen.findByText(/Đã lưu/);
  view.unmount();
  render(<Harness/>);
  const row = within((await screen.findByText(label)).closest('tr')!);
  if (code === 'BM09') expect(row.getByText('Lê An')).toBeTruthy();
  fireEvent.click(row.getByLabelText('Xem'));
  expect(screen.getByText('Tải Word (.docx)')).toBeTruthy();
  expect(screen.getByText('In / Xuất PDF')).toBeTruthy();
  fireEvent.click(screen.getByText('Sửa'));
  expect(screen.getByText('Lưu')).toBeTruthy();
  if (code === 'BM14') {
    expect(screen.getByDisplayValue('HD-A')).toBeTruthy();
    expect(screen.getByDisplayValue('HD-C')).toBe(screen.getByLabelText('Số HĐTD khoản 2'));
    fireEvent.click(screen.getByLabelText('Xóa khoản vay 1'));
    expect(screen.getByDisplayValue('HD-C')).toBe(screen.getByLabelText('Số HĐTD khoản 1'));
    expect(screen.getByLabelText('Xóa khoản vay 1').hasAttribute('disabled')).toBe(true);
  }
});

it('hoàn thành lưu một PDF và đưa bản đã lưu ra khỏi Tổng quan',async()=>{
  const view=render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  expect(within(screen.getByRole('navigation')).getAllByRole('button')).toHaveLength(2);
  const click=(name:string)=>fireEvent.click(screen.getByText(name));
  click('Tạo mới');click('Hồ sơ cho thuê');click('HĐ Thuê Mặt Bằng');
  fireEvent.click(await screen.findByText('Chọn An'));
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  click('Tổng quan');
  const action=await screen.findByText('Hoàn thành');
  const {saveCompleted}=await import('../../../lib/completedDocuments');
  vi.mocked(saveCompleted).mockRejectedValueOnce(Error('Lỗi lưu PDF'));
  fireEvent.click(action);
  await screen.findByText('Lỗi lưu PDF');
  expect(completed).toHaveLength(0);
  click('Hoàn thành');
  await screen.findByText('Tải PDF');
  expect(completed).toHaveLength(1);
  expect(completed[0].customer).toBe('Lê An');
  view.unmount();
  render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  click('Đã hoàn thành');
  await screen.findByText('Tải PDF');
});

it.each([
  ['Giấy cam kết không có tài khoản','cam_ket'],
  ['Đề nghị thanh toán','payment_request_sale'],
  ['Bảng kê bán hàng','bang_ke'],
  ['Hợp đồng mua bán','sale_contract']
])('tạo riêng %s và lưu đúng một mẫu',async(label,id)=>{
  const store=await import('../../../lib/disbursement/store');
  vi.mocked(store.saveDraft).mockImplementationOnce(async row=>({...row,revision:1,updated_at:new Date().toISOString()}));
  render(<Harness/>);
  await screen.findByText('Chưa có biểu mẫu đang soạn');
  const click=(text:string)=>fireEvent.click(screen.getByText(text));
  click('Tạo mới');click('Hồ sơ giải ngân');click(label);
  expect(screen.queryByText('Chứng từ')).toBeNull();
  expect(!!screen.queryByText('Xuất Excel')).toBe(id==='bang_ke');
  if(id==='cam_ket'){
    expect(screen.queryByText('Bên mua')).toBeNull();
    expect(screen.queryByText('Hàng hóa')).toBeNull();
    expect(screen.queryByText('Thanh toán')).toBeNull();
    expect(screen.getByText('Bên cam kết')).toBeTruthy();
  }
  if(id==='sale_contract')expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  click('Lưu');
  await screen.findByText(/Đã lưu/);
  expect(vi.mocked(store.saveDraft).mock.calls.at(-1)?.[0].payload.selected).toEqual([id]);
});
