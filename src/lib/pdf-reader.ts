import { z } from "zod";

export async function readPdfText(file: Readonly<File>): Promise<string> {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  GlobalWorkerOptions.workerSrc = workerUrl;
  const loadingTask = getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;
  try {
    const pages = await Promise.all(
      Array.from({ length: pdf.numPages }, async (_, index) => {
        const page = await pdf.getPage(index + 1);
        const content = await page.getTextContent();
        let text = "";
        let previousY: number | undefined;
        for (const item of content.items) {
          if ("str" in item) {
            const transform = z.array(z.number()).safeParse(item.transform);
            const y = transform.success ? transform.data[5] : undefined;
            if (previousY !== undefined && y !== undefined && Math.abs(y - previousY) > 3) {
              text += "\n";
            }
            text += `${item.str} `;
            if (item.hasEOL) {
              text += "\n";
              previousY = undefined;
            } else {
              previousY = y;
            }
          }
        }
        return text;
      }),
    );
    return pages.join("\n\f\n");
  } finally {
    await loadingTask.destroy();
  }
}
