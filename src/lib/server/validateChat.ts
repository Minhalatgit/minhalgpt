// SERVER-SIDE VALIDATION: the first, simplest guardrail.
// The UI already limits input to 500 chars, but anyone can skip the UI and
// call POST /api/chat with curl. So the server re-checks everything and only
// passes a clean, trimmed-down message list to the LLM.
//
// (Later we could use a schema library like Zod for this. Writing it by hand
// once shows exactly what such a library does for you.)

export const MAX_USER_CHARS = 500;
const MAX_ASSISTANT_CHARS = 4000;
const MAX_MESSAGES = 10;

export interface CleanMessage {
  role: "user" | "assistant";
  content: string;
}

type Result = { ok: true; messages: CleanMessage[] } | { ok: false; error: string };

export function validateChatBody(body: unknown): Result {
  if (typeof body !== "object" || body === null || !Array.isArray((body as { messages?: unknown }).messages)) {
    return { ok: false, error: "Body must be { messages: [...] }." };
  }

  const raw = (body as { messages: unknown[] }).messages;
  if (raw.length === 0) return { ok: false, error: "messages must not be empty." };

  const messages: CleanMessage[] = [];
  for (const m of raw.slice(-MAX_MESSAGES)) {
    if (typeof m !== "object" || m === null) return { ok: false, error: "Invalid message." };
    const { role, content } = m as { role?: unknown; content?: unknown };

    // Only allow user/assistant. A client must NOT be able to send its own
    // "system" message, or it could overwrite our rules (a prompt-injection trick).
    if (role !== "user" && role !== "assistant") return { ok: false, error: "Invalid role." };
    if (typeof content !== "string" || content.trim() === "") return { ok: false, error: "Invalid content." };

    const limit = role === "user" ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS;
    if (content.length > limit) return { ok: false, error: `Message too long (max ${limit} chars).` };

    // Copy only the fields we need (drops ids or anything else the client sent).
    messages.push({ role, content });
  }

  if (messages[messages.length - 1].role !== "user") {
    return { ok: false, error: "Last message must be from the user." };
  }

  return { ok: true, messages };
}
