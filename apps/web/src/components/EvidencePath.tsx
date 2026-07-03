import type { CorrelationFinding, EvidenceItem, EvidenceSeverity, IncidentReport, InvestigationDetail } from "@/types";
import { ExhibitTag } from "@/components/ui";
import { AlertIcon, CheckCircleIcon, ClockIcon, XCircleIcon, ZapIcon } from "@/components/icons";

export interface EvidencePathStep {
  label: string;
  source?: string;
  severity: EvidenceSeverity;
  confidence?: string;
  evidenceId?: number;
  timestamp?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SEVERITY_RANK: Record<EvidenceSeverity, number> = { info: 0, warning: 1, critical: 2 };

function worstSeverity(items: EvidenceItem[]): EvidenceSeverity {
  return items.reduce<EvidenceSeverity>(
    (worst, item) => (SEVERITY_RANK[item.severity] > SEVERITY_RANK[worst] ? item.severity : worst),
    "info"
  );
}

const RISK_TO_SEVERITY: Record<IncidentReport["risk_level"], EvidenceSeverity> = {
  low: "info",
  medium: "warning",
  high: "critical",
};

/** Builds the evidence path steps from real investigation data: the earliest
 * timeline entry (the trigger), one step per correlation finding (the causal
 * chain), then the report's own conclusion (the outcome). Nothing here is
 * invented — every label, id, and timestamp traces back to fetched data. */
export function buildEvidencePath(detail: InvestigationDetail): EvidencePathStep[] {
  const { report, evidence, correlations } = detail;
  if (!report) return [];

  const steps: EvidencePathStep[] = [];
  const firstEvent = report.timeline[0];
  if (firstEvent) {
    steps.push({
      label: firstEvent.description,
      source: firstEvent.source,
      severity: "info",
      timestamp: firstEvent.timestamp,
      icon: ClockIcon,
    });
  }

  const byId = new Map(evidence.map((e) => [e.id, e]));
  for (const finding of correlations) {
    const linked = finding.evidence_ids.map((id) => byId.get(id)).filter((e): e is EvidenceItem => Boolean(e));
    steps.push({
      label: finding.description,
      source: linked[0]?.source,
      severity: linked.length > 0 ? worstSeverity(linked) : "warning",
      confidence: finding.confidence,
      evidenceId: finding.evidence_ids[0],
      timestamp: finding.created_at,
      icon: ZapIcon,
    });
  }

  const outcomeSeverity = RISK_TO_SEVERITY[report.risk_level];
  steps.push({
    label: report.likely_root_cause,
    severity: outcomeSeverity,
    confidence: report.confidence,
    icon: outcomeSeverity === "critical" ? XCircleIcon : outcomeSeverity === "warning" ? AlertIcon : CheckCircleIcon,
  });

  return steps;
}

const SEVERITY_DOT: Record<EvidenceSeverity, string> = {
  info: "border-blue bg-blue-soft text-blue",
  warning: "border-amber bg-amber-soft text-amber",
  critical: "border-red bg-red-soft text-red",
};

const SOURCE_LABEL: Record<string, string> = {
  aws: "AWS",
  kubernetes: "Kubernetes",
  monitoring: "Monitoring",
  azure: "Azure",
  gcp: "GCP",
};

export function EvidencePath({
  steps,
  compact = false,
  className = "",
}: {
  steps: EvidencePathStep[];
  compact?: boolean;
  className?: string;
}) {
  if (steps.length === 0) return null;

  return (
    <ol className={className}>
      {steps.map((step, index) => {
        const Icon = step.icon;
        const isLast = index === steps.length - 1;
        return (
          <li key={index} className="relative flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`flex shrink-0 items-center justify-center rounded-full border ${
                  compact ? "h-6 w-6" : "h-7 w-7"
                } ${SEVERITY_DOT[step.severity]}`}
              >
                <Icon className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
              </span>
              {!isLast && <span className="w-px flex-1 bg-line" aria-hidden />}
            </div>
            <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-4"}`}>
              <p className={`text-ink ${compact ? "text-xs font-medium" : "text-sm font-medium"}`}>{step.label}</p>
              {!compact && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                  {step.source && (
                    <span className="font-case uppercase tracking-wide">{SOURCE_LABEL[step.source] ?? step.source}</span>
                  )}
                  {step.confidence && <span className="font-case">confidence: {step.confidence}</span>}
                  {step.evidenceId != null && <ExhibitTag>EV-{step.evidenceId}</ExhibitTag>}
                  {step.timestamp && (
                    <span className="font-case">{new Date(step.timestamp).toLocaleTimeString()}</span>
                  )}
                </div>
              )}
              {compact && step.evidenceId != null && (
                <div className="mt-1">
                  <ExhibitTag>EV-{step.evidenceId}</ExhibitTag>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
