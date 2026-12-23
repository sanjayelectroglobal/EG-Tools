import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowLeft, ArrowUp, Download, FileText, Printer, Trash2, Upload } from "lucide-react";

let fileId = 1;

export default function MergePdfTool({ onBack }) {
  const [files, setFiles] = useState([]); // {id, name, bytes, pages}
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [outputName, setOutputName] = useState("merged-labels.pdf");
  const inputRef = useRef(null);

  const addFiles = async (fileList) => {
    const pdfs = [...fileList].filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (!pdfs.length) {
      setError("Please select valid PDF files.");
      return;
    }
    setError("");
    const added = [];
    for (const f of pdfs) {
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const doc = await PDFDocument.load(bytes);
        added.push({ id: fileId++, name: f.name, bytes, pages: doc.getPageCount() });
      } catch {
        setError(`Could not open "${f.name}". Make sure it is not password-protected.`);
      }
    }
    if (added.length) setFiles((cur) => [...cur, ...added]);
  };

  const moveFile = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= files.length) return;
    setFiles((cur) => {
      const next = [...cur];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeFile = (id) => setFiles((cur) => cur.filter((f) => f.id !== id));

  const buildMergedBytes = async () => {
    const out = await PDFDocument.create();
    for (const f of files) {
      const src = await PDFDocument.load(f.bytes);
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((p) => out.addPage(p));
    }
    return out.save();
  };

  const handleDownload = async () => {
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      const bytes = await buildMergedBytes();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = outputName.endsWith(".pdf") ? outputName : `${outputName}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Failed to merge PDFs. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handlePrint = async () => {
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      const bytes = await buildMergedBytes();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      };
    } catch {
      setError("Failed to prepare PDF for printing.");
    } finally {
      setBusy(false);
    }
  };

  const totalPages = files.reduce((sum, f) => sum + f.pages, 0);

  return (
    <div>
      <div className="tool-header">
        <div className="tool-header-left">
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div>
            <h1>Merge PDF</h1>
            <p>Combine multiple PDFs into one document, reorder files, and download or print.</p>
          </div>
        </div>
        {files.length > 0 && (
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-secondary" onClick={handlePrint} disabled={busy}>
              <Printer size={16} /> Print
            </button>
            <button className="btn btn-primary" onClick={handleDownload} disabled={busy}>
              <Download size={16} /> {busy ? "Merging..." : "Merge & Download"}
            </button>
          </div>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="panel">
        <div
          className={`dropzone ${dragging ? "dragging" : ""}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <div className="dropzone-icon">
            <Upload size={22} />
          </div>
          <p style={{ fontWeight: 600, marginBottom: 4 }}>Drop PDF files here or click to browse</p>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
            100% client-side — your files never leave your browser.
          </p>
        </div>

        {files.length > 0 && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20, flexWrap: "wrap", gap: 12 }}>
              <span style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
                {files.length} file{files.length > 1 ? "s" : ""} • {totalPages} total page{totalPages > 1 ? "s" : ""}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label htmlFor="merge-name" style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Output name:
                </label>
                <input
                  id="merge-name"
                  className="input"
                  style={{ width: 220, padding: "7px 11px" }}
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                />
              </div>
            </div>

            <div className="file-list">
              {files.map((f, idx) => (
                <div key={f.id} className="file-item">
                  <div className="file-meta">
                    <FileText size={18} style={{ color: "#818cf8", flexShrink: 0 }} />
                    <span className="file-name">{f.name}</span>
                    <span className="file-pages">({f.pages} {f.pages === 1 ? "page" : "pages"})</span>
                  </div>
                  <div className="file-actions">
                    <button className="btn btn-ghost" onClick={() => moveFile(idx, -1)} disabled={idx === 0} title="Move up">
                      <ArrowUp size={15} />
                    </button>
                    <button className="btn btn-ghost" onClick={() => moveFile(idx, 1)} disabled={idx === files.length - 1} title="Move down">
                      <ArrowDown size={15} />
                    </button>
                    <button className="btn btn-danger-ghost" onClick={() => removeFile(f.id)} title="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
