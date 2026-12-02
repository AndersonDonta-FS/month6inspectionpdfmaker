import type { ChecklistItem, ChecklistPhoto } from "./checklist-parser";

export interface ItemAnchor {
  readonly number: string;
  readonly page: number;
  readonly top: number;
}

export interface PositionedPhoto {
  readonly photo: ChecklistPhoto;
  readonly top: number;
}

export interface MatchedPhotos {
  readonly items: ReadonlyArray<ChecklistItem>;
  readonly unassigned: ReadonlyArray<ChecklistPhoto>;
}

export function matchPhotosToItems(
  items: ReadonlyArray<ChecklistItem>,
  anchors: ReadonlyArray<ItemAnchor>,
  photos: ReadonlyArray<PositionedPhoto>,
): MatchedPhotos {
  const ordered = anchors.toSorted((a, b) => a.page - b.page || a.top - b.top);
  const assignments = new Map<string, Array<ChecklistPhoto>>();
  const unassigned: Array<ChecklistPhoto> = [];
  for (const { photo, top } of photos) {
    const anchor = ordered.findLast(
      (candidate) =>
        candidate.page < photo.page ||
        (candidate.page === photo.page && candidate.top <= top + 0.015),
    );
    if (anchor === undefined) {
      unassigned.push(photo);
      continue;
    }
    // Excluded headings remain anchors so their photos never leak into an eligible item.
    const item = items.find((candidate) => candidate.number === anchor.number);
    if (item !== undefined) {
      const group = assignments.get(item.id) ?? [];
      group.push(photo);
      assignments.set(item.id, group);
    }
  }
  return {
    items: items.map((item) => ({ ...item, photos: assignments.get(item.id) ?? [] })),
    unassigned,
  };
}
