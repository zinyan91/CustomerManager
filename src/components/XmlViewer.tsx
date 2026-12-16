import { FileCode2 } from 'lucide-react';
import { useXmlViewer } from '../hooks/useXmlViewer';
import { Button } from './ui/Button';

export function XmlViewer() {
  const viewer = useXmlViewer();
  const { title } = viewer;
  const choose = () => viewer.input.current?.click();
  return (
    <section className="flex min-h-[65vh] flex-col overflow-hidden rounded-xl border border-line bg-panel text-ink">
      <input
        hidden
        type="file"
        accept=".xml"
        ref={viewer.input}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void viewer.open(file);
        }}
      />
      {viewer.report && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
          <h1 className="mr-auto text-lg font-semibold wrap-anywhere">{title}</h1>
          <Button size="md" variant="outline" onClick={choose}>
            Mở XML khác
          </Button>
          {viewer.html && (
            <>
              <Button size="md" variant="outline" disabled={viewer.busy} onClick={viewer.print}>
                In / Lưu PDF
              </Button>
              <Button size="md" disabled={viewer.busy} onClick={viewer.excel}>
                Xuất Excel
              </Button>
            </>
          )}
          <Button size="md" variant="ghost" onClick={viewer.close}>
            Đóng tệp
          </Button>
        </div>
      )}
      {!viewer.report && !viewer.busy && (
        <div className="m-auto flex flex-col items-center gap-4 p-6">
          <FileCode2 size={44} strokeWidth={1.5} className="text-accent" />
          <h1 className="text-xl font-semibold">Đọc XML</h1>
          <Button type="button" onClick={choose}>
            Mở XML
          </Button>
        </div>
      )}
      {viewer.error && (
        <p role="alert" className="p-4 text-center text-neg wrap-anywhere">
          {viewer.error}
        </p>
      )}
      {viewer.busy && (
        <p role="status" className="p-3 text-ink">
          Đang xử lý…
        </p>
      )}
      {viewer.html ? (
        <div className="overflow-auto bg-surface">
          <iframe
            title={title}
            sandbox=""
            srcDoc={viewer.html}
            className="mx-auto h-[calc(100dvh-13rem)] min-h-[440px] w-full min-w-[680px] max-w-[820px] bg-white p-4"
          />
        </div>
      ) : (
        viewer.report && (
          <div className="overflow-auto p-4 text-sm text-ink">
            <p className="mb-3">Chưa có mẫu xuất phù hợp với tệp XML này.</p>
            <table className="w-full table-fixed text-left">
              <thead>
                <tr>
                  <th>Trường XML</th>
                  <th>Giá trị</th>
                </tr>
              </thead>
              <tbody>
                {viewer.report.fields.map(([path, value], i) => (
                  <tr key={i} className="border-t border-line align-top wrap-anywhere">
                    <td className="py-2 pr-3">{path.split('/').join(' / ')}</td>
                    <td className="py-2">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </section>
  );
}
