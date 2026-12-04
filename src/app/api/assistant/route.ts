import { NextResponse } from "next/server";
import { generateCityAssistantReply } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const prompt = String(body.prompt || "").trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt cannot be empty" },
        { status: 400 }
      );
    }

    const result = await generateCityAssistantReply(prompt);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Assistant error:", err);
    return NextResponse.json(
      { error: "City Assistant failed to generate a response" },
      { status: 500 }
    );
  }
}
