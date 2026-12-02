import { describe, expect, it } from "vitest";
import { parseWorkWriteUp } from "@/lib/checklist-parser";
import { matchPhotosToItems } from "@/lib/photo-matching";
import type { PositionedPhoto } from "@/lib/photo-matching";

function photo(id: string, page: number, top: number): PositionedPhoto {
  return {
    top,
    photo: { id, page, src: "data:image/jpeg;base64,example", width: 320, height: 240 },
  };
}

const items = parseWorkWriteUp(
  "Location: CDBG\n2 - CABINET (Specification ID:2.00001 Estimated Qty:1)\n3 - DOOR (Specification ID:3.00001 Estimated Qty:1)",
).items;

describe("work write-up photo matching", () => {
  it("places each photo with its corresponding preceding line item", () => {
    const result = matchPhotosToItems(
      items,
      [
        { number: "2", page: 1, top: 0.2 },
        { number: "3", page: 1, top: 0.6 },
      ],
      [photo("cabinet", 1, 0.35), photo("door", 1, 0.75)],
    );
    expect(
      result.items.map((item) => ({
        number: item.number,
        photos: item.photos?.map((image) => image.id),
      })),
    ).toEqual([
      { number: "2", photos: ["cabinet"] },
      { number: "3", photos: ["door"] },
    ]);
  });
  it("keeps multiple photos and continuation-page photos with the same item", () => {
    const result = matchPhotosToItems(
      items,
      [
        { number: "2", page: 1, top: 0.2 },
        { number: "3", page: 2, top: 0.6 },
      ],
      [photo("one", 1, 0.3), photo("two", 1, 0.5), photo("continued", 2, 0.2)],
    );
    expect(result.items[0]?.photos?.map((image) => image.id)).toEqual(["one", "two", "continued"]);
  });
  it("does not attach photos belonging to excluded General Conditions items", () => {
    const result = matchPhotosToItems(
      items,
      [
        { number: "2", page: 1, top: 0.2 },
        { number: "99", page: 1, top: 0.6 },
      ],
      [photo("excluded", 1, 0.7)],
    );
    expect(result.items.flatMap((item) => item.photos ?? [])).toEqual([]);
    expect(result.unassigned).toEqual([]);
  });
  it("leaves photos without a preceding item unassigned for review", () => {
    const result = matchPhotosToItems(
      items,
      [{ number: "2", page: 1, top: 0.4 }],
      [photo("unknown", 1, 0.2)],
    );
    expect(result.unassigned.map((image) => image.id)).toEqual(["unknown"]);
    expect(result.items[0]?.photos).toEqual([]);
  });
});
