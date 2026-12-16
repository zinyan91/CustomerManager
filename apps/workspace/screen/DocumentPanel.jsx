import { useState } from "react";
import { X } from "lucide-react";
import { OfficialDocDetail as CrmDetail } from "../../../src/components/dispatch/OfficialDocDetail";
import { pdfFiles } from "./pdf";
export function OfficialDocDetail({ doc, onClose }) {
  if (!doc) return null;
  const pdfs = pdfFiles(doc.files);
  return pdfs.length ? (
    <Panel key={doc.id} doc={doc} pdfs={pdfs} close={onClose} />
  ) : (
    <CrmDetail doc={doc} onClose={onClose} />
  );
}
function Panel({ doc, pdfs, close }) {
  const [selected, select] = useState(pdfs[0]);
  const url = (index) =>
    "/api/attachment?" + new URLSearchParams({ doc: doc.id, index });
  return (
    <aside className="document-panel" aria-label="Chi tiết văn bản">
      <header>
        <strong>{doc.title}</strong>
        <button onClick={close} aria-label="Đóng chi tiết">
          <X size={19} />
        </button>
      </header>
      <p>
        {[doc.docNumber, doc.issuedDate?.split("-").reverse().join("/")]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <nav>
        {pdfs.map((f) => (
          <button
            aria-current={selected.index === f.index}
            key={f.index}
            onClick={() => select(f)}
          >
            {f.name}
          </button>
        ))}
        {doc.files.map((f, i) =>
          !pdfs.some((p) => p.index === i) && f.fileId ? (
            <a href={url(i)} key={i} download={f.name}>
              {f.name}
            </a>
          ) : null,
        )}
      </nav>
      <iframe
        title={selected.name}
        src={url(selected.index) + "#navpanes=0&view=FitH"}
      />
    </aside>
  );
}
