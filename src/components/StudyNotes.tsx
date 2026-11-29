"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Printer,
  Search,
  Sparkles,
} from "lucide-react";
import { NoteDiagram } from "@/components/NoteDiagram";
import { curriculum } from "@/lib/curriculum";
import { getSectionDiagram } from "@/lib/diagrams";
import {
  contentToNoteBullets,
  estimateReadMinutes,
  searchModules,
} from "@/lib/notes";

interface StudyNotesProps {
  readModules: number[];
  onToggleRead: (moduleId: number) => void;
  onPracticeModule: (moduleId: number) => void;
}

type ViewMode = "notes" | "original";

const INLINE_TECH_REGEX =
  /(\b\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\b|\/\d{1,2}\b|\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}\b|\b(?:IPv4|IPv6|OSI|TCP\/IP|TCP|UDP|ICMPv4|ICMPv6|ICMP|ARP|ND|SLAAC|DHCPv6|DHCP|DNS|HTTP|HTTPS|FTP|TFTP|SMTP|POP3|IMAP|SSH|Telnet|VLAN|LAN|WAN|SOHO|QoS|ACL|IPS|VPN|BYOD|WISP|MAC|CSMA\/CD|CSMA\/CA|LLC|NIC|MTU|TTL|MSS|NAT|PAT|VLSM|CIDR|EUI-64|IOS|CLI|SVI|CCNA)\b)/g;

function renderHighlightedText(text: string, query: string) {
  const trimmedQuery = query.trim();
  const parts = text.split(INLINE_TECH_REGEX);

  return parts.map((part, idx) => {
    const isTech = idx % 2 === 1;
    const renderQueryMatch = (str: string) => {
      if (!trimmedQuery) return str;
      const escaped = trimmedQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const segs = str.split(new RegExp(`(${escaped})`, "gi"));
      return segs.map((seg, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="note-search-hit">
            {seg}
          </mark>
        ) : (
          seg
        ),
      );
    };

    if (isTech) {
      return (
        <span key={idx} className="note-term">
          {renderQueryMatch(part)}
        </span>
      );
    }
    return <span key={idx}>{renderQueryMatch(part)}</span>;
  });
}

