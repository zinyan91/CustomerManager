import { printFelixPdf, useFileUrl, type useFelixFiles } from '../../hooks/useFelixFiles';
import type { FelixFile } from '../../lib/ai/exports/pageFile';
import { Button } from '../ui/Button';

function Download({ file }: {file: FelixFile}) {
  const url = useFileUrl(file);
  if (!url) return null;
  return <div className="space-y-2">
    {file.blob.type === 'image/png' && <a href={url} target="_blank" rel="noopener noreferrer">
      <img className="max-h-72 w-full object-contain" alt={file.filename} src={url} />
    </a>}
    <a download={file.filename} href={url} className="block break-all font-semibold text-accent underline">Tải {file.filename}</a>
    {file.print && <Button size="sm" onClick={() => printFelixPdf(url)}>In tài liệu</Button>}
    {file.blob.type === 'application/pdf' && <a href={url} target="_blank" rel="noopener noreferrer"
      className="inline-block text-accent underline">Mở bản in PDF</a>}
  </div>;
}

export function AiExportFiles({ state }: { state: ReturnType<typeof useFelixFiles> }) {
  return <section data-felix-files="" className="space-y-2 rounded-lg border border-line bg-surface p-3 text-sm">
    {state.files.map(file => <Download key={file.filename} file={file} />)}
    {state.commands.map((command,i) => <Button key={i} size="sm" onClick={() => state.run(command)}>{command.label}</Button>)}
    {state.error && <p role="alert" className="text-neg">{state.error}</p>}
  </section>;
}
