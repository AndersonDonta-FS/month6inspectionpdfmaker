import { describe, expect, it } from "vitest";
import { parseWorkWriteUp } from "@/lib/checklist-parser";

const example = `CUSTOMER INFORMATION
Jane Doe
2609 Gordon Ave
Monroe, LA 71202
Location: General Conditions
1 - PERMITS (Specification ID:1.00001 Estimated Qty:1)
Location: CDBG
2 - INSTALL NEW BASE CABINET (Specification ID:2.00001 Estimated Qty:1)
Location: HEALTHY HOMES
45 - INSTALL A CEILING MOUNTED
HEAT, LIGHT AND VENT FIXTURE (Specification ID:8.00001 Estimated Qty:1)`;

describe("Neighborly work write-up parsing", () => {
  it("extracts the property address from customer information", () => {
    expect(parseWorkWriteUp(example).address).toBe("2609 Gordon Ave, Monroe, LA 71202");
  });
  it("excludes every item under General Conditions", () => {
    const result = parseWorkWriteUp(
      `${example}\nLocation: General Conditions\n99 - CLEANUP (Specification ID:9.12345 Estimated Qty:1)`,
    );
    expect(result.items.map((item) => item.number)).toEqual(["2", "45"]);
    expect(result.excluded).toBe(2);
  });
  it("excludes specification 1.xxxxx even outside General Conditions", () => {
    const result = parseWorkWriteUp(
      "Location: CDBG\n7 - INSURANCE (Specification ID:1.12345 Estimated Qty:1)",
    );
    expect(result.items).toEqual([]);
    expect(result.excluded).toBe(1);
  });
  it("preserves item numbers, multiline titles and locations across pages", () => {
    const result = parseWorkWriteUp(
      `${example}\n\f\n46 - METAL DOOR (Specification ID:9.00001 Estimated Qty:1)`,
    );
    expect(
      result.items.map(({ number, title, location }) => ({ number, title, location })),
    ).toEqual([
      { number: "2", title: "INSTALL NEW BASE CABINET", location: "CDBG" },
      {
        number: "45",
        title: "INSTALL A CEILING MOUNTED HEAT, LIGHT AND VENT FIXTURE",
        location: "HEALTHY HOMES",
      },
      { number: "46", title: "METAL DOOR", location: "HEALTHY HOMES" },
    ]);
  });
  it("ignores unnumbered totals and signature blocks", () => {
    expect(
      parseWorkWriteUp(`${example}\nSubtotal: 200\nSignature: ______\nDate: _____`).items,
    ).toHaveLength(2);
  });
  it("does not confuse descriptions containing hyphenated numbers or ranges for line items", () => {
    const withDescriptions = `Location: CDBG
2 - REPLACE ROOF SHINGLES (Specification ID:2.00001 Estimated Qty:1)
Remove existing roof and install 3-tab shingles with 1 - 2 layers of felt.
20-year manufacturer warranty required.
3 - INSTALL NEW CIRCUIT (Specification ID:3.00001 Estimated Qty:1)
Run 12-2 romex to a 20-amp GFCI outlet.
1 - 2 coats of primer and paint to match wall.
4 - INSTALL
2-INCH DRAIN LINE (Specification ID:4.00001 Estimated Qty:1)`;
    expect(
      parseWorkWriteUp(withDescriptions).items.map(({ number, title, location }) => ({
        number,
        title,
        location,
      })),
    ).toEqual([
      { number: "2", title: "REPLACE ROOF SHINGLES", location: "CDBG" },
      { number: "3", title: "INSTALL NEW CIRCUIT", location: "CDBG" },
      { number: "4", title: "INSTALL 2-INCH DRAIN LINE", location: "CDBG" },
    ]);
  });
});
