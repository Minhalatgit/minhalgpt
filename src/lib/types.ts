// The shape of one chat message.
// We use the same "role" names that LLM APIs (Groq, OpenAI, LangChain) use,
// so later we can send this array to the backend with almost no conversion.
export type Role = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
}
