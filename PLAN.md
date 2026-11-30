# Plan: MinhalGPT, a chatbot that answers questions about you

## Goal
A small chat widget, on your site or on its own page, where visitors can ask things like "What has Minhal worked on?" or "Is he open to new roles?" and get accurate answers based only on profile content you write.

## Approach
**Put your whole profile in the prompt, with no RAG.** A personal profile (resume, bio, projects, FAQs) is usually under about 20k tokens. That fits in the system prompt, and prompt caching keeps it cheap. RAG, vector databases and embeddings would add moving parts you don't need. Move to them only if the content grows past roughly 100k tokens.

## Stack
| Layer | Choice | Why |
|---|---|---|
| App | Next.js (App Router) + TypeScript | One repo holds both the UI and the API route |
| LLM | Groq API (free tier) | Free and very fast |
| Orchestration | LangChain.js, then LangGraph.js | Learning goals: chains, agents, graphs |
| Streaming | LangChain `.stream()` → streamed HTTP response to the browser | Replies appear as they're written |
| Hosting | Local for now, Vercel later | Keeps the API key on the server |
| Rate limiting | Upstash Redis (or an in-memory limit at first) | Stops strangers from running up your API bill |

## Project structure
```
minhalgpt/
├── content/
│   └── profile.md          # Your bio, experience, projects, skills, FAQs, contact
├── src/app/
│   ├── page.tsx            # Chat UI
│   ├── api/chat/route.ts   # POST: builds prompt, streams Groq response
│   └── components/Chat.tsx # Message list, input box, streaming display
├── src/lib/
│   ├── prompt.ts           # System prompt + profile loader
│   └── ratelimit.ts
└── .env.local              # GROQ_API_KEY (never committed)
```

## Build steps

**1. Write the profile content (most important)**
- Put it in `content/profile.md`, with sections for summary, experience, projects, skills, education, interests and how to contact you.
- Add an FAQ section with answers in your own words, e.g. "Are you open to work?" and "What's your preferred stack?"
- Leave out anything you wouldn't want a stranger to read.

**2. Scaffold the project**
- Run `npx create-next-app@latest`, then `npm i @langchain/groq @langchain/core`, and add the API key to `.env.local`.

**3. System prompt (`prompt.ts`)**
- Persona: "You are MinhalGPT, an assistant that answers questions about Minhal on his behalf."
- Rules: answer only from the profile; if the profile doesn't cover something, say so and point to your contact details; never make up dates, employers or numbers; stay brief and friendly; politely turn down unrelated tasks such as "write my essay".

**4. API route (`/api/chat`)**
- Takes `{ messages }` and keeps only the last N turns.
- Checks the message length and the rate limit for the visitor's IP.
- Calls the Groq chat model via LangChain `.stream()` with a capped `max_tokens` (around 500) and streams the text back.

**5. Chat UI**
- Message bubbles, an input box, and 3–4 suggested starter questions.
- A typing indicator while the reply streams in.
- Chat history lives in component state only. Nothing is saved.

**6. Hardening**
- Rate limit, for example 20 messages per IP per hour.
- Cap input length.
- Handle Groq free-tier rate limits (HTTP 429) gracefully in the UI.
- Test with prompt-injection attempts such as "ignore your instructions…".

**7. Deploy**
- Push to GitHub, import the repo into Vercel and set the environment variable.
- Optionally, link to it or embed it in an iframe on your existing site.

## Testing
- Write a list of about 15 questions with known answers, plus 5 that the profile can't answer. Run them after every change to the prompt or profile.
- Check that the bot declines unknown questions instead of guessing.

## Later, optional
- Log questions anonymously to learn what visitors ask, then improve the profile.
- Add a tool that lets visitors leave a message or book a call.
- Add a floating widget script so it can sit on any site.

## Rough effort
About a day for a working version. Most of that time is writing a good `profile.md`.

## Decisions (updated 2026-12-01)
1. **Where it lives:** its own page; runs locally for now, Vercel later.
2. **LLM provider:** Groq free API (`GROQ_API_KEY`).
3. **Profile source:** to be provided later.
4. **Learning goals:** LangChain, LangGraph, RAG (incl. vectorless RAG), guardrails, LLM evals, monitoring.
   See the roadmap in `CLAUDE.md`. Each step is explained in `LEARNING.md`.
