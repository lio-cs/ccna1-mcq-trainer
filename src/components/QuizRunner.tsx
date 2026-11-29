"use client";

import { useCallback, useEffect, useState } from "react";
import { isAnswerCorrect } from "@/lib/grading";
import type { AnsweredRecord, Question } from "@/types/quiz";
import { QuestionCard } from "@/components/QuestionCard";

interface QuizRunnerProps {
  title: string;
  questions: Question[];
  onComplete: (records: AnsweredRecord[]) => void;
  onExit: () => void;
}

export function QuizRunner({
  title,
  questions,
  onComplete,
  onExit,
}: QuizRunnerProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [records, setRecords] = useState<AnsweredRecord[]>([]);

  const current = questions[index];
  const isLast = index === questions.length - 1;

  const handleToggle = useCallback(
    (optIdx: number) => {
      if (submitted || !current) return;
      if (current.multiSelect) {
        setSelected((prev) =>
          prev.includes(optIdx)
            ? prev.filter((i) => i !== optIdx)
            : [...prev, optIdx],
        );
      } else {
        setSelected([optIdx]);
      }
    },
    [submitted, current],
  );

  const handleSubmit = useCallback(() => {
    if (submitted || !current || selected.length === 0) return;
    const correct = isAnswerCorrect(selected, current.correctIndices);
    setSubmitted(true);
    setLastCorrect(correct);
    setRecords((prev) => [
      ...prev,
      {
        question: current,
        selectedIndices: selected,
        isCorrect: correct,
      },
    ]);
  }, [submitted, current, selected]);

  const handleNext = useCallback(() => {
    if (!submitted) return;
    if (isLast) {
      onComplete(records);
    } else {
      setIndex((i) => i + 1);
      setSelected([]);
      setSubmitted(false);
      setLastCorrect(null);
    }
  }, [submitted, isLast, onComplete, records]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!current) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key >= "1" && e.key <= String(current.options.length)) {
        const idx = Number(e.key) - 1;
        handleToggle(idx);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (!submitted && selected.length > 0) {
          handleSubmit();
        } else if (submitted) {
          handleNext();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, handleToggle, handleSubmit, handleNext, submitted, selected]);

  if (!current) return null;

  const progressPct = Math.round(
    ((index + (submitted ? 1 : 0)) / questions.length) * 100,
  );
  const runningCorrect = records.filter((r) => r.isCorrect).length;

  return (
    <section className="quiz-shell">
      <div className="quiz-topbar">
        <div>
          <strong style={{ fontSize: 15 }}>{title}</strong>
          <div className="quiz-progress-meta">
            Question {index + 1} of {questions.length} · Score: {runningCorrect}
            /{records.length}
          </div>
        </div>
        <button type="button" className="btn btn-sm" onClick={onExit}>
          Exit Session
        </button>
      </div>

      <div className="progress-track" style={{ marginBottom: 18 }}>
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <QuestionCard
        question={current}
        selectedIndices={selected}
        submitted={submitted}
        isCorrect={lastCorrect}
        onToggleOption={handleToggle}
        onSubmit={handleSubmit}
        onNext={handleNext}
        isLast={isLast}
      />
    </section>
  );
}
