// Starter questions shown on an empty chat. They help visitors know what to ask
// and, later, double as a mini test set for evals.
export const SUGGESTED_QUESTIONS = [
  "Who is Minhal?",
  "What projects has he worked on?",
  "What's his tech stack?",
  "How can I contact him?",
];

export function SuggestedQuestions({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {SUGGESTED_QUESTIONS.map((q) => (
        <button
          key={q}
          onClick={() => onPick(q)}
          className="rounded-xl border border-zinc-200 px-4 py-3 text-left text-sm text-zinc-700 transition hover:border-indigo-400 hover:bg-indigo-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {q}
        </button>
      ))}
    </div>
  );
}
