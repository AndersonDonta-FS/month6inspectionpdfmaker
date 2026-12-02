import type { ChecklistItem } from "./checklist-parser";
import { printTheme } from "./pdf-theme";
import type { jsPDF } from "jspdf";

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
  const rows = items.flatMap((item) => [
    { item, photo: null },
    ...(item.photos ?? []).map((photo) => ({ item, photo })),
  ]);
  autoTable(doc, {
    startY: infoY + infoHeight + 12,
    margin: { top: 36, right: margin, bottom: 36, left: margin },
    tableWidth: width,
    theme: "grid",
    head: [["Item #", "Work Write-Up Line Item", "Status", "Notes (if any)"]],
    body: rows.map(({ item, photo }) =>
      photo === null
        ? [item.number, item.title.toUpperCase(), "", ""]
        : [
            {
              content: `Item ${item.number} — ${item.title.toUpperCase()} · Source photo, page ${photo.page}`,
              colSpan: 4,
              styles: { minCellHeight: 220, valign: "top", fontStyle: "normal", cellPadding: 10 },
            },
          ],
    ),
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
      0: { cellWidth: 42, halign: "center" },
      1: {
        cellWidth: 220,
        fontStyle: "bold",
        valign: "top",
        cellPadding: { top: 12, left: 8, right: 8, bottom: 28 },
      },
      2: { cellWidth: 90 },
      3: { cellWidth: 188 },
    },
    didDrawCell: (data) => {
      if (data.section !== "body") {
        return;
      }
      const { cell } = data;
      const row = rows[data.row.index];
      if (row === undefined) {
        return;
      }
      if (row.photo !== null) {
        const photo = row.photo;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const captionHeight = wrapText(doc, cell.text.join(" "), cell.width - 20).length * 12;
        const scale = Math.min(
          (cell.width - 20) / photo.width,
          (cell.height - captionHeight - 28) / photo.height,
        );
        const photoWidth = photo.width * scale;
        const photoHeight = photo.height * scale;
        doc.addImage(
          photo.src,
          "JPEG",
          cell.x + (cell.width - photoWidth) / 2,
          cell.y + captionHeight + 18,
          photoWidth,
          photoHeight,
        );
        return;
      }
      if (data.column.index === 1) {
        const { item } = row;
        if (item !== undefined) {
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
      }
      if (data.column.index === 2) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(...printTheme.ink);
        doc.setDrawColor(...printTheme.ink);
        doc.setLineWidth(0.7);
        const top = cell.y + cell.height / 2 - 13;
        doc.rect(cell.x + 9, top, 8, 8);
        doc.rect(cell.x + 9, top + 20, 8, 8);
        doc.text("Intact", cell.x + 23, top + 7);
        doc.text("Defective", cell.x + 23, top + 27);
      }
      if (data.column.index === 3) {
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
