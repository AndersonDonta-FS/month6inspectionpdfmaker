export interface ChecklistPhoto {
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly page: number;
}

export interface ChecklistItem {
  readonly id: string;
  readonly number: string;
  readonly title: string;
  readonly location: string;
  readonly photos?: ReadonlyArray<ChecklistPhoto>;
}

export interface ParsedChecklist {
  readonly address: string;
  readonly items: ReadonlyArray<ChecklistItem>;
  readonly excluded: number;
}

function extractAddress(text: string): string {
  const customer = /CUSTOMER\s+INFORMATION/iu.exec(text);
  if (customer === null) {
    return "";
  }
  const block = text.slice(customer.index + customer[0].length, customer.index + 1400);
  const lines = block.split("\n").map((line) => line.trim());
  const streetIndex = lines.findIndex((line) =>
    /^\d+\s+(?![-–])[^\n]*(?:\b(?:Ave(?:nue)?|St(?:reet)?|Rd|Road|Dr(?:ive)?|Lane|Ln|Blvd|Boulevard|Court|Ct|Way|Place|Pl|Circle|Cir|Highway|Hwy)\b)/iu.test(
      line,
    ),
  );
  const street = lines[streetIndex];
  if (street === undefined) {
    return "";
  }
  if (/\b[A-Z]{2}\s+\d{5}/u.test(street)) {
    return street.replace(/^Property\s+Address:\s*/iu, "");
  }
  const city = lines
    .slice(streetIndex + 1, streetIndex + 4)
    .find((line) => /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/u.test(line));
  return city === undefined ? street : `${street.replace(/,\s*$/u, "")}, ${city}`;
}

const specPattern =
  /\(\s*Specification\s*ID\s*:\s*([^\s)]+)[\s\S]*?Estimated\s*Qty\s*:\s*[^)]*\)/giu;
const spacedHeadingPattern = /(?:^|\n)\s*(?:Location\s*:\s*[^\n]+?\s+)?(\d+)\s+[-–]\s+/giu;
const compactHeadingPattern = /(?:^|\n)\s*(?:Location\s*:\s*[^\n]+?\s+)?(\d+)\s*[-–]\s*/giu;

export function parseWorkWriteUp(input: string): ParsedChecklist {
  const text = input.replaceAll("\r", "").replaceAll("\u00A0", " ");
  const locations = [...text.matchAll(/Location\s*:\s*([^\n]+?)(?=\s+\d+\s+[-–]\s+|\n|$)/giu)];
  const specs = [...text.matchAll(specPattern)];
  const items: Array<ChecklistItem> = [];
  let excluded = 0;
  let searchStart = 0;
  for (const spec of specs) {
    const segment = text.slice(searchStart, spec.index);
    searchStart = spec.index + spec[0].length;
    const heading =
      [...segment.matchAll(spacedHeadingPattern)].at(-1) ??
      [...segment.matchAll(compactHeadingPattern)].at(-1);
    if (heading === undefined) {
      continue;
    }
    const preceding = locations.findLast((location) => location.index <= spec.index);
    const location = (preceding?.[1] ?? "Unassigned").trim();
    const specification = spec[1] ?? "";
    if (/general\s+conditions/iu.test(location) || specification.startsWith("1.")) {
      excluded += 1;
      continue;
    }
    const title = segment
      .slice(heading.index + heading[0].length)
      .split("\n")
      .filter(
        (line) =>
          !/^\s*(?:Page\s+\d|Work\s+Write[- ]?Up|Neighborly\s+Software|\d+\s+of\s+\d+)/iu.test(
            line,
          ),
      )
      .join(" ")
      .replaceAll(/\s+/gu, " ")
      .trim();
    if (title.length > 0) {
      items.push({ id: `extracted-${items.length}`, number: heading[1] ?? "", title, location });
    }
  }
  return { address: extractAddress(text.split("\f")[0] ?? text), items, excluded };
}
