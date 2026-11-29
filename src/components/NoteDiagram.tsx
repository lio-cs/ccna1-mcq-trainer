"use client";

import { useEffect, useState } from "react";
import { Maximize2, X } from "lucide-react";
import type { SectionDiagram } from "@/lib/diagrams";

interface NoteDiagramProps {
  diagram: SectionDiagram;
}

export function NoteDiagram({ diagram }: NoteDiagramProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  return (
    <>
      <figure className="note-diagram-card">
        <button
          type="button"
          className="note-diagram-trigger"
          onClick={() => setExpanded(true)}
          aria-label={`Expand diagram: ${diagram.title}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={diagram.src}
            alt={diagram.alt}
            className="note-diagram-img"
            loading="lazy"
          />
          <span className="note-diagram-zoom no-print">
            <Maximize2 size={13} />
            Zoom
          </span>
        </button>
        <figcaption className="note-diagram-caption">
          <strong>{diagram.title}:</strong> {diagram.caption}
        </figcaption>
      </figure>

      {expanded && (
        <div
          className="modal-backdrop no-print"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExpanded(false);
          }}
        >
          <div
            className="lightbox-card"
            role="dialog"
            aria-modal="true"
            aria-label={diagram.title}
          >
            <div className="modal-head" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>{diagram.title}</h3>
              <button
                type="button"
                className="modal-close"
                aria-label="Close diagram"
                onClick={() => setExpanded(false)}
              >
                <X size={18} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={diagram.src}
              alt={diagram.alt}
              className="lightbox-img"
            />
            <p className="note-diagram-caption" style={{ marginTop: 10 }}>
              {diagram.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
