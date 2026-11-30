"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";

// Later the server will enforce this too. Never trust only the client:
// anyone can bypass browser checks by calling the API directly.
export const MAX_INPUT_CHARS = 500;

interface Props {
  isStreaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

export function ChatInput({ isStreaming, onSend, onStop }: Props) {
  const [text, setText] = useState("");
  const trimmed = text.trim();

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setText("");
  }

  // Enter sends, Shift+Enter makes a new line (common chat UX).
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm focus-within:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX_INPUT_CHARS))}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder="Ask something about Minhal…"
        aria-label="Message"
        className="max-h-40 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none [field-sizing:content] placeholder:text-zinc-400"
      />
      <span className="self-center text-xs text-zinc-400">
        {text.length}/{MAX_INPUT_CHARS}
      </span>
      {isStreaming ? (
        <button
          type="button"
          onClick={onStop}
          className="rounded-xl bg-zinc-200 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-100"
        >
          Stop
        </button>
      ) : (
        <button
          type="submit"
          disabled={!trimmed}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Send
        </button>
      )}
    </form>
  );
}
