import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Crop, Download, Printer, Upload } from "lucide-react";
import { CROP_PRESETS, cropPdfBytes, renderPdfPagePreview } from "../lib/pdfCrop";

const MIN_BOX = 5; // minimum 5% width/height

export default function LabelCropperTool({ onBack }) {
  const [file, setFile] = useState(null); // { name, bytes }
  const [crop, setCrop] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [presetId, setPresetId] = useState("full");
  const [mode, setMode] = useState("edit"); // "edit" | "result"
  const [croppedBytes, setCroppedBytes] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [draggingFile, setDraggingFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inputRef = useRef(null);
  const stageRef = useRef(null);
  const dragState = useRef(null);

  const handleFile = async (f) => {
    if (!f || (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name))) {
      setError("Please upload a valid PDF file.");
      return;
    }
    setError("");
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setFile({ name: f.name, bytes });
      setMode("edit");
      setCroppedBytes(null);
      setPageNum(1);
    } catch {
      setError("Could not read this PDF file.");
    }
  };

  // Render high-DPI preview of either original (edit mode) or cropped PDF (result mode)
  useEffect(() => {
    if (!file) return;
    const sourceBytes = mode === "result" && croppedBytes ? croppedBytes : file.bytes;
    let cancelled = false;
    (async () => {
      setBusy(true);
      try {
        const preview = await renderPdfPagePreview(sourceBytes, pageNum);
        if (!cancelled) {
          setPreviewUrl(preview.dataUrl);
          setNumPages(preview.numPages);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Failed to render PDF preview.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file, mode, croppedBytes, pageNum]);

  // Pointer drag handlers for 4 corners + 4 edges + move
  useEffect(() => {
    const onMove = (e) => {
      if (!dragState.current || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const dx = ((e.clientX - dragState.current.startX) / rect.width) * 100;
      const dy = ((e.clientY - dragState.current.startY) / rect.height) * 100;
      const init = dragState.current.init;
      const dragMode = dragState.current.mode;

      setPresetId("custom");
      setCrop(() => {
        let { top, right, bottom, left } = init;

        if (dragMode.includes("n")) top = Math.min(Math.max(0, init.top + dy), 100 - init.bottom - MIN_BOX);
        if (dragMode.includes("s")) bottom = Math.min(Math.max(0, init.bottom - dy), 100 - init.top - MIN_BOX);
        if (dragMode.includes("w")) left = Math.min(Math.max(0, init.left + dx), 100 - init.right - MIN_BOX);
        if (dragMode.includes("e")) right = Math.min(Math.max(0, init.right - dx), 100 - init.left - MIN_BOX);

        if (dragMode === "move") {
          const w = 100 - init.left - init.right;
          const h = 100 - init.top - init.bottom;
          left = Math.min(Math.max(0, init.left + dx), 100 - w);
          right = 100 - w - left;
          top = Math.min(Math.max(0, init.top + dy), 100 - h);
          bottom = 100 - h - top;
        }

        return {
          top: Math.round(top * 10) / 10,
          right: Math.round(right * 10) / 10,
          bottom: Math.round(bottom * 10) / 10,
          left: Math.round(left * 10) / 10,
        };
      });
    };

    const onUp = () => {
      dragState.current = null;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const startDrag = (dragMode, e) => {
    e.stopPropagation();
    e.preventDefault();
    dragState.current = {
      mode: dragMode,
      startX: e.clientX,
      startY: e.clientY,
      init: { ...crop },
    };
  };

  const selectPreset = (p) => {
    setPresetId(p.id);
    setCrop({ top: p.top, right: p.right, bottom: p.bottom, left: p.left });
  };

  const applyCrop = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const outBytes = await cropPdfBytes(file.bytes, crop);
      setCroppedBytes(outBytes);
      setMode("result");
    } catch {
      setError("Failed to crop PDF.");
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    if (!croppedBytes || !file) return;
    const blob = new Blob([croppedBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name.replace(/\.pdf$/i, "") + "-cropped.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrint = () => {
    if (!croppedBytes) return;
    const blob = new Blob([croppedBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    };
  };

  const handles = [
    { mode: "nw", style: { top: -6, left: -6, cursor: "nwse-resize" } },
    { mode: "ne", style: { top: -6, right: -6, cursor: "nesw-resize" } },
    { mode: "sw", style: { bottom: -6, left: -6, cursor: "nesw-resize" } },
    { mode: "se", style: { bottom: -6, right: -6, cursor: "nwse-resize" } },
    { mode: "n", style: { top: -5, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" } },
    { mode: "s", style: { bottom: -5, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" } },
    { mode: "w", style: { left: -5, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" } },
    { mode: "e", style: { right: -5, top: "50%", transform: "translateY(-50%)", cursor: "ew-resize" } },
  ];

  return (
    <div>
      <div className="tool-header">
        <div className="tool-header-left">
          <button className="btn btn-secondary" onClick={onBack}>
            <ArrowLeft size={16} /> Back
          </button>
          <div>
            <h1>Label Cropper</h1>
            <p>
              {mode === "edit"
                ? "Step 1: Drag the 4 corners on the label, then click Apply Crop."
                : "Step 2: Preview your cropped label (all pages) and Download or Print."}
            </p>
          </div>
        </div>
        {file && mode === "edit" && (
          <button className="btn btn-primary" onClick={applyCrop} disabled={busy}>
            <Check size={16} /> {busy ? "Cropping..." : "Apply Crop / Done"}
          </button>
        )}
        {file && mode === "result" && (
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-secondary" onClick={() => setMode("edit")} disabled={busy}>
              <Crop size={16} /> Adjust Crop
            </button>
            <button className="btn btn-secondary" onClick={handlePrint} disabled={busy}>
              <Printer size={16} /> Print
            </button>
            <button className="btn btn-primary" onClick={handleDownload} disabled={busy}>
              <Download size={16} /> Download Cropped PDF
            </button>
          </div>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      {!file ? (
        <div className="panel">
          <div
            className={`dropzone ${draggingFile ? "dragging" : ""}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingFile(true);
            }}
            onDragLeave={() => setDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingFile(false);
              handleFile(e.dataTransfer.files[0]);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(e) => {
                handleFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <div className="dropzone-icon">
              <Upload size={22} />
            </div>
            <p style={{ fontWeight: 600, marginBottom: 4 }}>Drop a shipping label PDF here or click to browse</p>
            <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Supports Amazon, Flipkart, Meesho, Shiprocket &amp; standard PDFs.
            </p>
          </div>
        </div>
      ) : (
        <div className="split-grid">
          <div className="panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <strong style={{ fontSize: "0.95rem" }}>
                {mode === "edit" ? "Quick Presets" : "Cropped Output"}
              </strong>
              <button
                className="btn btn-ghost"
                style={{ fontSize: "0.8rem" }}
                onClick={() => {
                  setFile(null);
                  setCroppedBytes(null);
                  setPreviewUrl("");
                  setMode("edit");
                }}
              >
                Change File
              </button>
            </div>

            {mode === "edit" ? (
              <>
                <div className="preset-grid">
                  {CROP_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      className={`preset-btn ${presetId === p.id ? "active" : ""}`}
                      onClick={() => selectPreset(p)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: 12 }}>
                  Drag any of the <strong>4 corners</strong> or edges on the label, then click <strong>Apply Crop / Done</strong>.
                </p>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: 18 }}>
                  <div>Top: {crop.top}%</div>
                  <div>Right: {crop.right}%</div>
                  <div>Bottom: {crop.bottom}%</div>
                  <div>Left: {crop.left}%</div>
                </div>

                <button className="btn btn-primary" style={{ width: "100%" }} onClick={applyCrop} disabled={busy}>
                  <Check size={16} /> {busy ? "Cropping..." : "Apply Crop / Done"}
                </button>
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <p style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
                  All <strong>{numPages}</strong> {numPages === 1 ? "page" : "pages"} cropped cleanly. Ready to download or print.
                </p>
                <button className="btn btn-primary" style={{ width: "100%" }} onClick={handleDownload} disabled={busy}>
                  <Download size={16} /> Download Cropped PDF
                </button>
                <button className="btn btn-secondary" style={{ width: "100%" }} onClick={handlePrint} disabled={busy}>
                  <Printer size={16} /> Print Cropped PDF
                </button>
                <button className="btn btn-ghost" style={{ width: "100%" }} onClick={() => setMode("edit")} disabled={busy}>
                  <Crop size={16} /> Adjust Crop
                </button>
              </div>
            )}
          </div>

          <div className="preview-box" style={{ overflow: "hidden" }}>
            {previewUrl ? (
              <>
                {mode === "edit" ? (
                  <div
                    ref={stageRef}
                    style={{
                      position: "relative",
                      display: "inline-block",
                      userSelect: "none",
                      touchAction: "none",
                    }}
                  >
                    <img
                      src={previewUrl}
                      alt="Label preview"
                      className="preview-img"
                      draggable={false}
                      style={{ display: "block" }}
                    />
                    <div
                      onPointerDown={(e) => startDrag("move", e)}
                      style={{
                        position: "absolute",
                        top: `${crop.top}%`,
                        right: `${crop.right}%`,
                        bottom: `${crop.bottom}%`,
                        left: `${crop.left}%`,
                        border: "2px solid #6366f1",
                        boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
                        cursor: "move",
                      }}
                    >
                      {handles.map((h) => (
                        <div
                          key={h.mode}
                          onPointerDown={(e) => startDrag(h.mode, e)}
                          style={{
                            position: "absolute",
                            width: 12,
                            height: 12,
                            borderRadius: 3,
                            background: "#fff",
                            border: "2px solid #6366f1",
                            ...h.style,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <img
                    src={previewUrl}
                    alt="Cropped label result"
                    className="preview-img"
                    draggable={false}
                  />
                )}

                {numPages > 1 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <button
                      className="btn btn-secondary"
                      disabled={pageNum <= 1}
                      onClick={() => setPageNum((p) => p - 1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                      Page {pageNum} of {numPages}
                    </span>
                    <button
                      className="btn btn-secondary"
                      disabled={pageNum >= numPages}
                      onClick={() => setPageNum((p) => p + 1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <span style={{ color: "var(--text-muted)" }}>{busy ? "Rendering sharp preview..." : "No preview"}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
