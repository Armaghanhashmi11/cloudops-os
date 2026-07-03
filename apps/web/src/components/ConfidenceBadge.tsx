import type { ConfidenceLevel, RiskLevel } from "@/types";
import { Badge, type BadgeVariant } from "@/components/ui";

const CONFIDENCE_VARIANTS: Record<ConfidenceLevel, BadgeVariant> = {
  low: "neutral",
  medium: "info",
  "medium-high": "warning",
  high: "success",
};

const CONFIDENCE_PCT: Record<ConfidenceLevel, number> = {
  low: 35,
  medium: 60,
  "medium-high": 80,
  high: 95,
};

const RISK_VARIANTS: Record<RiskLevel, BadgeVariant> = {
  low: "success",
  medium: "warning",
  high: "danger",
};

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  return (
    <Badge variant={CONFIDENCE_VARIANTS[level]}>
      Confidence: {level} · {CONFIDENCE_PCT[level]}%
    </Badge>
  );
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <Badge variant={RISK_VARIANTS[level]}>Risk: {level}</Badge>;
}
