import type { FormValues } from '../../types/appraisal';

export const unitField = (id:string) => ['BM11','BM22','BM23'].includes(id)?'2.0':'0.0';
export const notice = (id:string) => id==='BM22'||id==='BM23';
export const dateField = (id: string) => id==='BM11'?'288.1':notice(id)?'4.1':id === 'BM09' ? '0.2' : '1.0';

export function submissionValues(id: string, draft: FormValues): FormValues {
  const unit = draft.unit ?? 'TTKD Nguyễn Ảnh Thủ';
  const result: FormValues = { unit, [unitField(id)]: id==='BM09' ? unit.replace(/^TTKD\s+/i,'') : unit };
  if (!draft.date) return result;
  const [year,month,day] = draft.date.split('-');
  if (id !== 'BM09') result[dateField(id)] = (notice(id)||id==='BM11'?'ngày ':'Ngày ') + day + ' tháng ' + month + ' năm ' + year;
  else {
    const keys = ['0.2','0.3','0.4'];
    keys.forEach((key,i) => { result[key] = [day,month,year][i]; });
  }
  return result;
}
