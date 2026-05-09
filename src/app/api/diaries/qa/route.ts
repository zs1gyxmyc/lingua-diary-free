import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  addQaMessage,
  getQaMessages,
  deleteQaMessagePair,
} from "@/lib/db/queries/diaries";
import { db } from "@/lib/db/client";
import { translations } from "@/lib/db/schema/translations";
import { diaries } from "@/lib/db/schema/diaries";
import { qaMessages } from "@/lib/db/schema/qa-messages";
import { eq } from "drizzle-orm";
import { readProviderConfig, aiChatStream } from "@/lib/server/ai-router";

// Helper: verify user owns the translation
async function verifyOwnership(translationId: number, userId: string) {
  const [transRow] = await db
    .select()
    .from(translations)
    .where(eq(translations.id, translationId))
    .limit(1);
  if (!transRow) return null;
  const [diaryRow] = await db
    .select()
    .from(diaries)
    .where(eq(diaries.id, transRow.diaryId))
    .limit(1);
  if (!diaryRow || diaryRow.userId !== userId) return null;
  return { transRow, diaryRow };
}

// POST — ask a question (streaming)
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;
  const aiConfig = readProviderConfig(request, "ai");

  const { translationId, question, retryFromPairIndex } = await request.json();
  if (!translationId || !question) {
    return new Response(JSON.stringify({ error: "translationId and question required" }), {
      status: 400,
    });
  }

  const ownership = await verifyOwnership(translationId, userId);
  if (!ownership) {
    return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
  }
  const { transRow, diaryRow } = ownership;

  // If retrying, delete the old pair first
  if (typeof retryFromPairIndex === "number" && retryFromPairIndex >= 0) {
    await deleteQaMessagePair(translationId, retryFromPairIndex);
  }

  const history = await getQaMessages(translationId);
  await addQaMessage({ translationId, role: "user", content: question });

  const systemPrompt = `You are a professional ${transRow.langName} language teacher helping a student understand a translated diary entry.

Original diary content:
"${diaryRow?.content ?? ""}"

${transRow.langName} translation:
"${transRow.translatedText}"

Answer questions about this text. Explain grammar, vocabulary, pronunciation, and cultural nuances. Always respond in Chinese (中文). Be educational, clear, and encouraging.`;

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt },
    ...history.slice(-8).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user", content: question },
  ];

  const stream = await aiChatStream(aiConfig, messages);

  const encoder = new TextEncoder();
  let fullResponse = "";

  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const delta of stream) {
          if (delta) {
            fullResponse += delta;
            controller.enqueue(encoder.encode(delta));
          }
        }
        await addQaMessage({ translationId, role: "assistant", content: fullResponse });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// DELETE — delete a single Q&A pair OR clear all
export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;
  const { id: userId } = auth.user;

  const { translationId, pairIndex } = await request.json();
  if (!translationId) {
    return NextResponse.json({ error: "translationId required" }, { status: 400 });
  }

  const ownership = await verifyOwnership(translationId, userId);
  if (!ownership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (typeof pairIndex === "number") {
    // Delete single pair
    await deleteQaMessagePair(translationId, pairIndex);
  } else {
    // Delete all
    await db.delete(qaMessages).where(eq(qaMessages.translationId, translationId));
  }

  return NextResponse.json({ ok: true });
}
