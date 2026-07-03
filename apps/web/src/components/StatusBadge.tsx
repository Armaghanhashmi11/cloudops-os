import type { EvidenceSeverity, InvestigationStatus } from "@/types";
import { Badge, type BadgeVariant } from "@/components/ui";

const STATUS_VARIANTS: Record<InvestigationStatus, BadgeVariant> = {
  pending: "neutral",
  running: "info",
  completed: "success",
  failed: "danger",
};

const SEVERITY_VARIANTS: Record<EvidenceSeverity, BadgeVariant> = {
  info: "neutral",
  warning: "warning",
  critical: "danger",
};

export function StatusBadge({ status }: { status: InvestigationStatus }) {
  return (
    <Badge variant={STATUS_VARIANTS[status]} dot={status === "running"} className="capitalize">
      {status}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: EvidenceSeverity }) {
  return (
    <Badge variant={SEVERITY_VARIANTS[severity]} className="capitalize">
      {severity}
    </Badge>
  );
}
