@AGENTS.md

# MinhalGPT: project guide for Claude

## What this project is
A chatbot on Minhal's personal profile that answers visitors' questions about him.
It is also a **learning project**: Minhal is using it to practise LangChain, LangGraph,
RAG (including vectorless RAG), guardrails, LLM evals and monitoring.

## Teaching mode (always on)
Minhal wants to learn from every change. For **every task**:

1. **Before coding**, say briefly what you will build and which concept it shows.
2. **While coding**, add short comments on the *why* (not the obvious *what*), especially
   for AI/LLM concepts and anything Next.js- or React-specific.
3. **After coding**, explain in the reply:
   - **What** was built (files + one line each).
   - **Concepts**: the key ideas, in plain language with a small example.
   - **Why this way**: the trade-offs and at least one alternative that was considered.
   - **Try it yourself**: a small exercise or experiment Minhal can do to cement it.
4. **Append a dated entry to `LEARNING.md`** that summarises the lesson (concepts, files,
   gotchas, exercise). It is Minhal's running study log, so keep entries concise and skimmable.
5. Use real terms (e.g. "async generator", "system prompt", "BM25") but define them the
   first time they appear.
6. Prefer doing things in small, understandable steps over large opaque ones. Do not add
   abstractions or libraries that aren't needed yet; when one *is* added, explain what problem
   it solves that the plain version didn't.

## Decisions
- **LLM provider:** Groq (free tier) via `GROQ_API_KEY` in `.env.local` (never committed).
- **Model:** `openai/gpt-oss-20b` (reasoning model; use `reasoning_effort: "low"`). The free key has NO Llama chat models. Available: gpt-oss-20b/120b, qwen/qwen3.8-27b, plus `meta-llama/llama-prompt-guard-2-*` and `openai/gpt-oss-safeguard-20b` (useful for the guardrails phase).
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS v4.
- **AI orchestration:** LangChain.js (`@langchain/groq`) then LangGraph.js for multi-step flows.
- **Run locally for now**; deploy to Vercel later.
- **Profile source:** to be provided by Minhal later. Do not invent profile facts.

## Roadmap (learning phases)
1. ✅ Chat UI with a mock streaming client
2. ✅ Basic Groq call from an API route, with streaming (`groq-sdk`)
3. LangChain: prompt templates, chat models, output streaming
4. Profile content + "context stuffing" (whole profile in the prompt)
5. Vectorless RAG: structure-aware retrieval (section index / LLM-routed sections / BM25), no embeddings
6. LangGraph: agent graph (route → retrieve → answer → check)
7. Guardrails: input validation, prompt-injection defence, topic limits, output checks
8. LLM evals: golden Q&A set, LLM-as-judge, regression runs
9. Monitoring: tracing (LangSmith or Langfuse), latency/token/cost metrics
10. Deploy to Vercel + rate limiting

## Code map
- `src/app/page.tsx`: Server Component that renders `<Chat />`
- `src/components/chat/`: chat UI (`Chat`, `ChatInput`, `MessageBubble`, `TypingIndicator`, `SuggestedQuestions`)
- `src/lib/chatClient.ts`: `streamChat()`, the single seam between UI and backend (fetches `/api/chat`, reads the text stream)
- `src/app/api/chat/route.ts`: POST handler that validates input, calls Groq with streaming, pipes the text back
- `src/lib/server/`: server-only code (`groq.ts` client + model, `systemPrompt.ts`, `validateChat.ts`)
- `.env.example`: template for `.env.local` (`GROQ_API_KEY`, `GROQ_MODEL`)
- `src/lib/types.ts`: `ChatMessage` type (roles match LLM API roles)
- `LEARNING.md`: Minhal's study log, appended after every task
- `PLAN.md`: overall plan

## Commands
- `npm run dev`: local dev server at http://localhost:3000
- `npm run lint` / `npm run build`: check before saying a task is done
