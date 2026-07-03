"use client";

import { useEffect, useState } from "react";
import { listDeployments } from "@/lib/api";
import type { DeploymentEvent } from "@/types";
import {
  Badge,
  Card,
  ErrorState,
  ExhibitTag,
  Loading,
  PageHeader,
  RiskMeter,
  StatCard,
  type BadgeVariant,
} from "@/components/ui";
import { AlertIcon, ClockIcon, GitBranchIcon, ZapIcon } from "@/components/icons";

const STATUS_VARIANTS: Record<DeploymentEvent["status"], BadgeVariant> = {
  success: "success",
  failed: "danger",
  rolled_back: "warning",
  in_progress: "info",
};

function isHotfix(d: DeploymentEvent): boolean {
  return d.risk_factors.some((f) => f.toLowerCase().includes("rushed"));
}

function isOffHours(d: DeploymentEvent): boolean {
  return d.risk_factors.some((f) => f.toLowerCase().includes("business hours"));
}

export default function DeploymentsPage() {
  const [deployments, setDeployments] = useState<DeploymentEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDeployments()
      .then(setDeployments)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load deployments."));
  }, []);

  const failedOrRolledBack =
    deployments?.filter((d) => d.status === "failed" || d.status === "rolled_back").length ?? 0;
  const avgRisk = deployments?.length
    ? Math.round(deployments.reduce((sum, d) => sum + d.risk_score, 0) / deployments.length)
    : 0;
  const highRisk = deployments?.filter((d) => d.risk_score >= 40).length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Release Intelligence"
        title="Deployments"
        description="Deployment history from the (mock) CI/CD connector with heuristic release risk scoring. Incidents are easier to explain when you can see what shipped and when."
      />

      {error && <ErrorState message={error} />}
      {!deployments && !error && <Loading label="Loading deployment history…" />}

      {deployments && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Releases tracked"
              value={deployments.length}
              icon={<GitBranchIcon className="h-4 w-4" />}
            />
            <StatCard
              label="Failed / rolled back"
              value={failedOrRolledBack}
              tone={failedOrRolledBack > 0 ? "danger" : "success"}
              icon={<AlertIcon className="h-4 w-4" />}
            />
            <StatCard
              label="Average risk score"
              value={`${avgRisk}/100`}
              tone={avgRisk >= 40 ? "warning" : "neutral"}
              icon={<ZapIcon className="h-4 w-4" />}
            />
            <StatCard
              label="High-risk releases"
              value={highRisk}
              tone={highRisk > 0 ? "warning" : "success"}
              sub="risk score ≥ 40"
              icon={<ClockIcon className="h-4 w-4" />}
            />
          </div>

          <div className="space-y-3">
            {deployments.map((deployment) => (
              <Card key={deployment.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface-warm">
                      <GitBranchIcon className="h-4 w-4 text-ink-muted" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{deployment.service}</p>
                        <ExhibitTag>
                          {deployment.previous_revision} → {deployment.revision}
                        </ExhibitTag>
                        <Badge variant={STATUS_VARIANTS[deployment.status]} className="capitalize">
                          {deployment.status.replace("_", " ")}
                        </Badge>
                        {isHotfix(deployment) && <Badge variant="warning">hotfix</Badge>}
                        {isOffHours(deployment) && (
                          <Badge variant="outline">
                            <ClockIcon className="h-3 w-3" /> off-hours
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-ink-muted">{deployment.commit_message}</p>
                    </div>
                  </div>
                  <RiskMeter score={deployment.risk_score} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <span>{deployment.pipeline}</span>
                  <span>·</span>
                  <span>{deployment.environment}</span>
                  <span>·</span>
                  <span>{new Date(deployment.deployed_at).toLocaleString()}</span>
                  <span>·</span>
                  <span>by {deployment.triggered_by}</span>
                </div>

                {deployment.risk_factors.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {deployment.risk_factors.map((factor) => (
                      <span
                        key={factor}
                        className="font-case rounded-md border border-line bg-surface-warm px-2 py-1 text-[11px] text-ink-muted"
                      >
                        {factor}
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
