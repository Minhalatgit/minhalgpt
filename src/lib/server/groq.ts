import Groq from "groq-sdk";

// SECURITY: this file must only ever be imported by server code (API routes).
// process.env.GROQ_API_KEY has no NEXT_PUBLIC_ prefix, so Next.js never puts it
// in the browser bundle. That's what keeps the key secret: the browser talks to
// OUR /api/chat route, and only our server talks to Groq.

export const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

// Create the client lazily (on first use) so a missing key gives a clear error
// at request time instead of crashing the whole app at startup.
let client: Groq | null = null;

export function getGroq(): Groq {
  if (!process.env.GROQ_API_KEY) {
    throw new MissingApiKeyError();
  }
  client ??= new Groq({ apiKey: process.env.GROQ_API_KEY });
  return client;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super("GROQ_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  }
}
