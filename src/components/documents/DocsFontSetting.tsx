import { setDocsFont, useDocsFont } from '../../hooks/useDocsFont';
import { docsFonts, type DocsFont } from '../../lib/docsFont';

export function DocsFontSetting() {
  const font=useDocsFont();
  return <label className="block text-xs font-semibold text-ink">
    Phông chữ biểu mẫu
    <select aria-label="Phông chữ biểu mẫu" value={font} className="mt-2 block w-full rounded-xl border border-line bg-surface px-3 py-2"
      onChange={e=>setDocsFont(e.target.value as DocsFont)}>
      {Object.entries(docsFonts).map(([key,name])=><option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}
