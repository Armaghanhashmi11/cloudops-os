import Link from "next/link";
import type { Investigation } from "@/types";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, EmptyState } from "@/components/ui";
import { ArrowRightIcon, SearchIcon } from "@/components/icons";

export function InvestigationList({ investigations }: { investigations: Investigation[] }) {
  if (investigations.length === 0) {
    return (
      <EmptyState
        icon={<SearchIcon className="h-5 w-5" />}
        title="No investigations yet"
        description="Ask your first incident question above — the platform will collect evidence and produce a report in seconds."
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-line">
        {investigations.map((investigation) => (
          <li key={investigation.id} className="group relative">
            <Link
              href={`/investigations/${investigation.id}`}
              className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-warm"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{investigation.question}</p>
                <p className="font-case mt-1 text-[11px] text-ink-muted">
                  {new Date(investigation.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge status={investigation.status} />
                <ArrowRightIcon className="h-3.5 w-3.5 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-blue" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
