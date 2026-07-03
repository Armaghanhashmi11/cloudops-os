import type { IncidentReport } from "@/types";
import { Card, ConfidenceMeter, SectionTitle, StatCard } from "@/components/ui";
import { RiskBadge } from "@/components/ConfidenceBadge";
import { ActivityIcon, AlertIcon, ServerIcon, ZapIcon } from "@/components/icons";

export function ReportSummary({
  report,
  evidenceCount,
  correlationCount,
}: {
  report: IncidentReport;
  evidenceCount: number;
  correlationCount: number;
}) {
  return (
    <div className="space-y-6">
      {/* Stat strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Confidence"
          value={<span className="capitalize">{report.confidence}</span>}
          tone={report.confidence === "high" ? "success" : report.confidence === "low" ? "neutral" : "warning"}
          icon={<ZapIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Risk level"
          value={<span className="capitalize">{report.risk_level}</span>}
          tone={report.risk_level === "high" ? "danger" : report.risk_level === "medium" ? "warning" : "success"}
          icon={<AlertIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Affected systems"
          value={report.affected_systems.length}
          icon={<ServerIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Evidence items"
          value={evidenceCount}
          sub={`${correlationCount} correlation finding${correlationCount === 1 ? "" : "s"}`}
          icon={<ActivityIcon className="h-4 w-4" />}
        />
      </div>

      {/* Executive summary */}
      <Card className="p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{report.title}</h1>
          <RiskBadge level={report.risk_level} />
        </div>
        <SectionTitle className="mb-1.5">Executive summary</SectionTitle>
        <p className="leading-normal text-ink-muted">{report.executive_summary}</p>

        <div className="mt-5 rounded-md border-l-[3px] border-blue bg-blue-soft p-4">
          <SectionTitle className="mb-1.5 text-blue">Likely root cause</SectionTitle>
          <p className="leading-normal text-ink">{report.likely_root_cause}</p>
          <div className="mt-3 max-w-sm">
            <ConfidenceMeter level={report.confidence} />
          </div>
        </div>
      </Card>

      {/* Missing data */}
      {report.missing_data.length > 0 && (
        <Card className="p-5">
          <SectionTitle className="mb-2">Missing data</SectionTitle>
          <ul className="space-y-1">
            {report.missing_data.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-ink-muted">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-muted" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
