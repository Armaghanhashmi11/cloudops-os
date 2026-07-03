import type { CorrelationFinding } from "@/types";
import { Badge, Card, ConfidenceMeter, ExhibitTag, SectionTitle, type BadgeVariant } from "@/components/ui";
import { ZapIcon } from "@/components/icons";

// Frontend knowledge layer: for each correlation rule, explain to the SRE
// why the finding matters and how severe it typically is. This keeps the
// backend engine purely evidence-based while the UI adds operator context.
const RULE_CONTEXT: Record<string, { severity: string; variant: BadgeVariant; whyItMatters: string }> = {
  deployment_precedes_restarts: {
    severity: "High impact",
    variant: "danger",
    whyItMatters:
      "Change-induced failures are the most common class of production incident. When restarts start shortly after a rollout, the deployment is the first thing to inspect — and rollback is usually the fastest safe mitigation.",
  },
  readiness_precedes_lb_failures: {
    severity: "High impact",
    variant: "danger",
    whyItMatters:
      "Load balancers evict targets that fail readiness. This finding means user-facing errors are a downstream symptom — fixing readiness restores traffic without touching the load balancer itself.",
  },
  db_errors_match_app_logs: {
    severity: "Medium impact",
    variant: "warning",
    whyItMatters:
      "The same database error appearing in two independent sources rules out a single-pod fluke and points at shared configuration or the database itself — check connection strings and secrets before restarting anything.",
  },
  cpu_precedes_latency: {
    severity: "Medium impact",
    variant: "warning",
    whyItMatters:
      "Latency that follows CPU saturation is a capacity problem, not a code defect. Scaling out relieves users immediately while you profile whether the load is legitimate or a regression.",
  },
  config_change_precedes_errors: {
    severity: "Medium impact",
    variant: "warning",
    whyItMatters:
      "A changed configuration value observed right before an error spike is a classic root-cause signature. Diffing config between revisions is cheap and often conclusive.",
  },
};

export function CorrelationFindings({ findings }: { findings: CorrelationFinding[] }) {
  if (findings.length === 0) return null;

  return (
    <section>
      <SectionTitle className="mb-3">Correlation findings</SectionTitle>
      <div className="space-y-3">
        {findings.map((finding) => {
          const context = RULE_CONTEXT[finding.rule] ?? {
            severity: "Informational",
            variant: "neutral" as BadgeVariant,
            whyItMatters: "This pattern was detected across independent evidence sources.",
          };
          return (
            <Card key={finding.id} className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-blue-soft">
                  <ZapIcon className="h-3.5 w-3.5 text-blue" />
                </span>
                <ExhibitTag tone="blue">{finding.rule}</ExhibitTag>
                <Badge variant={context.variant}>{context.severity}</Badge>
                <div className="ml-auto flex items-center gap-1.5">
                  {finding.evidence_ids.map((id) => (
                    <ExhibitTag key={id} title={`Grounded in evidence item #${id}`}>
                      EV-{id}
                    </ExhibitTag>
                  ))}
                </div>
              </div>

              <p className="text-sm leading-normal text-ink-muted">{finding.description}</p>

              <div className="mt-3 rounded-md border border-line bg-surface-warm px-3.5 py-2.5">
                <p className="font-case mb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  Why this matters
                </p>
                <p className="text-xs leading-normal text-ink-muted">{context.whyItMatters}</p>
              </div>

              <div className="mt-3 max-w-xs">
                <ConfidenceMeter level={finding.confidence} />
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
