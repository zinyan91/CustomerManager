import { FileCode2 } from 'lucide-react';
import { useXmlViewer } from '../hooks/useXmlViewer';
import { Dialog, DialogContent, DialogTitle } from './ui/Dialog';
import { Button } from './ui/Button';

export function XmlViewer() {
  const viewer = useXmlViewer();
  const { title } = viewer;
  const choose = () => viewer.input.current?.click();
  return (
    <>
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
      <Button type="button" size="md" variant="outline" onClick={choose}>
        <FileCode2 size={16} />
        Mở XML
      </Button>
      <Dialog
        open={Boolean(viewer.report || viewer.busy || viewer.error)}
        onOpenChange={(open) => {
          if (!open) viewer.close();
        }}
      >
        <DialogContent size="full" aria-describedby={undefined} className="overflow-hidden sm:w-[880px]">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-4 pr-14">
            <DialogTitle className="mr-auto max-sm:w-full">{title}</DialogTitle>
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
          </div>
          {viewer.error && (
            <p role="alert" className="p-4 text-ink wrap-anywhere">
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
                className="mx-auto h-[72vh] w-full min-w-[680px] max-w-[820px] bg-white p-4"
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
        </DialogContent>
      </Dialog>
    </>
  );
}
