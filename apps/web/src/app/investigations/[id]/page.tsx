"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createRemediationPlan, getInvestigation, runInvestigation } from "@/lib/api";
import type { InvestigationDetail } from "@/types";
import { ReportSummary } from "@/components/ReportSummary";
import { EvidenceTable } from "@/components/EvidenceTable";
import { AffectedResources } from "@/components/AffectedResources";
import { TimelineView } from "@/components/TimelineView";
import { StatusBadge } from "@/components/StatusBadge";
import { CorrelationFindings } from "@/components/CorrelationFindings";
import { buildEvidencePath, EvidencePath } from "@/components/EvidencePath";
import { buildSignalMapHighlights, SignalMap } from "@/components/SignalMap";
import {
  Card,
  ErrorState,
  Loading,
  PanelHeader,
  PrimaryButton,
  SafetyBanner,
  SafetyGuarantees,
  SectionTitle,
  TraceDivider,
} from "@/components/ui";
import { ArrowRightIcon, ShieldIcon, SpinnerIcon } from "@/components/icons";

export default function InvestigationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const investigationId = Number(params.id);

  const [detail, setDetail] = useState<InvestigationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);

  async function handleCreatePlan() {
    if (planning) return;
    setPlanning(true);
    try {
      const plan = await createRemediationPlan(investigationId);
      router.push(`/remediation/${plan.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create remediation plan.");
      setPlanning(false);
    }
  }

  async function load() {
    try {
      const data = await getInvestigation(investigationId);
      setDetail(data);
      if (data.status === "pending") {
        await runInvestigation(investigationId);
        setDetail(await getInvestigation(investigationId));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load investigation.");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [investigationId]);

  if (error && !detail) return <ErrorState message={error} />;
  if (!detail) return <Loading label="Loading investigation…" />;

  const pathSteps = detail.report ? buildEvidencePath(detail) : [];
  const mapHighlights = buildSignalMapHighlights(detail.correlations);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-case mb-1 text-xs font-semibold uppercase tracking-widest text-blue">
            Case #{detail.id}
          </p>
          <h1 className="max-w-2xl text-xl font-semibold tracking-tight text-ink">
            &ldquo;{detail.question}&rdquo;
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            Requested by {detail.requested_by} · {new Date(detail.created_at).toLocaleString()}
          </p>
        </div>
        <StatusBadge status={detail.status} />
      </div>

      {detail.status === "running" && <Loading label="Collecting evidence and generating report…" />}

      {detail.status === "failed" && (
        <ErrorState message="This investigation failed. Check the audit log for details." />
      )}

      {error && <ErrorState message={error} />}

      {detail.report && (
        <>
          {/* Evidence path + signal map — the thesis of the investigation */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr]">
            <Card className="overflow-hidden">
              <PanelHeader title="Evidence path" />
              <div className="p-5">
                <EvidencePath steps={pathSteps} />
              </div>
            </Card>
            <Card className="overflow-hidden">
              <PanelHeader title="Signal map" />
              <div className="p-4">
                <SignalMap highlights={mapHighlights} showImpact={mapHighlights.length > 0} compact />
              </div>
            </Card>
          </div>

          <ReportSummary
            report={detail.report}
            evidenceCount={detail.evidence.length}
            correlationCount={detail.correlations.length}
          />

          <AffectedResources systems={detail.report.affected_systems} />

          <div>
            <SectionTitle className="mb-1">Correlation chain</SectionTitle>
            <p className="mb-3 text-xs text-ink-muted">The reasoning behind each link in the evidence path above.</p>
            <CorrelationFindings findings={detail.correlations} />
          </div>

          <TraceDivider />

          <section>
            <SectionTitle className="mb-3">Incident timeline</SectionTitle>
            <TimelineView timeline={detail.report.timeline} />
          </section>

          <section>
            <SectionTitle className="mb-3">Evidence collected</SectionTitle>
            <EvidenceTable evidence={detail.evidence} />
          </section>

          {detail.report.safety_notes.length > 0 && (
            <SafetyBanner>
              <ul className="space-y-1">
                {detail.report.safety_notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </SafetyBanner>
          )}

          {/* Remediation proposal preview */}
          <Card accent className="overflow-hidden">
            <PanelHeader title="Remediation proposal preview" />
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-soft">
                    <ShieldIcon className="h-5 w-5 text-blue" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">Plan safe remediation</p>
                    <p className="mt-0.5 max-w-xl text-xs leading-normal text-ink-muted">
                      Generate a remediation plan from this report. Plans are proposals only — every
                      action requires human approval, and execution in this build is simulated.
                    </p>
                  </div>
                </div>
                <PrimaryButton onClick={handleCreatePlan} disabled={planning}>
                  {planning ? (
                    <>
                      <SpinnerIcon className="h-4 w-4" /> Generating…
                    </>
                  ) : (
                    <>
                      Generate remediation plan <ArrowRightIcon className="h-4 w-4" />
                    </>
                  )}
                </PrimaryButton>
              </div>
              {detail.report.recommended_next_steps.length > 0 && (
                <ol className="mt-4 space-y-2 border-t border-line pt-4">
                  {detail.report.recommended_next_steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="font-case mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue/15 text-[11px] font-bold text-blue">
                        {index + 1}
                      </span>
                      <span className="text-sm leading-normal text-ink-muted">{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>

          <SafetyGuarantees />
        </>
      )}
    </div>
  );
}
