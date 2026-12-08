"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

type TemplateVersion = "v1" | "v2";

interface PDFPreviewProps {
  documentId: string;
}

export function PDFPreview({ documentId }: PDFPreviewProps) {
  const [version, setVersion] = useState<TemplateVersion>("v1");
  const [loading, setLoading] = useState(false);

  if (!documentId) {
    return (
      <div className="flex w-full items-center justify-center rounded-lg border bg-muted/15 text-sm text-muted-foreground" style={{ height: "calc(100vh - 320px)", minHeight: "600px" }}>
        Preview unavailable — missing document id.
      </div>
    );
  }

  const baseSrc = `/invoice/${encodeURIComponent(documentId)}`;
  const src = version === "v2" ? `${baseSrc}?v=2` : baseSrc;

  const handleSelect = (next: TemplateVersion) => {
    if (next === version) return;
    setLoading(true);
    setVersion(next);
  };

  return (
    <div className="w-full overflow-hidden rounded-lg border bg-muted/15">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Template
          </span>
          {loading && (
            <span className="text-xs text-muted-foreground">Loading…</span>
          )}
        </div>
        <div
          role="tablist"
          aria-label="Document template version"
          className="inline-grid grid-cols-2 rounded-full border bg-muted p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={version === "v1"}
            onClick={() => handleSelect("v1")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
              version === "v1"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Old design
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={version === "v2"}
            onClick={() => handleSelect("v2")}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
              version === "v2"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            New design
          </button>
        </div>
      </div>
      <iframe
        src={src}
        onLoad={() => setLoading(false)}
        className="w-full border-0 bg-white"
        style={{ height: "calc(100vh - 320px)", minHeight: "600px" }}
        title="Invoice Preview"
      />
    </div>
  );
}
