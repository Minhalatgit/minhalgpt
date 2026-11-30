"use client";
// ^ Marks this as a Client Component: it runs in the browser so it can use
//   state (useState), refs, and event handlers. page.tsx stays a Server Component.

import { useEffect, useRef, useState } from "react";
import { streamChat } from "@/lib/chatClient";
import type { ChatMessage } from "@/lib/types";
import { ChatInput } from "./ChatInput";
import { MessageBubble } from "./MessageBubble";
import { SuggestedQuestions } from "./SuggestedQuestions";
import { TypingIndicator } from "./TypingIndicator";

// How many past messages we send as context. LLMs are stateless: they only
// "remember" what we send in each request, so we pick a window to control cost.
const HISTORY_WINDOW = 10;

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the newest message whenever messages change.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text: string) {
    setError(null);

    const userMsg: ChatMessage = { id: crypto.randomUUID(), role: "user", content: text };
    const assistantId = crypto.randomUUID();
    const history = [...messages, userMsg].slice(-HISTORY_WINDOW);

    // Add the user message plus an EMPTY assistant message we will fill in
    // chunk by chunk as the stream arrives.
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: "assistant", content: "" }]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      for await (const chunk of streamChat(history, controller.signal)) {
        // Functional update (prev => ...) so we always build on the latest state,
        // even though many updates happen in quick succession.
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
        );
      }
    } catch (err) {
      // Pressing Stop aborts the fetch, which throws. That's expected, not an error.
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      // If nothing arrived (e.g. stopped instantly or failed), drop the empty bubble.
      setMessages((prev) => prev.filter((m) => !(m.id === assistantId && m.content === "")));
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function reset() {
    stop();
    setMessages([]);
    setError(null);
  }

  const last = messages[messages.length - 1];
  const waitingForFirstToken = isStreaming && last?.role === "assistant" && last.content === "";

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600 font-semibold text-white">
            M
          </div>
          <div>
            <h1 className="text-sm font-semibold">MinhalGPT</h1>
            <p className="text-xs text-zinc-500">Ask me anything about Minhal</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={reset}
            className="rounded-lg px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            New chat
          </button>
        )}
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
          {messages.length === 0 ? (
            <div className="mt-16 flex flex-col gap-6">
              <div className="text-center">
                <h2 className="text-2xl font-semibold">Hi, I&apos;m MinhalGPT 👋</h2>
                <p className="mt-2 text-sm text-zinc-500">
                  I can answer questions about Minhal&apos;s work, projects and skills.
                </p>
              </div>
              <SuggestedQuestions onPick={send} />
            </div>
          ) : (
            messages
              .filter((m) => m.content !== "")
              .map((m) => <MessageBubble key={m.id} message={m} />)
          )}
          {waitingForFirstToken && <TypingIndicator />}
          {error && (
            <p role="alert" className="text-center text-sm text-red-500">
              {error}
            </p>
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="px-4 pb-4">
        <div className="mx-auto max-w-2xl">
          <ChatInput isStreaming={isStreaming} onSend={send} onStop={stop} />
          <p className="mt-2 text-center text-xs text-zinc-400">
            AI can make mistakes. Answers are based on Minhal&apos;s profile.
          </p>
        </div>
      </footer>
    </div>
  );
}
