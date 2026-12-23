import { ArrowRight, Crop, FileStack, QrCode } from "lucide-react";

const TOOLS = [
  {
    id: "cropper",
    title: "Label Cropper",
    description:
      "Crop marketplace shipping labels (Amazon, Flipkart, Meesho, Shiprocket) with 4-corner drag or presets.",
    icon: Crop,
    badge: "Client-side",
    colorClass: "card-coral",
  },
  {
    id: "merge",
    title: "Merge PDF",
    description:
      "Combine multiple shipping label PDFs into one file, reorder files, and download or print instantly.",
    icon: FileStack,
    badge: "Client-side",
    colorClass: "card-lime",
  },
  {
    id: "branding",
    title: "Label Branding (QR + Logo)",
    description:
      "Stamp your ElectroGlobal logo, QR code, and store name onto every shipping label.",
    icon: QrCode,
    badge: "Existing Tool",
    colorClass: "card-lavender",
  },
];

export default function Dashboard({ searchQuery = "", onSelectTool }) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? TOOLS.filter(
        (t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      )
    : TOOLS;

  return (
    <div>
      <div className="tools-grid">
        {filtered.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              className={`tool-card ${tool.colorClass}`}
              onClick={() => onSelectTool(tool.id)}
            >
              <div className="tool-icon">
                <Icon size={24} />
              </div>
              <h2>{tool.title}</h2>
              <p>{tool.description}</p>
              <div className="tool-footer">
                <span>Open Tool</span>
                <ArrowRight size={16} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
