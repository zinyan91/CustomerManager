import type {FormValues} from '../../types/appraisal';

export type Line={text:string; checked?:boolean; amount?:string; bold?:boolean; italic?:boolean; red?:boolean; center?:boolean; paired?:Line};
export type Row={cells:Line[][]; min:number; heading?:boolean};
export const criterion=124;



export function peopleRows(v:FormValues,solo:boolean){
  const rows:Row[]=[];
  const value=(id:number|string)=>v[typeof id==='number'?id+'.0':id]??'';
  const option=(text:string,id:string):Line=>({text,checked:!!value(id)});
  const pair=(a:Line,b:Line)=>({...a,paired:b});
  let people=solo?1:2;
  function add(title:string,min:number,data:(person:number)=>Line[]){
    rows.push({min,cells:[title.split('\n').map(text=>({text})),...Array.from({length:people},(_,i)=>data(i))]});
  }
  function simple(title:string,n:number,min=24,style:Partial<Line>={}){
    add(title,min,i=>[{text:value(n+i),...style}]);
  }
  function gender(n:number){
    add('Giới tính',24,i=>[pair(option('Nam',(n+i)+'.0'),option('Nữ',(n+i)+'.1'))]);
  }
  function marriage(n:number){
    add('Tình trạng hôn nhân',42,i=>{
      const id=n===32 && i?34:n+i;
      return [pair(option('Đã lập gia đình',id+'.0'),option('Chưa kết hôn',id+'.1')),option('Ly hôn/góa',id===32?'33.0':id+'.2')];
    });
  }
  function money(title:string,labels:string[],first:number,second:number,income=false){
    add(title,0,i=>{
      const lines:Line[]=labels.map((label,j)=>{
        const amount=value((i?second:first)+j).trim();
        return amount?{text:label+': '+amount+' đồng'}:{text:label+': ',amount:''};
      });
      if(income){
        const id=i?77:70;
        lines.push({text:'Hình thức nhận thu nhập:'},pair(option('Tiền mặt',id+'.0'),option('Chuyển khoản',id+'.1')));
      }
      return lines;
    });
  }
  rows.push({min:25,cells:['Tiêu chí','Khách hàng','Vợ/chồng của khách hàng'].slice(0,people+1).map(text=>[{text,bold:true,center:true}])});
  simple('Họ và tên',8,26,{bold:true,red:true,center:true,italic:true});
  simple('Ngày sinh',11,26,{center:true});
  gender(14);
  simple('Quốc tịch',17,26,{center:true});
  add('CCCD/Hộ chiếu',42,i=>[{text:'Số: '+value(i?23:21),center:true},{text:'Ngày cấp '+value(i?24:22),center:true}]);
  simple('Địa chỉ thường trú/tạm trú',26,43,{italic:true});
  simple('Địa chỉ nơi ở hiện tại',29,43,{italic:true});
  marriage(32);
  simple('Điện thoại cố định',36,26,{bold:true,center:true});
  simple('Điện thoại di động',39,26,{bold:true,center:true});
  simple('Email',42,26,{center:true});
  add('Nghề nghiệp',26,i=>i?[{text:value(46)}]:[{...option('CBNV','45.0'),paired:pair(option('Tự doanh','45.1'),option('Khác','45.2'))}]);
  simple('Tên cơ quan làm việc/\nCơ sở kinh doanh',48,44);
  add('Địa chỉ cơ quan làm việc/\nCơ sở kinh doanh',48,i=>[{text:value(i?56:52)}]);
  simple('Điện thoại cơ quan/cơ sở kinh doanh',58,42);
  simple('Vị trí công việc',61,26,{center:true});
  money('Thu nhập hàng tháng',['Lương','Kinh doanh','Cho thuê tài sản','Khác','Tổng cộng'],64,71,true);
  money('Chi phí hàng tháng',['Sinh hoạt','Nợ phải trả','Tổng cộng'],79,82);
  money('Tài sản đang sở hữu',['Bất động sản','Động sản','Tiền gửi','Tài sản khác','Tổng cộng'],86,91);
  people=2;
  rows.push({min:22,heading:true,cells:[[{text:'II.     THÔNG TIN BÊN ĐỒNG KÝ VAY/ĐỒNG TRẢ NỢ/BẢO LÃNH',bold:true}]]});
  simple('Họ và tên',98);
  simple('Ngày sinh',101);
  gender(104);
  simple('Quốc tịch',107);
  add('CCCD/Hộ chiếu',42,i=>[{text:'Số: '+value(111+i)},{text:'Ngày cấp '+value((111+i)+'.1')}]);
  simple('Địa chỉ thường trú',114,42);
  simple('Địa chỉ nơi ở hiện tại',117,42);
  marriage(120);
  simple('Điện thoại',123);
  simple('Email',126);
  simple('Thu nhập hàng tháng',129,32);
  return rows;
}


