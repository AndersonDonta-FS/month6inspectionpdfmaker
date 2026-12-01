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
});
