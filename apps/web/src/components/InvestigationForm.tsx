"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createInvestigation, runInvestigation } from "@/lib/api";
import { PrimaryButton } from "@/components/ui";
import { LockIcon, SearchIcon, SpinnerIcon } from "@/components/icons";

const EXAMPLE_QUESTIONS = [
  "Why is my production API unhealthy?",
  "Why is my Kubernetes pod restarting?",
  "Why is my EC2 instance slow?",
  "Why is the load balancer showing unhealthy targets?",
  "Why is my Azure AKS cluster degraded?",
];

export function InvestigationForm() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const investigation = await createInvestigation(question.trim());
      await runInvestigation(investigation.id);
      router.push(`/investigations/${investigation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start investigation.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="question" className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-muted">
          <SearchIcon className="h-4 w-4 text-blue" />
          Ask an incident question
        </label>
        <textarea
          id="question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="e.g. Why is my production API unhealthy?"
          rows={3}
          className="w-full resize-none rounded-md border border-line bg-surface px-4 py-3 text-ink placeholder:text-ink-muted transition-colors focus:border-blue/60 focus:outline-none focus:ring-2 focus:ring-blue/20"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {EXAMPLE_QUESTIONS.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setQuestion(example)}
            className="font-case rounded-sm border border-line bg-surface-warm px-2.5 py-1.5 text-[11px] text-ink-muted transition duration-200 hover:border-blue/40 hover:text-blue active:scale-[0.97]"
          >
            {example}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red">{error}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <PrimaryButton type="submit" disabled={submitting || !question.trim()}>
          {submitting ? (
            <>
              <SpinnerIcon className="h-4 w-4" /> Collecting evidence…
            </>
          ) : (
            <>Investigate</>
          )}
        </PrimaryButton>
        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          <LockIcon className="h-3.5 w-3.5 text-green" />
          Read-only investigation — no production changes will be made.
        </p>
      </div>
    </form>
  );
}
