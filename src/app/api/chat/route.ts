import Groq from "groq-sdk";
import { GROQ_MODEL, getGroq, MissingApiKeyError } from "@/lib/server/groq";
import { SYSTEM_PROMPT } from "@/lib/server/systemPrompt";
import { validateChatBody } from "@/lib/server/validateChat";

// POST /api/chat
// Request:  { messages: [{ role: "user" | "assistant", content: string }, ...] }
// Response: a plain-text stream of the reply (or JSON { error } with a 4xx/5xx status)

export async function POST(request: Request) {
  // 1. Parse + validate input (never trust the client).
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = validateChatBody(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  // 2. Call Groq with streaming turned on.
  //    We `await` the create() call BEFORE starting our response. If Groq rejects
  //    the request (bad key, rate limit, unknown model), we find out here and can
  //    still return a proper HTTP error status. Once we start streaming, the
  //    status code (200) has already been sent and can't be changed.
  let groqStream;
  try {
    groqStream = await getGroq().chat.completions.create(
      {
        model: GROQ_MODEL,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...parsed.messages],
        stream: true,
        // Hard cap on output length: controls cost/latency and stops runaway output.
        // gpt-oss is a REASONING model: it "thinks" before answering, and those
        // hidden thinking tokens count against this cap too. So we leave headroom
        // (1024) and keep thinking short with reasoning_effort: "low".
        max_completion_tokens: 1024,
        reasoning_effort: "low",
        // Don't send the thinking text back; we only want the final answer.
        include_reasoning: false,
        // Temperature = randomness. 0 = most predictable, ~1 = creative.
        // For factual Q&A about a person we want it low.
        temperature: 0.3,
      },
      // If the visitor presses Stop (or closes the tab), the browser aborts the
      // fetch, request.signal fires, and we cancel the Groq call too (saves tokens).
      { signal: request.signal },
    );
  } catch (err) {
    return errorResponse(err);
  }

  // 3. Pipe Groq's chunks into our own response stream.
  //    Groq sends "chunks" shaped like { choices: [{ delta: { content: "Hel" } }] }.
  //    We forward only the text, so the browser receives plain text.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of groqStream) {
          const text = chunk.choices[0]?.delta?.content;
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.close();
      } catch (err) {
        // Mid-stream failure: tell the client the stream broke.
        if (!request.signal.aborted) console.error("[api/chat] stream error:", err);
        controller.error(err);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

// Map errors to safe, user-friendly messages. Never send raw error details or
// keys to the browser; log the details on the server instead.
function errorResponse(err: unknown) {
  if (err instanceof MissingApiKeyError) {
    console.error("[api/chat]", err.message);
    return Response.json({ error: "Server is missing its API key." }, { status: 500 });
  }
  if (err instanceof Groq.APIError) {
    console.error(`[api/chat] Groq API error ${err.status}:`, err.message);
    if (err.status === 429) {
      return Response.json({ error: "Too many requests right now. Please wait a moment and try again." }, { status: 429 });
    }
    if (err.status === 401) {
      return Response.json({ error: "Server API key is invalid." }, { status: 500 });
    }
  } else {
    console.error("[api/chat] unexpected error:", err);
  }
  return Response.json({ error: "The AI service failed. Please try again." }, { status: 502 });
}
