import { connection, NextResponse } from "next/server";
import { curriculum } from "@/lib/curriculum";

export async function GET() {
  await connection();
  return NextResponse.json({
    ok: true,
    serverKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    moduleCount: curriculum.modules.length,
    course: curriculum.course,
  });
}
