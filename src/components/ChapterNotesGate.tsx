"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Sparkles,
} from "lucide-react";
import { NoteDiagram } from "@/components/NoteDiagram";
import { getSectionDiagram } from "@/lib/diagrams";
import { contentToNoteBullets, estimateReadMinutes } from "@/lib/notes";
import type { Difficulty, ModuleCurriculum } from "@/types/quiz";

interface ChapterNotesGateProps {
  module: ModuleCurriculum;
  count: number;
  difficulty: Difficulty;
  cachedCount: number;
  hasApiKey: boolean;
  isGenerating: boolean;
  onChangeCount: (n: number) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onBack: () => void;
  onStartMcq: () => void;
  onStartCached: () => void;
}

const INLINE_TECH_REGEX =
  /(\b\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?\b|\/\d{1,2}\b|\b(?:[0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}\b|\b(?:IPv4|IPv6|OSI|TCP\/IP|TCP|UDP|ICMPv4|ICMPv6|ICMP|ARP|ND|SLAAC|DHCPv6|DHCP|DNS|HTTP|HTTPS|FTP|TFTP|SMTP|POP3|IMAP|SSH|Telnet|VLAN|LAN|WAN|SOHO|QoS|ACL|IPS|VPN|BYOD|WISP|MAC|CSMA\/CD|CSMA\/CA|LLC|NIC|MTU|TTL|MSS|NAT|PAT|VLSM|CIDR|EUI-64|IOS|CLI|SVI|CCNA)\b)/g;

function formatTerms(text: string) {
  return text.split(INLINE_TECH_REGEX).map((part, idx) =>
    idx % 2 === 1 ? (
      <span key={idx} className="note-term">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function ChapterNotesGate({
  module,
  count,
  difficulty,
  cachedCount,
  hasApiKey,
  isGenerating,
  onChangeCount,
  onChangeDifficulty,
  onBack,
  onStartMcq,
  onStartCached,
}: ChapterNotesGateProps) {
  const [viewMode, setViewMode] = useState<"notes" | "original">("notes");
  const [checkedSections, setCheckedSections] = useState<number[]>([]);

  const readMinutes = estimateReadMinutes(module.wordCount);
  const totalSections = module.sections.length;
  const checkedCount = checkedSections.length;
  const progressPct =
    totalSections > 0 ? Math.round((checkedCount / totalSections) * 100) : 100;

  function toggleSection(idx: number) {
    setCheckedSections((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx],
    );
  }

  return (
    <section className="quiz-shell">
      <div className="quiz-topbar">
        <button type="button" className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={14} />
          Back to Modules
        </button>
        <span className="quiz-progress-meta">
          Step 1 of 2 · Quick Chapter Review (~{readMinutes} min)
        </span>
      </div>

      <div className="notes-article-header" style={{ marginBottom: 16 }}>
        <div>
          <div className="notes-meta-row">
            <span className="module-num">
              MODULE {module.id} · {module.sectionCode}
            </span>
            <span className="module-meta">
              {checkedCount}/{totalSections} topics checked off
            </span>
          </div>
          <h1 className="notes-article-title">{module.title}</h1>
        </div>

        <div className="progress-track">
          <div
            className={`progress-fill ${progressPct === 100 ? "pass" : ""}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="notes-toolbar">
          <div className="segmented" style={{ minWidth: 210 }}>
            <button
              type="button"
              className={`seg-btn ${viewMode === "notes" ? "active" : ""}`}
              onClick={() => setViewMode("notes")}
            >
              Bullet Notes
            </button>
            <button
              type="button"
              className={`seg-btn ${viewMode === "original" ? "active" : ""}`}
              onClick={() => setViewMode("original")}
            >
              Original Text
            </button>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              setCheckedSections(
                checkedCount === totalSections
                  ? []
                  : module.sections.map((_, i) => i),
              )
            }
          >
            {checkedCount === totalSections
              ? "Uncheck All"
              : "Check Off All Topics"}
          </button>
        </div>
      </div>

      <div className="note-sections-stack" style={{ marginBottom: 20 }}>
        {module.sections.map((sec, idx) => {
          const isChecked = checkedSections.includes(idx);
          const bullets = contentToNoteBullets(sec.content);
          const diagram = getSectionDiagram(module.id, sec.heading);
          return (
            <section
              key={idx}
              className={`note-section-card ${isChecked ? "note-section-done" : ""}`}
            >
              <div
                className="note-section-head"
                style={{ justifyContent: "space-between" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="note-section-index">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h2 className="note-section-title">{sec.heading}</h2>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${isChecked ? "btn-read" : ""}`}
                  onClick={() => toggleSection(idx)}
                >
                  {isChecked ? (
                    <>
                      <CheckCircle2 size={14} /> Reviewed
                    </>
                  ) : (
                    <>
                      <Circle size={14} /> Mark Reviewed
                    </>
                  )}
                </button>
              </div>

              {diagram && <NoteDiagram diagram={diagram} />}

              {viewMode === "notes" ? (
                <ul className="note-bullets">
                  {bullets.map((b, bIdx) => (
                    <li
                      key={bIdx}
                      className={b.isSubItem ? "note-sub-item" : ""}
                    >
                      {formatTerms(b.text)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="note-prose">{formatTerms(sec.content)}</p>
              )}
            </section>
          );
        })}
      </div>

      <div className="chapter-gate-footer">
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: 16 }}>
            Ready for the Module {module.id} MCQ?
          </h2>
          <p className="panel-desc" style={{ margin: 0 }}>
            Continuing marks this chapter as studied and launches your quiz.
          </p>
        </div>

        <div className="modal-options-row" style={{ margin: "14px 0" }}>
          <div className="field" style={{ marginBottom: 0, flex: 1 }}>
            <span className="field-label">Questions</span>
            <div className="segmented">
              {[5, 10, 15].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`seg-btn ${count === n ? "active" : ""}`}
                  onClick={() => onChangeCount(n)}
                >
                  {n} Qs
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0, flex: 1 }}>
            <span className="field-label">Difficulty</span>
            <div className="segmented">
              {(
                [
                  ["foundational", "Easy"],
                  ["exam", "Exam"],
                  ["hard", "Hard"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`seg-btn ${difficulty === val ? "active" : ""}`}
                  onClick={() => onChangeDifficulty(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            id="chapter-gate-start-mcq-btn"
            className="btn btn-primary"
            disabled={isGenerating || !hasApiKey}
            onClick={onStartMcq}
          >
            {isGenerating ? (
              <>
                <span className="spinner" />
                Generating Module {module.id} MCQ...
              </>
            ) : (
              <>
                <Sparkles size={15} />
                Done Reviewing — Start Chapter MCQ ({count} Qs)
                <ArrowRight size={15} />
              </>
            )}
          </button>

          {cachedCount > 0 && (
            <button
              type="button"
              className="btn"
              disabled={isGenerating}
              onClick={onStartCached}
            >
              Practice Cached Set ({Math.min(count, cachedCount)})
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
