import type { EvidenceItem } from "@/types";
import { SeverityBadge } from "@/components/StatusBadge";
import { Card, EmptyState, ExhibitTag } from "@/components/ui";
import { ChevronRightIcon, CloudIcon, ActivityIcon, LayersIcon, ServerIcon } from "@/components/icons";

type ExhibitTone = "blue" | "cyan" | "green" | "amber" | "red" | "violet" | "muted";

const SOURCE_META: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string; tone: ExhibitTone }
> = {
  aws: { label: "AWS", icon: CloudIcon, color: "text-amber", tone: "amber" },
  kubernetes: { label: "Kubernetes", icon: LayersIcon, color: "text-blue", tone: "blue" },
  monitoring: { label: "Monitoring / Logs", icon: ActivityIcon, color: "text-green", tone: "green" },
  azure: { label: "Azure", icon: CloudIcon, color: "text-cyan", tone: "cyan" },
  gcp: { label: "GCP", icon: CloudIcon, color: "text-red", tone: "red" },
};

export function EvidenceTable({ evidence }: { evidence: EvidenceItem[] }) {
  if (evidence.length === 0) {
    return (
      <EmptyState
        icon={<ServerIcon className="h-5 w-5" />}
        title="No evidence collected"
        description="No evidence was returned by the connectors for this investigation."
      />
    );
  }

  const bySource = new Map<string, EvidenceItem[]>();
  for (const item of evidence) {
    const list = bySource.get(item.source) ?? [];
    list.push(item);
    bySource.set(item.source, list);
  }

  return (
    <div className="space-y-4">
      {[...bySource.entries()].map(([source, items]) => {
        const meta = SOURCE_META[source] ?? {
          label: source,
          icon: ServerIcon,
          color: "text-ink-muted",
          tone: "muted" as ExhibitTone,
        };
        const Icon = meta.icon;
        const criticalCount = items.filter((i) => i.severity === "critical").length;
        return (
          <Card key={source}>
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 ${meta.color}`} />
                <p className="font-case text-[11px] font-semibold uppercase tracking-widest text-ink">{meta.label}</p>
                <span className="font-case text-[11px] text-ink-muted">
                  {items.length} item{items.length === 1 ? "" : "s"}
                </span>
              </div>
              {criticalCount > 0 && (
                <span className="font-case text-[11px] font-medium text-red">{criticalCount} critical</span>
              )}
            </div>
            <div className="divide-y divide-line">
              {items.map((item) => (
                <details key={item.id} className="group px-5 py-3.5">
                  <summary className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ExhibitTag tone={meta.tone}>EV-{item.id}</ExhibitTag>
                        <p className="text-sm font-medium text-ink">{item.title}</p>
                      </div>
                      <p className="mt-1 text-sm text-ink-muted">{item.summary}</p>
                      <p className="font-case mt-1 text-[11px] text-ink-muted">
                        {item.resource_type} · {item.resource_id}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <SeverityBadge severity={item.severity} />
                      <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform group-open:rotate-90" />
                    </div>
                  </summary>
                  <div className="mt-3 rounded-md border border-line bg-surface-warm px-3.5 py-2.5">
                    <p className="font-case mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      Raw evidence data
                    </p>
                    <pre className="overflow-x-auto font-mono text-[11px] leading-normal text-ink-muted">
                      {JSON.stringify(item.raw_data, null, 2)}
                    </pre>
                  </div>
                </details>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
