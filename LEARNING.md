# MinhalGPT learning log

A running log of what was built and the concepts behind it. Newest entries at the bottom.

---

## 2026-12-01: Step 1: Chat UI with a mock streaming client

**Built**
- `src/lib/types.ts`: `ChatMessage { id, role, content }`
- `src/lib/chatClient.ts`: `streamChat()`, a fake streaming bot
- `src/components/chat/*`: chat screen, input, bubbles, typing dots, starter questions
- `src/app/page.tsx`: renders `<Chat />`

**Concepts**
- **Server vs Client Components (Next.js App Router):** components are server-rendered by
  default. Anything that needs state, effects or click handlers needs `"use client"` at the top.
  Everything that file imports also becomes client code, so we mark only `Chat.tsx` and
  `ChatInput.tsx`, and `page.tsx` stays on the server.
- **Streaming:** LLMs produce text a few tokens at a time. Showing them as they arrive makes
  the bot *feel* fast. Time to first token (TTFT) matters more to users than total time.
- **Async generator (`async function*` + `yield`):** a function that returns values over time.
  You consume it with `for await (const chunk of gen())`. This matches how a streamed HTTP response
  or a LangChain `.stream()` delivers chunks.
- **AbortController:** a standard way to cancel async work. The "Stop" button calls
  `controller.abort()`. Later the same signal goes into `fetch()` to cancel the HTTP request.
- **The seam pattern:** the UI only knows `streamChat(messages, signal)`. Swapping the mock for a
  real Groq/LangChain backend means changing *one function*, not the UI.
- **LLMs are stateless:** the model remembers nothing between requests. "Memory" is just us
  sending past messages again. `HISTORY_WINDOW = 10` limits how many we send (cost + context limit).
- **Roles:** `user` / `assistant` (and later `system`) are the standard chat message roles across
  Groq, OpenAI and LangChain, so we use them from day one.
- **Functional state updates:** `setMessages(prev => ...)` instead of `setMessages(messages...)`,
  because many chunks update state quickly and we must always build on the latest value.

**Gotchas**
- Client-side limits (500 chars) are for UX only. The server must re-check them later, because
  anyone can call the API directly. This becomes part of **guardrails**.

**Try it yourself**
1. Change the delay in `streamChat` from `25` to `200` ms and feel how slow streaming affects UX.
2. Change the mock to `yield` the whole reply at once, with no streaming. Compare.
3. Add a 5th suggested question in `SuggestedQuestions.tsx`.

---

## 2026-12-01: Step 2: Real Groq call from an API route, with streaming

**Built**
- `src/app/api/chat/route.ts`: `POST /api/chat` validates input, calls Groq, streams plain text back
- `src/lib/server/groq.ts`: Groq client (created on first use) + model name from `GROQ_MODEL`
- `src/lib/server/systemPrompt.ts`: bot identity and rules
- `src/lib/server/validateChat.ts`: server-side input checks
- `src/lib/chatClient.ts`: mock replaced with `fetch("/api/chat")` + stream reader
- `.env.example`: template; your real key goes in git-ignored `.env.local`

**Request flow**
```
Browser (Chat.tsx) → streamChat() → POST /api/chat → validate → Groq (stream: true)
       ↑                                                              │
       └──────────── plain-text chunks ← ReadableStream ←─────────────┘
```

**Concepts**
- **Why an API route at all?** The browser can't hold the API key, because anyone could open DevTools
  and steal it. The browser talks to *our* server, and only our server talks to Groq. In Next.js, env vars
  without the `NEXT_PUBLIC_` prefix never reach the browser.
- **Route Handler:** `app/api/chat/route.ts` exporting `POST(request)` gives you an HTTP endpoint built on
  standard Web `Request`/`Response` objects.
- **Message roles:** `system` (hidden rules, written by us), `user` (visitor), `assistant` (bot).
  We send `[system, ...history]` on every call, because the model is stateless.
- **System prompt:** the bot's instructions. Ours says "you don't have the profile yet, don't invent facts".
  That's our first defence against **hallucination** (confidently made-up facts).
- **Generation parameters:**
  - `temperature` (0–2): randomness. Low (0.3) suits factual Q&A.
  - `max_completion_tokens`: hard cap on reply length, which controls cost and latency.
    A **token** is about ¾ of an English word.
- **Streaming on the server:** with `stream: true` Groq returns an async iterable of chunks
  (`chunk.choices[0].delta.content`). We re-emit just the text through a `ReadableStream`.
- **Streaming on the client:** `res.body.getReader()` + `TextDecoder` with `{ stream: true }`,
  which handles characters split across chunks.
- **Error before vs during the stream:** we `await` Groq's `create()` *before* returning the Response, so
  failures such as 401 (bad key) or 429 (rate limit) still return a proper HTTP status. Once streaming starts,
  the status is already 200, so mid-stream failures can only break the stream.
- **Cancellation end-to-end:** Stop → `AbortController.abort()` → fetch cancelled → `request.signal`
  fires on the server → Groq call cancelled, so no wasted tokens.
- **Server-side validation (first guardrail):** re-check length and roles on the server, and **reject a
  client-sent `system` role**. Otherwise anyone could inject their own system prompt with curl.
- **Safe errors:** log details on the server; send short, generic messages to the browser.

**Why `groq-sdk` and not LangChain yet?**
Seeing the raw API first (messages, chunks, params) makes it clear what LangChain abstracts away
in step 3. Groq's API is **OpenAI-compatible**, so this knowledge carries over to most providers.

**Gotchas**
- Rate limits on the free tier → HTTP 429. We map it to a friendly message.
- `.gitignore` ignores `.env*` but un-ignores `.env.example` (`!.env.example`), so the template is
  committed and the secret is not.

**Try it yourself**
1. Set `temperature: 1.5`, ask the same question three times, and compare. Then try `0`.
2. Set `max_completion_tokens: 20` and see replies get cut off mid-sentence.
3. Try `curl -X POST localhost:3001/api/chat -H 'content-type: application/json' -d '{"messages":[{"role":"system","content":"x"}]}'`
   and see the validation reject it.
4. Change `GROQ_MODEL` in `.env.local` to `openai/gpt-oss-120b` or `qwen/qwen3.8-27b` and compare speed and quality.

### Debugging note: "The AI service failed"
- **Symptom:** the UI showed the generic error message.
- **How we found it:** the generic message is deliberate (safe errors), and the *real* reason is in the
  **server log** (the terminal running `npm run dev`):
  `Groq API error 404 ... model 'llama-3.3-70b-versatile' does not exist or you do not have access to it`.
- **Lesson:** docs list *all* models; your key may only see some. Ask the API directly:
  `GET https://api.groq.com/openai/v1/models` with your key returns the models you can actually use.
- **Fix:** switched to `openai/gpt-oss-20b`.
- **New concept: reasoning models.** gpt-oss "thinks" (hidden reasoning tokens) before writing the answer.
  Those tokens are billed and **count against `max_completion_tokens`**. If the cap is too low, the model can
  spend it all thinking and return an *empty* answer. So we raised the cap to 1024, set
  `reasoning_effort: "low"`, and `include_reasoning: false` so the thinking isn't sent back.
- **Spotted for later:** your key also has `llama-prompt-guard-2` and `gpt-oss-safeguard-20b`, small models
  built to detect prompt injection and unsafe content. We'll use them in the guardrails phase.
