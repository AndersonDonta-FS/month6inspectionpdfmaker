import type { ReactElement } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChecklistItem, ChecklistPhoto } from "@/lib/checklist-parser";

interface ItemPhotosProps {
  readonly photos: ReadonlyArray<ChecklistPhoto>;
  readonly items: ReadonlyArray<ChecklistItem>;
  readonly itemId: string;
  readonly onMove: (photoId: string, itemId: string) => void;
  readonly onRemove: (photoId: string) => void;
}

export function ItemPhotos({
  photos,
  items,
  itemId,
  onMove,
  onRemove,
}: ItemPhotosProps): ReactElement {
  return (
    <div className="flex flex-wrap gap-3 py-2">
      {photos.map((photo, index) => (
        <div key={photo.id} className="min-w-0 w-36 max-w-full">
          <div className="relative">
            <img
              src={photo.src}
              alt={`Work write-up photo ${index + 1}, source page ${photo.page}`}
              className="h-28 w-full rounded border border-border bg-muted object-contain"
            />
            <Button
              size="icon"
              variant="secondary"
              className="absolute right-1 top-1 size-6"
              title="Remove photo"
              aria-label={`Remove photo ${photo.id}`}
              onClick={() => {
                onRemove(photo.id);
              }}
            >
              <X className="size-3" />
            </Button>
          </div>
          <label className="mt-1 block text-[10px] text-muted-foreground">
            Source page {photo.page}
            <select
              className="form-field mt-1 w-full text-xs"
              aria-label={`Assign photo ${photo.id} to item`}
              value={itemId}
              onChange={(event) => {
                onMove(photo.id, event.currentTarget.value);
              }}
            >
              <option value="">Unassigned</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  Item {item.number} — {item.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      ))}
    </div>
  );
}
