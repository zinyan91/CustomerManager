import { useState } from 'react';
import { ChartNoAxesCombined, Moon, Sun } from 'lucide-react';
import { previewDates, previewResults } from '../../lib/businessResult/previewResults';
import { BusinessResultTable } from './BusinessResultTable';
import { ResultCharts } from './BusinessResultChanges';

export function BusinessResultPreview() {
  const [date, setDate] = useState(previewDates[0]);

  const [dark, setDark] = useState(false);
  const { sheet, columns, metrics, weekTitle } = previewResults(date);
  return (
    <main className="sample-report font-app">
      <header className="sample-between">
        <div className="sample-row"><ChartNoAxesCombined size={24} /><h1>Kết quả kinh doanh</h1><small>Dữ liệu mẫu</small></div>
        <div className="sample-row">
          <label>Ngày chốt <select value={date} onChange={e => setDate(e.target.value)}>
            {previewDates.map(day => <option key={day} value={day}>{day.split('-').reverse().join('/')}</option>)}
          </select></label>
          <button aria-label="Đổi giao diện sáng tối" onClick={() => {
            document.documentElement.className = dark ? 'light' : 'dark';
            setDark(!dark);
          }}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
        </div>
      </header>
      <ResultCharts metrics={metrics} weekTitle={weekTitle} />
      <div className="sample-table">
        <BusinessResultTable sheet={sheet} displayColumns={columns} editing={false} allowRowVisibility={false} onEdit={() => {}} />
      </div>
    </main>
  );
}
