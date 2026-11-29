import { NextRequest, NextResponse } from "next/server";
import { GEMINI_MODEL, generateQuestionsWithGemini } from "@/lib/gemini";
import type {
  Difficulty,
  GenerateRequestPayload,
  QuestionStyle,
} from "@/types/quiz";

const ALLOWED_DIFFICULTIES = new Set<Difficulty>([
  "foundational",
  "exam",
  "hard",
]);
const ALLOWED_STYLES = new Set<QuestionStyle>([
  "conceptual",
  "cli",
  "math",
  "troubleshooting",
]);

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: Partial<GenerateRequestPayload>;
  try {
    body = (await req.json()) as Partial<GenerateRequestPayload>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const moduleIds = Array.isArray(body.moduleIds)
    ? Array.from(
        new Set(
          body.moduleIds.filter(
            (id): id is number => Number.isInteger(id) && id >= 1 && id <= 17,
          ),
        ),
      )
    : [];

  if (moduleIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one valid module (1–17)." },
      { status: 400 },
    );
  }

  const rawCount = typeof body.count === "number" ? Math.round(body.count) : 5;
  const count = Math.min(20, Math.max(1, rawCount));

  const difficulty: Difficulty = ALLOWED_DIFFICULTIES.has(
    body.difficulty as Difficulty,
  )
    ? (body.difficulty as Difficulty)
    : "exam";

  const styles: QuestionStyle[] = Array.isArray(body.styles)
    ? (body.styles.filter((s) =>
        ALLOWED_STYLES.has(s as QuestionStyle),
      ) as QuestionStyle[])
    : [];
  const effectiveStyles: QuestionStyle[] =
    styles.length > 0
      ? styles
      : ["conceptual", "cli", "math", "troubleshooting"];

  const excludeStems = Array.isArray(body.excludeStems)
    ? body.excludeStems.filter((s): s is string => typeof s === "string")
    : [];

  const headerKey = req.headers.get("x-gemini-api-key")?.trim() ?? "";
  const apiKey = process.env.GEMINI_API_KEY?.trim() || headerKey;

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key configured. Set GEMINI_API_KEY in your Vercel environment variables or add a personal key in Settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 },
    );
  }

  try {
    const questions = await generateQuestionsWithGemini({
      apiKey,
      moduleIds,
      count,
      difficulty,
      styles: effectiveStyles,
      excludeStems,
    });

    return NextResponse.json({
      questions,
      generatedAt: new Date().toISOString(),
      model: GEMINI_MODEL,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate questions.";
    const lower = message.toLowerCase();
    if (
      lower.includes("api key") ||
      lower.includes("401") ||
      lower.includes("permission")
    ) {
      return NextResponse.json(
        { error: "Gemini API key was rejected. Check your key in Vercel or Settings." },
        { status: 401 },
      );
    }
    if (lower.includes("429") || lower.includes("quota") || lower.includes("rate")) {
      return NextResponse.json(
        { error: "Gemini API rate limit reached. Wait a moment and try again." },
        { status: 429 },
      );
    }
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
