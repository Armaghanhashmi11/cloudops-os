import type { TimelineEntry } from "@/types";
import { Card } from "@/components/ui";
import { ClockIcon } from "@/components/icons";

const SOURCE_COLORS: Record<string, string> = {
  aws: "bg-amber",
  kubernetes: "bg-blue",
  monitoring: "bg-green",
  azure: "bg-cyan",
  gcp: "bg-red",
};

function formatTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function TimelineView({ timeline }: { timeline: TimelineEntry[] }) {
  if (timeline.length === 0) {
    return (
      <Card className="flex items-center gap-3 px-5 py-4">
        <ClockIcon className="h-4 w-4 text-ink-muted" />
        <p className="text-sm text-ink-muted">
          No timestamped evidence was available to build a timeline.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <ol className="relative space-y-5 border-l border-line pl-5">
        {timeline.map((entry, index) => (
          <li key={`${entry.timestamp}-${index}`} className="relative">
            <span
              className={`absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-surface ${
                SOURCE_COLORS[entry.source] ?? "bg-ink-muted"
              }`}
            />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="font-mono text-xs font-semibold text-ink-muted">
                {formatTime(entry.timestamp)}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {entry.source}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-ink-muted">{entry.description}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
