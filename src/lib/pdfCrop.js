import { PDFDocument } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export const CROP_PRESETS = [
  { id: "full", label: "Full Page (No Crop)", top: 0, right: 0, bottom: 0, left: 0 },
  { id: "flipkart", label: "Flipkart (Top Half)", top: 3, right: 3, bottom: 50, left: 3 },
  { id: "meesho", label: "Meesho (Top Label)", top: 2, right: 2, bottom: 48, left: 2 },
  { id: "amazon", label: "Amazon (Trim Margins)", top: 4, right: 4, bottom: 4, left: 4 },
];

/**
 * Crops every page of a PDF by percentage margins (0..45) from each edge.
 */
export async function cropPdfBytes(bytes, { top = 0, right = 0, bottom = 0, left = 0 }) {
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();

  for (const page of pages) {
    const { x, y, width, height } = page.getCropBox();
    const cropLeft = x + (width * left) / 100;
    const cropBottom = y + (height * bottom) / 100;
    const cropWidth = Math.max(20, width * (1 - (left + right) / 100));
    const cropHeight = Math.max(20, height * (1 - (top + bottom) / 100));

    page.setCropBox(cropLeft, cropBottom, cropWidth, cropHeight);
    page.setMediaBox(cropLeft, cropBottom, cropWidth, cropHeight);
  }

  return doc.save();
}

/**
 * Renders a single 1-indexed page of a PDF to a PNG data URL.
 */
export async function renderPdfPagePreview(bytes, pageNumber = 1) {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const clamped = Math.min(Math.max(1, pageNumber), pdf.numPages);
  const page = await pdf.getPage(clamped);
  const viewport = page.getViewport({ scale: 2.5 });

  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");

  await page.render({ canvasContext: ctx, viewport }).promise;
  return { dataUrl: canvas.toDataURL("image/png"), numPages: pdf.numPages };
}
