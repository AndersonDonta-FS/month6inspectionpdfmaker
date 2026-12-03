import type { ChecklistItem, ChecklistPhoto } from "./checklist-parser";
import { printTheme } from "./pdf-theme";
import type { jsPDF } from "jspdf";

const PHOTO_CELL_WIDTH = 128;
const PHOTO_PADDING = 6;
const PHOTO_GAP = 6;
const PHOTO_MAX_HEIGHT = 86;

interface PhotoBox {
  readonly width: number;
  readonly height: number;
}

function photoBoxSize(photo: Readonly<ChecklistPhoto>, maxWidth: number): PhotoBox {
  const scale = Math.min(maxWidth / photo.width, PHOTO_MAX_HEIGHT / photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

function requiredPhotoHeight(photos: ReadonlyArray<ChecklistPhoto>): number {
  if (photos.length === 0) {
    return 75;
  }
  const maxWidth = PHOTO_CELL_WIDTH - PHOTO_PADDING * 2;
  const totalHeight = photos.reduce(
    (sum, photo) => sum + photoBoxSize(photo, maxWidth).height,
    0,
  );
  return Math.max(75, PHOTO_PADDING * 2 + totalHeight + PHOTO_GAP * (photos.length - 1));
}

function wrapText(doc: Readonly<jsPDF>, text: string, width: number): Array<string> {
  const lines: Array<string> = [];
  let line = "";
  for (const word of text.split(/\s+/u)) {
    const next = line.length === 0 ? word : `${line} ${word}`;
    if (doc.getTextWidth(next) > width && line.length > 0) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  return lines;
}

async function loadLogo(src: string): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("The logo could not be prepared.");
  }
  context.drawImage(image, 0, 0);
  return canvas;
}

export async function generateChecklistPdf(
  address: string,
  items: ReadonlyArray<ChecklistItem>,
  logo: string,
): Promise<Blob> {
  const { jsPDF: PdfDocument } = await import("jspdf");
  const { autoTable } = await import("jspdf-autotable");
  const doc = new PdfDocument({ orientation: "portrait", unit: "pt", format: "letter" });
  const margin = 36;
  const width = 540;
  let titleY = 57;
  if (logo.length > 0) {
    const canvas = await loadLogo(logo);
    const logoWidth = Math.min(350, (canvas.width / canvas.height) * 55);
    const logoHeight = (logoWidth * canvas.height) / canvas.width;
    doc.addImage(canvas, "PNG", (612 - logoWidth) / 2, 30, logoWidth, logoHeight);
    titleY = 30 + logoHeight + 27;
  }
  doc.setTextColor(...printTheme.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  doc.text("6-MONTH INSPECTION CHECKLIST", 306, titleY, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("City of Monroe - Planning & Urban Development", 306, titleY + 18, { align: "center" });
  const infoY = titleY + 33;
  doc.setDrawColor(...printTheme.ink);
  doc.setLineWidth(0.7);
  doc.setFontSize(10);
  const addressLines = wrapText(doc, address, 249);
  const infoHeight = Math.max(58, 27 + addressLines.length * 12);
  doc.rect(margin, infoY, width, infoHeight);
  doc.line(306, infoY, 306, infoY + infoHeight);
  doc.setTextColor(...printTheme.ink);
  doc.setFont("helvetica", "bold");
  doc.text("Property Address:", 45, infoY + 16);
  doc.setFont("helvetica", "normal");
  doc.text(addressLines, 45, infoY + 31);
  doc.setFont("helvetica", "bold");
  doc.text("Inspection Date:", 315, infoY + 20);
  doc.text("Inspector Name:", 315, infoY + 43);
  doc.line(399, infoY + 22, 566, infoY + 22);
  doc.line(399, infoY + 45, 566, infoY + 45);
  autoTable(doc, {
    startY: infoY + infoHeight + 12,
    margin: { top: 36, right: margin, bottom: 36, left: margin },
    tableWidth: width,
    theme: "grid",
    head: [["Item #", "Work Write-Up Line Item", "Photos", "Status", "Notes (if any)"]],
    body: items.map((item) => [
      item.number,
      item.title.toUpperCase(),
      { content: "", styles: { minCellHeight: requiredPhotoHeight(item.photos ?? []) } },
      "",
      "",
    ]),
    showHead: "everyPage",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 8,
      minCellHeight: 75,
      lineColor: printTheme.rule,
      lineWidth: 0.5,
      textColor: printTheme.ink,
      fillColor: printTheme.paper,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: printTheme.navy,
      textColor: printTheme.paper,
      fontStyle: "bold",
      minCellHeight: 28,
      fontSize: 9,
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 36, halign: "center" },
      1: {
        cellWidth: 154,
        fontStyle: "bold",
        valign: "top",
        cellPadding: { top: 12, left: 8, right: 8, bottom: 28 },
      },
      2: { cellWidth: PHOTO_CELL_WIDTH, cellPadding: PHOTO_PADDING },
      3: { cellWidth: 78 },
      4: { cellWidth: 144 },
    },
    didDrawCell: (data) => {
      if (data.section !== "body") {
        return;
      }
      const { cell } = data;
      const item = items[data.row.index];
      if (item === undefined) {
        return;
      }
      if (data.column.index === 1) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        const tag = `[${item.location.toUpperCase()}]`;
        const tagLines = wrapText(doc, tag, cell.width - 22);
        const badgeWidth = Math.min(cell.width - 16, doc.getTextWidth(tag) + 8);
        doc.setFillColor(...printTheme.badge);
        doc.rect(cell.x + 8, cell.y + cell.height - 23, badgeWidth, 16, "F");
        doc.setTextColor(...printTheme.gray);
        doc.text(tagLines, cell.x + 12, cell.y + cell.height - 13);
      }
      if (data.column.index === 2) {
        const photos = item.photos ?? [];
        if (photos.length > 0) {
          const maxWidth = cell.width - PHOTO_PADDING * 2;
          const boxes = photos.map((photo) => {
            const size = photoBoxSize(photo, maxWidth);
            return { photo, width: size.width, height: size.height };
          });
          const totalHeight =
            boxes.reduce((sum, box) => sum + box.height, 0) + PHOTO_GAP * (boxes.length - 1);
          let y = cell.y + Math.max(PHOTO_PADDING, (cell.height - totalHeight) / 2);
          for (const box of boxes) {
            doc.addImage(
              box.photo.src,
              "JPEG",
              cell.x + (cell.width - box.width) / 2,
              y,
              box.width,
              box.height,
            );
            y += box.height + PHOTO_GAP;
          }
        }
      }
      if (data.column.index === 3) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(...printTheme.ink);
        doc.setDrawColor(...printTheme.ink);
        doc.setLineWidth(0.7);
        const top = cell.y + cell.height / 2 - 13;
        doc.rect(cell.x + 7, top, 8, 8);
        doc.rect(cell.x + 7, top + 20, 8, 8);
        doc.text("Intact", cell.x + 20, top + 7);
        doc.text("Defective", cell.x + 20, top + 27);
      }
      if (data.column.index === 4) {
        doc.setDrawColor(...printTheme.rule);
        doc.setLineWidth(0.4);
        for (let line = 1; line <= 4; line += 1) {
          const y = cell.y + (line * cell.height) / 5;
          doc.line(cell.x + 8, y, cell.x + cell.width - 8, y);
        }
      }
    },
  });
  return doc.output("blob");
}

export function downloadPdf(blob: Readonly<Blob>, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30_000);
}
