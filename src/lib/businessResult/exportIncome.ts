import { A4_LANDSCAPE_PX, renderHtmlToPngBlob } from '../htmlToPng';
import { escapeXml } from '../ooxml';
import { pageFile } from '../ai/exports/pageFile';
import { downloadBlob } from '../download';
import type { IncomeReport } from '../../types/businessResult';
import { incomeSeries } from './incomeSeries';

const styles = `
.rate-sheet-root { font: 14px Arial; color:#142743 }
h1 { font-size:22px; margin:0 0 6px }
section { margin-top:20px; border:1px solid #cbd5e1; padding:14px; border-radius:10px }
header,main,footer,article { display:flex; gap:12px }
header { font-weight:bold; gap:30px }
main { margin-top:12px; height:190px; position:relative }
article,footer b { flex:1; justify-content:center; gap:3px }
div.bar { width:36%; position:relative }
span { position:absolute; width:100%; text-align:center; font-size:11px; font-weight:bold }
footer { text-align:center; margin-top:6px }
`;
const number = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const amount = (v:number|null) => v == null ? '—' : number.format(v/1e6);

export function incomePage(report: IncomeReport) {
  const { months, total } = incomeSeries(report);
  const groups = [
    [['income','Thu hoạt động','#2265bc'],['cost','Chi hoạt động','#bc5710']],
    [['gross','LN trước dự phòng','#526a85'],['profit','LN trước thuế','#00785f']],
  ] as const;
  return '<h1>Thu nhập và chi phí · ' + report.day.split('-').reverse().join('/') + '</h1>' +
    escapeXml(report.unit) + ' · Triệu đồng' + groups.map(group => {
      const values = months.flatMap(m => group.map(([key]) => m[key] ?? 0));
      const high = Math.max(0,...values);
      const scale = 150 / (high - Math.min(0,...values) || 1);
      const zero = 20 + high * scale;
      const legend = group.map(([key,label,color]) =>
        '<b style="color:'+color+'">'+label+' · '+amount(total[key])+'</b>').join('');
      const bars = months.map(m => '<article>'+group.map(([key,,color]) => {
        const v = m[key];
        if (v == null) return '<div class="bar"></div>';
        const h = Math.abs(v)*scale;
        return '<div class="bar" style="background:'+color+';height:'+h+'px;top:'+(zero-Math.max(0,v)*scale)+
          'px"><span style="color:'+color+';top:'+(v<0?h+2:-15)+'px">'+Math.round(v/1e6)+'</span></div>';
      }).join('')+'</article>').join('');
      return '<section><header>'+legend+(group[0][0]==='gross'?'<b>Dự phòng · '+amount(total.provision)+'</b>':'')+
        '</header><main><i style="position:absolute;width:100%;border-top:1px solid #64748b;top:'+zero+'px"></i>'+bars+
        '</main><footer>'+months.map(m=>'<b>'+m.month+'</b>').join('')+'</footer></section>';
    }).join('');
}

export async function exportIncome(reports: IncomeReport[], format: 'png'|'pdf') {
  async function* pages() {
    for (const report of reports) yield renderHtmlToPngBlob({styles,bodyHtml:incomePage(report),page:A4_LANDSCAPE_PX});
  }
  const file = await pageFile('Thu_chi_bieu_do_'+reports[0].day,format,pages(),true);
  downloadBlob(file.blob,file.filename);
}