export function StudyNotes({
  readModules,
  onToggleRead,
  onPracticeModule,
}: StudyNotesProps) {
  const [selectedId, setSelectedId] = useState<number>(1);
  const [query, setQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("notes");

  const searchResults = useMemo(
    () => searchModules(curriculum.modules, query),
    [query],
  );

  const activeModule = useMemo(() => {
    const direct = searchResults.find((r) => r.module.id === selectedId);
    if (direct) return direct.module;
    return searchResults[0]?.module ?? curriculum.modules[0];
  }, [searchResults, selectedId]);

  const activeIndex = curriculum.modules.findIndex(
    (m) => m.id === activeModule.id,
  );
  const prevModule = activeIndex > 0 ? curriculum.modules[activeIndex - 1] : null;
  const nextModule =
    activeIndex >= 0 && activeIndex < curriculum.modules.length - 1
      ? curriculum.modules[activeIndex + 1]
      : null;

  const isRead = readModules.includes(activeModule.id);
  const readMinutes = estimateReadMinutes(activeModule.wordCount);

  return (
    <section>
      <div className="page-header no-print">
        <div>
          <h1>Study Notes</h1>
          <p>
            All 17 Cisco NetAcad CCNA 1 module summaries formatted into
            scannable study notes.
          </p>
        </div>
        <div className="stat-sub" style={{ fontSize: 13 }}>
          <strong>{readModules.length} / 17</strong> modules marked as studied
        </div>
      </div>

      <div className="notes-layout">
        {/* Left Sidebar: Search + Module Index */}
        <aside className="notes-sidebar no-print">
          <div className="notes-search-wrap">
            <Search size={15} className="notes-search-icon" />
            <input
              id="notes-search-input"
              type="search"
              className="notes-search-input"
              placeholder="Search all 17 modules (e.g. ARP, /24, VLAN)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="notes-module-list" role="navigation" aria-label="Module notes index">
            {searchResults.length === 0 ? (
              <div className="notes-empty">
                No modules match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              searchResults.map(({ module: mod, matchCount }) => {
                const modRead = readModules.includes(mod.id);
                const isActive = mod.id === activeModule.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    id={`notes-mod-${mod.id}`}
                    className={`notes-module-btn ${isActive ? "active" : ""}`}
                    onClick={() => setSelectedId(mod.id)}
                  >
                    <span className="notes-mod-status" aria-hidden="true">
                      {modRead ? (
                        <CheckCircle2
                          size={15}
                          style={{ color: "var(--success)" }}
                        />
                      ) : (
                        <Circle size={15} style={{ color: "var(--border-strong)" }} />
                      )}
                    </span>
                    <span className="notes-mod-info">
                      <span className="notes-mod-num">
                        Mod {String(mod.id).padStart(2, "0")}
                      </span>
                      <span className="notes-mod-title">{mod.title}</span>
                    </span>
                    {query.trim() && matchCount > 0 && (
                      <span className="notes-match-pill">{matchCount}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Canvas: Note Content */}
        <article className="notes-article">
          <div className="notes-article-header">
            <div>
              <div className="notes-meta-row">
                <span className="module-num">
                  MODULE {activeModule.id} · {activeModule.sectionCode}
                </span>
                <span className="module-meta">
                  {activeModule.sections.length} topic
                  {activeModule.sections.length === 1 ? "" : "s"} ·{" "}
                  {activeModule.wordCount} words · ~{readMinutes} min read
                </span>
              </div>
              <h2 className="notes-article-title">{activeModule.title}</h2>
            </div>

            <div className="notes-toolbar no-print">
              <div className="segmented" style={{ minWidth: 210 }}>
                <button
                  type="button"
                  id="notes-mode-bullets"
                  className={`seg-btn ${viewMode === "notes" ? "active" : ""}`}
                  onClick={() => setViewMode("notes")}
                >
                  Bullet Notes
                </button>
                <button
                  type="button"
                  id="notes-mode-original"
                  className={`seg-btn ${viewMode === "original" ? "active" : ""}`}
                  onClick={() => setViewMode("original")}
                >
                  Original Text
                </button>
              </div>

              <button
                type="button"
                id="notes-mark-read-btn"
                className={`btn btn-sm ${isRead ? "btn-read" : ""}`}
                onClick={() => onToggleRead(activeModule.id)}
              >
                <CheckCircle2 size={14} />
                {isRead ? "Studied" : "Mark as Studied"}
              </button>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => window.print()}
                title="Print or save this module's notes as PDF"
              >
                <Printer size={14} />
                Print
              </button>

              <button
                type="button"
                id="notes-quiz-module-btn"
                className="btn btn-sm btn-primary"
                onClick={() => onPracticeModule(activeModule.id)}
              >
                <Sparkles size={14} />
                Quiz Module {activeModule.id}
              </button>
            </div>
          </div>

          {activeModule.sections.length > 1 && (
            <div className="note-jump-bar no-print" aria-label="Jump to topic">
              {activeModule.sections.map((sec, idx) => (
                <a
                  key={idx}
                  href={`#note-sec-${activeModule.id}-${idx}`}
                  className="note-jump-pill"
                >
                  {sec.heading}
                </a>
              ))}
            </div>
          )}

          <div className="note-sections-stack">
            {activeModule.sections.map((sec, idx) => {
              const bullets = contentToNoteBullets(sec.content);
              const diagram = getSectionDiagram(activeModule.id, sec.heading);
              return (
                <section
                  key={`${activeModule.id}-${idx}`}
                  id={`note-sec-${activeModule.id}-${idx}`}
                  className="note-section-card"
                >
                  <div className="note-section-head">
                    <span className="note-section-index">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h3 className="note-section-title">
                      {renderHighlightedText(sec.heading, query)}
                    </h3>
                  </div>

                  {diagram && <NoteDiagram diagram={diagram} />}

                  {viewMode === "notes" ? (
                    <ul className="note-bullets">
                      {bullets.map((b, bIdx) => (
                        <li
                          key={bIdx}
                          className={b.isSubItem ? "note-sub-item" : ""}
                        >
                          {renderHighlightedText(b.text, query)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="note-prose">
                      {renderHighlightedText(sec.content, query)}
                    </p>
                  )}
                </section>
              );
            })}
          </div>

          <div className="notes-pager no-print">
            {prevModule ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSelectedId(prevModule.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <ChevronLeft size={15} />
                Mod {prevModule.id}: {prevModule.title}
              </button>
            ) : (
              <span />
            )}

            {nextModule && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSelectedId(nextModule.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Mod {nextModule.id}: {nextModule.title}
                <ChevronRight size={15} />
              </button>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
