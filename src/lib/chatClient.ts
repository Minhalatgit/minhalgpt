import type { ChatMessage } from "./types";

/**
 * streamChat: the ONE place the UI talks to "the bot".
 *
 * Step 1 was a mock. Now it calls our own /api/chat route, which talks to Groq.
 * The signature didn't change, so Chat.tsx didn't have to change much (the "seam" pattern).
 *
 * How the streaming works:
 *  - The server replies with a plain-text body that arrives in pieces.
 *  - `res.body` is a ReadableStream of raw bytes. `getReader()` lets us read
 *    one piece at a time, and TextDecoder turns bytes into text.
 *  - `{ stream: true }` on decode matters: a multi-byte character (e.g. an emoji)
 *    can be split across two pieces, and this tells the decoder to wait for the rest.
 */
export async function* streamChat(
  messages: ChatMessage[],
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // Send only what the server needs (role + content), not our UI ids.
    body: JSON.stringify({ messages: messages.map(({ role, content }) => ({ role, content })) }),
    signal,
  });

  if (!res.ok || !res.body) {
    // Errors come back as JSON { error: "..." } with a non-200 status.
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? `Request failed (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = decoder.decode(value, { stream: true });
      if (text) yield text;
    }
  } finally {
    reader.releaseLock();
  }
}
