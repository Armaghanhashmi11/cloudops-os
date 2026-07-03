import type { CorrelationFinding } from "@/types";
import {
  ActivityIcon,
  ClipboardIcon,
  GitBranchIcon,
  LayersIcon,
  NetworkIcon,
  ServerIcon,
  ShieldIcon,
} from "@/components/icons";

// ---------------------------------------------------------------------------
// The fixed architecture graph every investigation walks through: a change
// enters at Deployment, Kubernetes runs it against a Database and behind a
// Load Balancer, everything reports into Logs, the correlation engine reads
// Logs to propose Remediation, and every action lands in Audit. This layout
// never changes — what changes is which edges light up for a given incident.

export type SignalNodeId =
  | "deployment"
  | "kubernetes"
  | "database"
  | "loadbalancer"
  | "logs"
  | "remediation"
  | "audit";

const NODES: { id: SignalNodeId; label: string; icon: React.ComponentType<{ className?: string }>; x: number; y: number }[] = [
  { id: "deployment", label: "Deployment", icon: GitBranchIcon, x: 5, y: 55 },
  { id: "kubernetes", label: "Kubernetes", icon: LayersIcon, x: 28, y: 16 },
  { id: "database", label: "Database", icon: ServerIcon, x: 28, y: 88 },
  { id: "loadbalancer", label: "Load Balancer", icon: NetworkIcon, x: 53, y: 8 },
  { id: "logs", label: "Logs", icon: ActivityIcon, x: 53, y: 88 },
  { id: "remediation", label: "Remediation", icon: ShieldIcon, x: 78, y: 50 },
  { id: "audit", label: "Audit", icon: ClipboardIcon, x: 97, y: 50 },
];

const EDGES: [SignalNodeId, SignalNodeId][] = [
  ["deployment", "kubernetes"],
  ["kubernetes", "database"],
  ["kubernetes", "loadbalancer"],
  ["kubernetes", "logs"],
  ["database", "logs"],
  ["loadbalancer", "logs"],
  ["logs", "remediation"],
  ["remediation", "audit"],
];

export type SignalTone = "danger" | "warning" | "violet" | "success";

export interface SignalHighlight {
  edge: [SignalNodeId, SignalNodeId];
  label: string;
  tone: SignalTone;
}

const TONE_STROKE: Record<SignalTone, string> = {
  danger: "rgb(var(--color-red))",
  warning: "rgb(var(--color-amber))",
  violet: "rgb(var(--color-violet))",
  success: "rgb(var(--color-green))",
};

const TONE_CHIP: Record<SignalTone, string> = {
  danger: "bg-red-soft text-red",
  warning: "bg-amber-soft text-amber",
  violet: "bg-violet-soft text-violet",
  success: "bg-green-soft text-green",
};

const TONE_NODE_RING: Record<SignalTone, string> = {
  danger: "border-red bg-red-soft text-red",
  warning: "border-amber bg-amber-soft text-amber",
  violet: "border-violet bg-violet-soft text-violet",
  success: "border-green bg-green-soft text-green",
};

// Correlation rule → the edge on the fixed graph it lights up. Rules not in
// this table simply don't highlight anything — the map never invents a path
// that isn't backed by a real finding.
const RULE_EDGE: Record<string, { edge: [SignalNodeId, SignalNodeId]; label: string; tone: SignalTone }> = {
  deployment_precedes_restarts: { edge: ["deployment", "kubernetes"], label: "Pod restarts", tone: "danger" },
  readiness_precedes_lb_failures: { edge: ["kubernetes", "loadbalancer"], label: "Readiness failing", tone: "danger" },
  cpu_precedes_latency: { edge: ["kubernetes", "loadbalancer"], label: "CPU → latency", tone: "warning" },
  db_errors_match_app_logs: { edge: ["database", "logs"], label: "DB errors in logs", tone: "warning" },
  config_change_precedes_errors: { edge: ["kubernetes", "logs"], label: "Config change → errors", tone: "warning" },
};

/** Builds the highlight set for a SignalMap from real correlation findings —
 * never fabricated, degrades to an empty (calm) map when there's nothing. */
export function buildSignalMapHighlights(correlations: CorrelationFinding[]): SignalHighlight[] {
  const seen = new Set<string>();
  const highlights: SignalHighlight[] = [];
  for (const finding of correlations) {
    const mapped = RULE_EDGE[finding.rule];
    if (!mapped) continue;
    const key = mapped.edge.join("-");
    if (seen.has(key)) continue;
    seen.add(key);
    highlights.push(mapped);
  }
  if (highlights.length > 0) {
    highlights.push({ edge: ["logs", "remediation"], label: "Root cause traced", tone: "violet" });
  }
  return highlights;
}

function nodeOf(id: SignalNodeId) {
  return NODES.find((n) => n.id === id)!;
}

export function SignalMap({
  highlights = [],
  showImpact = false,
  compact = false,
  className = "",
}: {
  highlights?: SignalHighlight[];
  showImpact?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const highlightByEdge = new Map(highlights.map((h) => [h.edge.join("-"), h]));
  const highlightedNodes = new Set(highlights.flatMap((h) => h.edge));
  const impactSource = nodeOf("loadbalancer");

  return (
    <div className={className}>
      <div className={`relative w-full ${compact ? "h-[130px]" : "h-[230px]"}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          {EDGES.map(([a, b]) => {
            const key = `${a}-${b}`;
            const hit = highlightByEdge.get(key);
            const from = nodeOf(a);
            const to = nodeOf(b);
            return (
              <line
                key={key}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={hit ? TONE_STROKE[hit.tone] : "rgb(var(--color-graphline))"}
                strokeWidth={hit ? 0.6 : 0.35}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {showImpact && (
            <line
              x1={impactSource.x}
              y1={impactSource.y}
              x2={impactSource.x + 12}
              y2={impactSource.y - 6}
              stroke="rgb(var(--color-red))"
              strokeWidth={0.5}
              strokeDasharray="2,2"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {highlights.map((h) => {
          const from = nodeOf(h.edge[0]);
          const to = nodeOf(h.edge[1]);
          const mx = (from.x + to.x) / 2;
          const my = (from.y + to.y) / 2;
          return (
            <span
              key={`${h.edge.join("-")}-label`}
              className={`font-case absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide shadow-xs ${TONE_CHIP[h.tone]}`}
              style={{ left: `${mx}%`, top: `${my}%` }}
            >
              {h.label}
            </span>
          );
        })}

        {showImpact && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${impactSource.x + 12}%`, top: `${impactSource.y - 6}%` }}
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-red" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red" />
            </span>
            <span className="font-case absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap text-[9px] font-semibold uppercase tracking-wide text-red">
              User impact
            </span>
          </div>
        )}

        {NODES.map((node) => {
          const Icon = node.icon;
          const onPath = highlightedNodes.has(node.id);
          return (
            <div
              key={node.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              title={node.label}
            >
              <div
                className={`flex flex-col items-center gap-1 rounded-md border px-2 py-1.5 shadow-xs transition-colors ${
                  onPath ? TONE_NODE_RING[highlights.find((h) => h.edge.includes(node.id))!.tone] : "border-line bg-surface text-ink-muted"
                }`}
              >
                <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
                <span className="font-case whitespace-nowrap text-[9px] font-semibold uppercase tracking-wide">
                  {compact ? node.label.split(" ")[0] : node.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {highlights.length === 0 && (
        <p className="font-case mt-2 text-center text-[11px] uppercase tracking-wide text-ink-muted">
          No active incident — all systems nominal
        </p>
      )}
    </div>
  );
}
