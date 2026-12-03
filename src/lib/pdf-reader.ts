import { z } from "zod";
import type { PDFPageProxy } from "pdfjs-dist";
import { parseWorkWriteUp } from "./checklist-parser";
import type { ChecklistPhoto, ParsedChecklist } from "./checklist-parser";
import { matchPhotosToItems } from "./photo-matching";
import type { ItemAnchor, PositionedPhoto } from "./photo-matching";

interface PdfChecklist extends ParsedChecklist {
  readonly unassigned: ReadonlyArray<ChecklistPhoto>;
}

const coordinatesSchema = z.object({ length: z.number() }).catchall(z.number());

type PageViewport = ReturnType<PDFPageProxy["getViewport"]>;

interface ReadPage {
  readonly text: string;
  readonly anchors: ReadonlyArray<ItemAnchor>;
  readonly photos: ReadonlyArray<PositionedPhoto>;
}

async function readPageText(
  page: PDFPageProxy,
  viewport: PageViewport,
  pageNumber: number,
): Promise<Omit<ReadPage, "photos">> {
  const anchors: Array<ItemAnchor> = [];
  const content = await page.getTextContent();
  let text = "";
  let previousY: number | undefined;
  let lineText = "";
  let lineTop = 0;
  function finishLine(): void {
    const heading = /^\s*(?:Location\s*:\s*[^\n]+?\s+)?(\d+)\s+[-–]\s+\S/iu.exec(lineText);
    if (heading?.[1] !== undefined) {
      anchors.push({ number: heading[1], page: pageNumber, top: lineTop });
    }
    lineText = "";
  }
  for (const item of content.items) {
    if ("str" in item) {
      const transform = z.array(z.number()).safeParse(item.transform);
      const y = transform.success ? transform.data[5] : undefined;
      if (previousY !== undefined && y !== undefined && Math.abs(y - previousY) > 3) {
        text += "\n";
        finishLine();
      }
      if (lineText.length === 0 && transform.success) {
        const x = transform.data[4];
        if (x !== undefined && y !== undefined) {
          const point = viewport.convertToViewportPoint(x, y);
          lineTop = (point[1] ?? 0) / viewport.height;
        }
      }
      text += `${item.str} `;
      lineText += `${item.str} `;
      if (item.hasEOL) {
        text += "\n";
        finishLine();
        previousY = undefined;
      } else {
        previousY = y;
      }
    }
  }
  finishLine();
  return { text, anchors };
}

async function readPagePhotos(
  page: PDFPageProxy,
  viewport: PageViewport,
  pageNumber: number,
): Promise<ReadonlyArray<PositionedPhoto>> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvas, viewport, recordImages: true }).promise;
    const coordinates = coordinatesSchema.safeParse(page.imageCoordinates);
    if (!coordinates.success) {
      return [];
    }
    return cropPhotos(canvas, coordinates.data, pageNumber);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

function cropPhotos(
  canvas: HTMLCanvasElement,
  coordinates: z.infer<typeof coordinatesSchema>,
  pageNumber: number,
): ReadonlyArray<PositionedPhoto> {
  const photos: Array<PositionedPhoto> = [];
  for (let offset = 0; offset < coordinates.length; offset += 6) {
    const x1 = coordinates[String(offset)];
    const y1 = coordinates[String(offset + 1)];
    const x2 = coordinates[String(offset + 2)];
    const y2 = coordinates[String(offset + 3)];
    const x3 = coordinates[String(offset + 4)];
    const y3 = coordinates[String(offset + 5)];
    if (
      x1 === undefined ||
      y1 === undefined ||
      x2 === undefined ||
      y2 === undefined ||
      x3 === undefined ||
      y3 === undefined
    ) {
      continue;
    }
    const left = Math.max(0, Math.min(x1, x2, x3, x2 + x3 - x1));
    const top = Math.max(0, Math.min(y1, y2, y3, y2 + y3 - y1));
    const right = Math.min(1, Math.max(x1, x2, x3, x2 + x3 - x1));
    const bottom = Math.min(1, Math.max(y1, y2, y3, y2 + y3 - y1));
    const width = Math.round((right - left) * canvas.width);
    const height = Math.round((bottom - top) * canvas.height);
    // Ignore small decorative marks, page headers and full-page scan backgrounds.
    if (width < 60 || height < 60 || bottom < 0.12 || (right - left) * (bottom - top) > 0.85) {
      continue;
    }
    const crop = document.createElement("canvas");
    crop.width = width;
    crop.height = height;
    const context = crop.getContext("2d");
    if (context === null) {
      throw new Error("A work write-up photo could not be read.");
    }
    context.drawImage(
      canvas,
      left * canvas.width,
      top * canvas.height,
      width,
      height,
      0,
      0,
      width,
      height,
    );
    photos.push({
      top,
      photo: {
        id: `photo-${pageNumber}-${offset}`,
        src: crop.toDataURL("image/jpeg", 0.9),
        width,
        height,
        page: pageNumber,
      },
    });
  }
  return photos;
}

async function readPage(page: PDFPageProxy, pageNumber: number): Promise<ReadPage> {
  const viewport = page.getViewport({ scale: 1.5 });
  try {
    const content = await readPageText(page, viewport, pageNumber);
    const photos = await readPagePhotos(page, viewport, pageNumber);
    return { ...content, photos };
  } finally {
    page.cleanup();
  }
}

export async function readPdfChecklist(file: Readonly<File>): Promise<PdfChecklist> {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  GlobalWorkerOptions.workerSrc = workerUrl;
  const loadingTask = getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;
  try {
    const pages = await Array.from({ length: pdf.numPages }, (_, index) => index + 1).reduce<
      Promise<ReadonlyArray<ReadPage>>
    >(async (previousPromise, pageNumber) => {
      const previous = await previousPromise;
      const page = await pdf.getPage(pageNumber);
      return [...previous, await readPage(page, pageNumber)];
    }, Promise.resolve([]));
    const parsed = parseWorkWriteUp(pages.map((page) => page.text).join("\n\f\n"));
    const matched = matchPhotosToItems(
      parsed.items,
      pages.flatMap((page) => page.anchors),
      pages.flatMap((page) => page.photos),
    );
    return { ...parsed, ...matched };
  } finally {
    await loadingTask.destroy();
  }
}
