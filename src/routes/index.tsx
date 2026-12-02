import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  ShieldCheck,
  Upload,
  FileText,
  ImagePlus,
  Plus,
  Trash2,
  Download,
  Check,
  LoaderCircle,
  ArrowRight,
  ClipboardList,
  X,
  LockKeyhole,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChecklistPreview } from "@/components/checklist-preview";
import { ItemPhotos } from "@/components/item-photos";
import { parseWorkWriteUp } from "@/lib/checklist-parser";
import type { ChecklistItem, ChecklistPhoto } from "@/lib/checklist-parser";
import { downloadPdf } from "@/lib/checklist-pdf";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "6-Month Inspection Checklist Generator | City of Monroe" },
      {
        name: "description",
        content:
          "Turn Neighborly Software work write-ups into editable, printable six-month inspection checklists. All document processing stays in your browser.",
      },
      { property: "og:title", content: "6-Month Inspection Checklist Generator" },
      {
        property: "og:description",
        content:
          "City of Monroe Planning & Urban Development inspection checklists, prepared privately in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  const [logo, setLogo] = useState("");
  const [mode, setMode] = useState<"pdf" | "text">("pdf");
  const [text, setText] = useState("");
  const [address, setAddress] = useState("");
  const [items, setItems] = useState<ReadonlyArray<ChecklistItem>>([]);
  const [unassignedPhotos, setUnassignedPhotos] = useState<ReadonlyArray<ChecklistPhoto>>([]);
  const [filename, setFilename] = useState("");
  const [excluded, setExcluded] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [preparedPdf, setPreparedPdf] = useState<Blob | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const logoInput = useRef<HTMLInputElement>(null);
  const rowCounter = useRef(0);
  useEffect(() => {
    try {
      setLogo(localStorage.getItem("monroe-checklist-logo") ?? "");
    } catch {
      setNotice(
        "Logo storage is unavailable in this browser. You can still upload one for this session.",
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPreparedPdf(null);
    const valid =
      items.length > 0 &&
      address.trim().length > 0 &&
      items.every((item) => item.title.trim().length > 0);
    if (!valid) {
      setGenerating(false);
      return () => {
        cancelled = true;
      };
    }
    setGenerating(true);
    async function preparePdf(): Promise<void> {
      try {
        const { generateChecklistPdf } = await import("@/lib/checklist-pdf");
        const blob = await generateChecklistPdf(address.trim(), items, logo);
        if (!cancelled) {
          setPreparedPdf(blob);
        }
      } catch {
        if (!cancelled) {
          setError(
            "The checklist could not be generated. Please try another logo or remove it and retry.",
          );
        }
      } finally {
        if (!cancelled) {
          setGenerating(false);
        }
      }
    }
    const timer = setTimeout(() => {
      void preparePdf();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [address, items, logo]);

  function importText(source: string): void {
    const result = parseWorkWriteUp(source);
    setItems(result.items);
    setUnassignedPhotos([]);
    setAddress(result.address);
    setExcluded(result.excluded);
    setError(
      result.items.length === 0
        ? "No eligible line items found. For scanned PDFs, paste the document text or add items manually."
        : "",
    );
    setNotice(
      result.items.length > 0
        ? `${result.items.length} line items extracted. Review the address and items below.`
        : "",
    );
  }

  async function importPdf(file: Readonly<File>): Promise<void> {
    setError("");
    setNotice("");
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF work write-up.");
      return;
    }
    setProcessing(true);
    try {
      const { readPdfChecklist } = await import("@/lib/pdf-reader");
      const result = await readPdfChecklist(file);
      setItems(result.items);
      setAddress(result.address);
      setExcluded(result.excluded);
      setUnassignedPhotos(result.unassigned);
      const photoCount = result.items.reduce(
        (total, item) => total + (item.photos?.length ?? 0),
        0,
      );
      setError(
        result.items.length === 0
          ? "No eligible line items found. For scanned PDFs, paste the document text or add items manually."
          : "",
      );
      setNotice(
        `${result.items.length} line items and ${photoCount} matched photos extracted. Review the photo matches below.${result.unassigned.length > 0 ? ` ${result.unassigned.length} photos need an item selected.` : ""}`,
      );
      setFilename(file.name);
    } catch {
      setError(
        "This PDF could not be read. Try an unencrypted PDF, or paste the work write-up text instead.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function uploadLogo(file: Readonly<File>): Promise<void> {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPG or WebP logo image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Please choose a logo smaller than 5 MB.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1200 / bitmap.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (context === null) {
        throw new Error("Image unavailable");
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const data = canvas.toDataURL("image/png");
      setLogo(data);
      setError("");
      try {
        localStorage.setItem("monroe-checklist-logo", data);
      } catch {
        setNotice("Logo added for this session, but your browser could not save it.");
      }
    } catch {
      setError("This image could not be read. Please choose another logo.");
    }
  }

  function removeLogo(): void {
    setLogo("");
    try {
      localStorage.removeItem("monroe-checklist-logo");
    } catch {
      setNotice("The saved logo could not be removed from browser storage.");
    }
  }

  function updateItem(id: string, field: "number" | "title" | "location", value: string): void {
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  }

  function addItem(): void {
    rowCounter.current += 1;
    setItems((previous) => [
      ...previous,
      {
        id: `custom-${rowCounter.current}`,
        number: String(Math.max(0, ...previous.map((item) => Number(item.number) || 0)) + 1),
        title: "",
        location: "CDBG",
      },
    ]);
  }

  function movePhoto(photoId: string, targetId: string): void {
    const photo = [...unassignedPhotos, ...items.flatMap((item) => item.photos ?? [])].find(
      (candidate) => candidate.id === photoId,
    );
    if (photo === undefined) {
      return;
    }
    setItems((previous) =>
      previous.map((item) => ({
        ...item,
        photos: [
          ...(item.photos ?? []).filter((candidate) => candidate.id !== photoId),
          ...(item.id === targetId ? [photo] : []),
        ],
      })),
    );
    setUnassignedPhotos((previous) => [
      ...previous.filter((candidate) => candidate.id !== photoId),
      ...(targetId.length === 0 ? [photo] : []),
    ]);
  }

  function removePhoto(photoId: string): void {
    setItems((previous) =>
      previous.map((item) => ({
        ...item,
        photos: (item.photos ?? []).filter((photo) => photo.id !== photoId),
      })),
    );
    setUnassignedPhotos((previous) => previous.filter((photo) => photo.id !== photoId));
  }

  function download(): void {
    if (preparedPdf === null) {
      return;
    }
    setError("");
    downloadPdf(preparedPdf, "6-month-inspection-checklist.pdf");
  }

  const ready =
    items.length > 0 &&
    address.trim().length > 0 &&
    items.every((item) => item.title.trim().length > 0);
  return (
    <div className="min-h-screen">
      <header className="app-header">
        <div className="page-width flex min-h-21 items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Building2 className="municipal-mark" strokeWidth={1.4} />
            <div>
              <p className="text-sm font-bold text-primary">CITY OF MONROE</p>
              <p className="mt-1 text-xs text-muted-foreground">Planning & Urban Development</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <ShieldCheck size={16} className="text-success" />
            Private, browser-only processing
          </div>
        </div>
      </header>
      <main className="page-width pb-6 pt-10">
        <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              COMMUNITY DEVELOPMENT · FIELD INSPECTIONS
            </div>
            <h1 className="text-[30px] font-bold leading-tight text-primary sm:text-[34px]">
              6-Month Inspection
              <br className="sm:hidden" /> Checklist Generator
            </h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Prepare a field-ready checklist from your Neighborly Software work write-up.
            </p>
          </div>
          <span className="mt-7 flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileText size={14} />
            PDF export
          </span>
        </div>
        <div className="flex min-h-20 flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-card px-5 py-4">
          <div className="flex items-center gap-3">
            {logo.length > 0 ? (
              <img className="logo-image" src={logo} alt="Checklist header logo" />
            ) : (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <ImagePlus size={20} />
                </div>
                <div>
                  <p className="text-xs font-semibold">
                    Checklist header logo{" "}
                    <span className="ml-1 font-normal text-muted-foreground">(optional)</span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    City of Monroe — Planning & Urban Development banner
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={logoInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              aria-label="Upload header logo"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file !== undefined) {
                  void uploadLogo(file);
                }
                event.currentTarget.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                logoInput.current?.click();
              }}
            >
              <Upload />
              {logo.length > 0 ? "Replace logo" : "Upload logo"}
            </Button>
            {logo.length > 0 ? (
              <Button
                variant="ghost"
                size="icon"
                title="Remove logo"
                aria-label="Remove logo"
                onClick={removeLogo}
              >
                <X />
              </Button>
            ) : null}
          </div>
        </div>
        <div className="workspace">
          <div>
            <section className="section-band">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="section-heading flex items-center gap-3">
                  <span className="step-number">1</span>Import work write-up
                </h2>
                <div className="flex rounded-md border border-border bg-card p-0.5">
                  <Button
                    variant={mode === "pdf" ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={mode === "pdf"}
                    onClick={() => {
                      setMode("pdf");
                    }}
                  >
                    <FileText />
                    PDF file
                  </Button>
                  <Button
                    variant={mode === "text" ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={mode === "text"}
                    onClick={() => {
                      setMode("text");
                    }}
                  >
                    Paste text
                  </Button>
                </div>
              </div>
              {mode === "pdf" ? (
                <div
                  className={`upload-zone ${dragging ? "is-dragging" : ""}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => {
                    setDragging(false);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    const file = event.dataTransfer.files[0];
                    if (file !== undefined && !processing) {
                      void importPdf(file);
                    }
                  }}
                >
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-md bg-accent text-primary">
                    {processing ? (
                      <LoaderCircle className="animate-spin" size={22} />
                    ) : (
                      <Upload size={22} strokeWidth={1.6} />
                    )}
                  </div>
                  <p className="text-sm font-medium">
                    {processing
                      ? "Reading your work write-up…"
                      : "Drop your work write-up PDF here"}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    or{" "}
                    <span className="font-semibold text-primary underline underline-offset-2">
                      browse files
                    </span>
                  </p>
                  <p className="mt-4 text-[10px] text-muted-foreground">
                    NEIGHBORLY SOFTWARE WORK WRITE-UP · .PDF
                  </p>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    aria-label="Upload work write-up PDF"
                    className="file-overlay"
                    disabled={processing}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      if (file !== undefined) {
                        void importPdf(file);
                      }
                      event.currentTarget.value = "";
                    }}
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="work-text" className="field-label">
                    Work write-up text
                  </label>
                  <textarea
                    id="work-text"
                    className="form-field min-h-40 resize-y"
                    placeholder="Paste the Customer Information, Location headers and numbered line items…"
                    value={text}
                    onChange={(event) => {
                      setText(event.currentTarget.value);
                    }}
                  />
                  <div className="mt-3 flex justify-end">
                    <Button
                      size="sm"
                      disabled={text.trim().length === 0}
                      onClick={() => {
                        setFilename("Pasted work write-up");
                        importText(text);
                      }}
                    >
                      Extract line items
                      <ArrowRight />
                    </Button>
                  </div>
                </div>
              )}
              <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
                {filename.length > 0 ? (
                  <>
                    <Check size={14} className="text-success" />
                    <span className="break-all">{filename}</span>
                  </>
                ) : (
                  <>
                    <LockKeyhole size={12} />
                    Your document stays on this device. Nothing is uploaded.
                  </>
                )}
              </div>
            </section>
            <section className="section-band">
              <h2 className="section-heading mb-5 flex items-center gap-3">
                <span className="step-number">2</span>Property information
              </h2>
              <label htmlFor="property-address" className="field-label">
                Property address <span className="text-destructive">*</span>
              </label>
              <input
                id="property-address"
                className="form-field"
                placeholder="Street address, city, state and ZIP code"
                value={address}
                onChange={(event) => {
                  setAddress(event.currentTarget.value);
                }}
              />
              <p className="mt-2 text-[11px] text-muted-foreground">
                Inspection date and inspector name are left blank on the printed checklist.
              </p>
            </section>
            <section className="pt-7">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="section-heading flex items-center gap-3">
                  <span className="step-number">3</span>Review line items{" "}
                  <span className="text-xs font-normal text-muted-foreground">{items.length}</span>
                </h2>
                <Button variant="outline" size="sm" onClick={addItem}>
                  <Plus />
                  Add item
                </Button>
              </div>
              <table className="review-table">
                <colgroup>
                  <col className="w-[9%]" />
                  <col className="w-[53%]" />
                  <col className="w-[30%]" />
                  <col className="w-[8%]" />
                </colgroup>
                <thead>
                  <tr>
                    <th>ITEM #</th>
                    <th>WORK WRITE-UP LINE ITEM</th>
                    <th>LOCATION / SECTION</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={item.id}>
                      <td>
                        <input
                          className="review-input text-center"
                          aria-label={`Item number ${index + 1}`}
                          value={item.number}
                          onChange={(event) => {
                            updateItem(item.id, "number", event.currentTarget.value);
                          }}
                        />
                      </td>
                      <td>
                        <textarea
                          className="review-input min-h-10 resize-y font-medium"
                          aria-label={`Line item title ${index + 1}`}
                          placeholder="Enter line item title"
                          value={item.title}
                          onChange={(event) => {
                            updateItem(item.id, "title", event.currentTarget.value);
                          }}
                        />
                        <ItemPhotos
                          photos={item.photos ?? []}
                          items={items}
                          itemId={item.id}
                          onMove={movePhoto}
                          onRemove={removePhoto}
                        />
                      </td>
                      <td>
                        <input
                          className="review-input text-muted-foreground"
                          aria-label={`Location ${index + 1}`}
                          value={item.location}
                          onChange={(event) => {
                            updateItem(item.id, "location", event.currentTarget.value);
                          }}
                        />
                      </td>
                      <td>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Delete item"
                          aria-label={`Delete item ${index + 1}`}
                          onClick={() => {
                            setUnassignedPhotos((previous) => [
                              ...previous,
                              ...(item.photos ?? []),
                            ]);
                            setItems((previous) => previous.filter((row) => row.id !== item.id));
                          }}
                        >
                          <Trash2 className="text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {unassignedPhotos.length > 0 ? (
                <div className="mt-4 border-t border-border pt-4">
                  <h3 className="text-sm font-semibold">
                    Unassigned photos ({unassignedPhotos.length})
                  </h3>
                  <ItemPhotos
                    photos={unassignedPhotos}
                    items={items}
                    itemId=""
                    onMove={movePhoto}
                    onRemove={removePhoto}
                  />
                </div>
              ) : null}
              {items.length === 0 ? (
                <div className="empty-state">
                  <ClipboardList
                    size={29}
                    strokeWidth={1.4}
                    className="mb-3 text-muted-foreground"
                  />
                  <p className="text-sm font-medium">Your line items will appear here</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Import a work write-up or add an item to get started.
                  </p>
                </div>
              ) : null}
              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <ShieldCheck size={13} className="text-success" />
                {excluded > 0
                  ? `${excluded} General Conditions items excluded`
                  : "General Conditions items are automatically excluded"}
              </div>
            </section>
            <div role="status" aria-live="polite">
              {notice.length > 0 ? (
                <p className="mt-5 rounded-md bg-success-subtle p-3 text-xs text-success">
                  {notice}
                </p>
              ) : null}
            </div>
            {error.length > 0 ? (
              <p
                role="alert"
                className="mt-4 rounded-md border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
            <div className="download-bar">
              <p className="text-xs text-muted-foreground">
                {items.length} line {items.length === 1 ? "item" : "items"} · Letter size · Portrait
              </p>
              <Button
                className="h-auto min-h-11 whitespace-normal px-5 py-3 text-xs"
                disabled={!ready || generating || processing || preparedPdf === null}
                onClick={download}
              >
                {generating ? <LoaderCircle className="animate-spin" /> : <Download />}
                {generating ? "Preparing checklist…" : "Download 6-Month Inspection Checklist PDF"}
              </Button>
            </div>
          </div>
          <ChecklistPreview address={address} items={items} logo={logo} />
        </div>
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border py-5 text-[10px] text-muted-foreground">
          <span>City of Monroe · Planning & Urban Development</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={12} />
            Prepared locally. Printed for the field.
          </span>
        </footer>
      </main>
    </div>
  );
}
