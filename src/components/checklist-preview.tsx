import { ClipboardCheck } from "lucide-react";
import type { ReactElement } from "react";
import type { ChecklistItem } from "@/lib/checklist-parser";

interface PreviewProps {
  readonly address: string;
  readonly items: ReadonlyArray<ChecklistItem>;
  readonly logo: string;
}

export function ChecklistPreview({ address, items, logo }: PreviewProps): ReactElement {
  const visible = items.slice(0, 6);
  return (
    <aside className="preview-sidebar pt-7">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Checklist preview</h2>
        <span className="text-[10px] text-muted-foreground">US LETTER · PORTRAIT</span>
      </div>
      <div className="paper-preview" aria-label="Printable checklist preview">
        {logo.length > 0 ? (
          <img src={logo} className="preview-logo" alt="Uploaded municipal banner" />
        ) : (
          <div className="flex items-center justify-center gap-2 text-primary">
            <ClipboardCheck size={19} />
            <div className="text-[7px] font-bold">
              CITY OF MONROE
              <br />
              <span className="font-normal">Planning & Urban Development</span>
            </div>
          </div>
        )}
        <h3 className="preview-title">6-MONTH INSPECTION CHECKLIST</h3>
        <p className="mb-4 text-center text-[6px]">City of Monroe — Planning & Urban Development</p>
        <div className="mb-2 grid grid-cols-2 border border-border text-[6px]">
          <div className="min-h-9 border-r border-border p-2">
            <b>Property Address:</b>
            <br />
            <span>{address.length > 0 ? address : "________________________"}</span>
          </div>
          <div className="p-2">
            <b>Inspection Date:</b> __________
            <br />
            <div className="mt-1">
              <b>Inspector Name:</b> __________
            </div>
          </div>
        </div>
        <div className="max-h-56 overflow-auto">
          <table className="preview-table">
            <colgroup>
              <col className="w-[7%]" />
              <col className="w-[28%]" />
              <col className="w-[24%]" />
              <col className="w-[15%]" />
              <col className="w-[26%]" />
            </colgroup>
            <thead>
              <tr>
                <th>Item #</th>
                <th>Work Write-Up Line Item</th>
                <th>Photos</th>
                <th>Status</th>
                <th>Notes (if any)</th>
              </tr>
            </thead>
            <tbody>
              {visible.length > 0
                ? visible.map((item) => (
                    <tr key={item.id}>
                      <td className="text-center">{item.number}</td>
                      <td>
                        <b>{item.title.toUpperCase()}</b>
                        <br />
                        <span className="preview-badge">[{item.location.toUpperCase()}]</span>
                      </td>
                      <td>
                        {(item.photos ?? []).map((photo, index) => (
                          <img
                            key={photo.id}
                            src={photo.src}
                            alt={`Item ${item.number} photo ${index + 1}`}
                            className="mb-1 max-h-14 w-full object-contain last:mb-0"
                          />
                        ))}
                      </td>
                      <td>
                        <div>□ Intact</div>
                        <div className="mt-1">□ Defective</div>
                      </td>
                      <td>
                        <div className="preview-rules" />
                      </td>
                    </tr>
                  ))
                : Array.from({ length: 5 }, (_, index) => (
                    <tr key={index}>
                      <td />
                      <td>
                        <div className="mb-1 h-1 w-5/6 bg-muted" />
                        <div className="h-1 w-3/5 bg-muted" />
                      </td>
                      <td />
                      <td>
                        <div>□ Intact</div>
                        <div className="mt-1">□ Defective</div>
                      </td>
                      <td>
                        <div className="preview-rules" />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {items.length > 6 ? (
          <p className="mt-3 text-center text-[7px] text-muted-foreground">
            + {items.length - 6} more items in the downloaded checklist
          </p>
        ) : null}
      </div>
      <div className="mt-5 flex gap-3 border-b border-border pb-5 text-muted-foreground">
        <ClipboardCheck size={17} className="mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-medium text-foreground">Ready for the field</p>
          <p className="mt-1 text-xs leading-relaxed">
            Intact / Defective checkboxes and ruled space for handwritten notes.
          </p>
        </div>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
        General Conditions are excluded. Table headers repeat on each page, and items stay together.
      </p>
    </aside>
  );
}
