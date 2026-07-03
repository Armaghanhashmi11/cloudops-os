"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  listAuditLogs,
  listAppDeploymentPlans,
  listConnectors,
  listDeployments,
  listInfrastructurePlans,
  listInvestigations,
  listRemediationPlans,
  listTerraformPlans,
  getInvestigation,
} from "@/lib/api";
import type {
  AppDeploymentPlan,
  AuditLogEntry,
  CloudConnector,
  DeploymentEvent,
  InfrastructurePlan,
  Investigation,
  InvestigationDetail,
  RemediationPlan,
  TerraformPlan,
} from "@/types";
import { AuditLogTable } from "@/components/AuditLogTable";
import { buildEvidencePath, EvidencePath } from "@/components/EvidencePath";
import { buildSignalMapHighlights, SignalMap } from "@/components/SignalMap";
import {
  Badge,
  Card,
  ErrorState,
  Loading,
  PanelHeader,
  SafetyGuarantees,
  SectionTitle,
  Stamp,
  StatCard,
} from "@/components/ui";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloudIcon,
  FileCodeIcon,
  GaugeIcon,
  GitBranchIcon,
  HammerIcon,
  LockIcon,
  RocketIcon,
  SearchIcon,
  ShieldIcon,
  ZapIcon,
} from "@/components/icons";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

interface Health {
  status: string;
  read_only_mode: boolean;
  environment?: string;
}

const LIFECYCLE_STAGES = [
  { label: "Build", href: "/" },
  { label: "Deploy", href: "/deploy" },
  { label: "Monitor", href: "/investigations" },
  { label: "Fix", href: "/remediation" },
  { label: "Audit", href: "/audit-logs" },
] as const;

const TERRAFORM_STATUS_META: Record<TerraformPlan["status"], { label: string; variant: "info" | "success" | "danger" }> = {
  awaiting_review: { label: "Awaiting review", variant: "info" },
  approved_not_applied: { label: "Approved — not applied", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
};

function riskBarTone(score: number): string {
  return score >= 60 ? "bg-red" : score >= 30 ? "bg-amber" : "bg-green";
}

function LifecycleSection({
  number,
  title,
  description,
  action,
  children,
}: {
  number: number;
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="font-case flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-blue bg-blue-soft text-xs font-bold text-blue">
            {number}
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">{title}</h2>
            <p className="text-xs text-ink-muted">{description}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function LifecycleDashboardPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [apiOffline, setApiOffline] = useState(false);

  const [investigations, setInvestigations] = useState<Investigation[] | null>(null);
  const [plans, setPlans] = useState<RemediationPlan[] | null>(null);
  const [deployments, setDeployments] = useState<DeploymentEvent[] | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[] | null>(null);
  const [terraformPlans, setTerraformPlans] = useState<TerraformPlan[] | null>(null);
  const [connectors, setConnectors] = useState<CloudConnector[] | null>(null);
  const [infraPlans, setInfraPlans] = useState<InfrastructurePlan[] | null>(null);
  const [appPlans, setAppPlans] = useState<AppDeploymentPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [latestDetail, setLatestDetail] = useState<InvestigationDetail | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setApiOffline(true));

    Promise.all([
      listInvestigations(),
      listRemediationPlans(),
      listDeployments(),
      listAuditLogs(),
      listTerraformPlans(),
      listConnectors(),
      listInfrastructurePlans(),
      listAppDeploymentPlans(),
    ])
      .then(([inv, plansData, deps, logs, tfPlans, conns, infra, appDeploys]) => {
        setInvestigations(inv);
        setPlans(plansData);
        setDeployments(deps);
        setAuditLogs(logs);
        setTerraformPlans(tfPlans);
        setConnectors(conns);
        setInfraPlans(infra);
        setAppPlans(appDeploys);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard data."));
  }, []);

  useEffect(() => {
    if (!investigations || investigations.length === 0) return;
    const latestCompleted = [...investigations].reverse().find((i) => i.status === "completed");
    if (!latestCompleted) return;
    getInvestigation(latestCompleted.id)
      .then(setLatestDetail)
      .catch(() => {});
  }, [investigations]);

  const activeInvestigations = investigations?.filter((i) => i.status === "pending" || i.status === "running").length ?? 0;
  const completedInvestigations = investigations?.filter((i) => i.status === "completed").length ?? 0;
  const pendingPlans = plans?.filter((p) => p.status === "proposed").length ?? 0;
  const avgRisk = deployments?.length
    ? Math.round(deployments.reduce((sum, d) => sum + d.risk_score, 0) / deployments.length)
    : 0;
  const awaitingReviewPlans = terraformPlans?.filter((p) => p.status === "awaiting_review").length ?? 0;
  const connectedCount = connectors?.filter((c) => c.status === "connected").length ?? 0;
  const approvedInfraPlans = infraPlans?.filter((p) => p.status === "approved_not_created").length ?? 0;
  const latestInfraPlan = infraPlans?.[0];
  const latestAppPlan = appPlans?.[0];

  const loading =
    !investigations || !plans || !deployments || !auditLogs || !terraformPlans || !connectors || !infraPlans || !appPlans;

  const mapHighlights = latestDetail ? buildSignalMapHighlights(latestDetail.correlations) : [];
  const pathSteps = latestDetail?.report ? buildEvidencePath(latestDetail) : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="font-case mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-blue">
            Case log · lifecycle dashboard
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Lifecycle dashboard</h1>
          <p className="mt-1.5 text-sm leading-normal text-ink-muted">
            Build, deploy, monitor, fix, and audit your cloud and Kubernetes environments end to end.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral" icon={false}>
            Env: {(health?.environment ?? "mock demo").replace(/^\w/, (c) => c.toUpperCase())}
          </Badge>
          {apiOffline ? (
            <Badge variant="danger" dot>
              API offline
            </Badge>
          ) : (
            <Badge variant="success" dot>
              API online
            </Badge>
          )}
          <Stamp tone="green">No infrastructure touched</Stamp>
        </div>
      </div>

      {/* Lifecycle stage strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface p-2">
        {LIFECYCLE_STAGES.map((stage, index) => (
          <div key={stage.href} className="flex items-center gap-2">
            <Link
              href={stage.href}
              className="font-case flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-secondary hover:bg-surface-warm hover:text-blue"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-soft text-[10px] text-blue">
                {index + 1}
              </span>
              {stage.label}
            </Link>
            {index < LIFECYCLE_STAGES.length - 1 && <ChevronRightIcon className="h-3 w-3 text-ink-muted" />}
          </div>
        ))}
      </div>

      {error && <ErrorState message={error} />}
      {loading && !error && <Loading label="Loading lifecycle dashboard…" />}

      {!loading && (
        <>
          {/* Operational status strip */}
          <Card className="overflow-hidden">
            <div className="grid grid-cols-2 divide-y divide-line sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">API status</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <span className={`h-1.5 w-1.5 rounded-full ${apiOffline ? "bg-red" : "bg-green"}`} aria-hidden />
                  {apiOffline ? "Offline" : "Online"}
                </p>
              </div>
              <div className="p-4">
                <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Connectors</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {connectedCount}/{connectors?.length ?? 0} connected
                </p>
              </div>
              <div className="p-4">
                <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Execution mode</p>
                <p className="mt-1 text-sm font-semibold text-ink">Read-only · Mock</p>
              </div>
              <div className="p-4">
                <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Active investigations</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {activeInvestigations}{" "}
                  <span className="font-case text-xs font-normal text-ink-muted">/ {completedInvestigations} completed</span>
                </p>
              </div>
            </div>
          </Card>

          <div className="space-y-9">
            {/* 1. Build */}
            <LifecycleSection
              number={1}
              title="Build infrastructure"
              description="Prompt-based architecture plans across AWS, Azure, GCP, and Kubernetes."
              action={
                <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  Open Build Infrastructure <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard label="Infrastructure plans" value={infraPlans?.length ?? 0} tone="info" icon={<HammerIcon className="h-3.5 w-3.5" />} />
                <StatCard label="Approved plans" value={approvedInfraPlans} tone="success" icon={<CheckCircleIcon className="h-3.5 w-3.5" />} />
                <StatCard
                  label="Terraform plans"
                  value={terraformPlans?.length ?? 0}
                  sub={`${awaitingReviewPlans} awaiting review`}
                  tone="purple"
                  icon={<FileCodeIcon className="h-3.5 w-3.5" />}
                />
                <StatCard
                  label="Latest plan"
                  value={latestInfraPlan ? latestInfraPlan.provider.toUpperCase() : "—"}
                  sub={latestInfraPlan?.plan_name ?? "No plans yet"}
                  tone="neutral"
                  icon={<CloudIcon className="h-3.5 w-3.5" />}
                />
              </div>
            </LifecycleSection>

            {/* 2. Deploy */}
            <LifecycleSection
              number={2}
              title="Deploy application"
              description="Ship an app onto previously built (mock) infrastructure."
              action={
                <Link href="/deploy" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  Open Deploy Application <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard label="Deployment plans" value={appPlans?.length ?? 0} tone="info" icon={<RocketIcon className="h-3.5 w-3.5" />} />
                <StatCard
                  label="Latest target"
                  value={latestAppPlan?.app_name ?? "—"}
                  sub={latestAppPlan?.target_summary ?? "No deployment plans yet"}
                  tone="neutral"
                  icon={<GitBranchIcon className="h-3.5 w-3.5" />}
                />
                <StatCard
                  label="Releases tracked"
                  value={deployments?.length ?? 0}
                  sub="deployment intelligence"
                  tone="neutral"
                  icon={<GaugeIcon className="h-3.5 w-3.5" />}
                />
                <StatCard
                  label="Deployment risk"
                  value={`${avgRisk}/100`}
                  tone={avgRisk >= 40 ? "danger" : avgRisk >= 20 ? "warning" : "success"}
                  icon={<GaugeIcon className="h-3.5 w-3.5" />}
                />
              </div>
            </LifecycleSection>

            {/* 3. Monitor & Troubleshoot */}
            <LifecycleSection
              number={3}
              title="Monitor & troubleshoot"
              description="Investigate incidents and trace evidence to root cause."
              action={
                <Link href="/investigations" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  Open Monitor &amp; Troubleshoot <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div className="grid grid-cols-2 gap-4">
                    <StatCard
                      label="Active investigations"
                      value={activeInvestigations}
                      sub={`${completedInvestigations} completed`}
                      tone="info"
                      icon={<SearchIcon className="h-3.5 w-3.5" />}
                    />
                    <StatCard
                      label="Correlation findings"
                      value={latestDetail?.correlations.length ?? 0}
                      sub="latest investigation"
                      tone="purple"
                      icon={<ZapIcon className="h-3.5 w-3.5" />}
                    />
                  </div>
                  <Card className="overflow-hidden">
                    <PanelHeader title="Signal map" />
                    <div className="p-5">
                      <SignalMap highlights={mapHighlights} showImpact={mapHighlights.length > 0} compact />
                    </div>
                  </Card>
                </div>
                <div className="lg:col-span-5">
                  <Card className="overflow-hidden">
                    <PanelHeader
                      title="Recent investigation path"
                      action={
                        latestDetail && (
                          <Link
                            href={`/investigations/${latestDetail.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2"
                          >
                            Full case <ArrowRightIcon className="h-3 w-3" />
                          </Link>
                        )
                      }
                    />
                    <div className="p-5">
                      {pathSteps.length > 0 ? (
                        <EvidencePath steps={pathSteps.slice(0, 4)} compact />
                      ) : (
                        <p className="text-sm text-ink-muted">No completed investigation yet.</p>
                      )}
                    </div>
                  </Card>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-3 flex items-center justify-between">
                  <SectionTitle>Deployment intelligence</SectionTitle>
                  <Link href="/deployments" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                    View all <ArrowRightIcon className="h-3 w-3" />
                  </Link>
                </div>
                <div className="overflow-hidden rounded-md border border-line shadow-card">
                  <table className="min-w-full divide-y divide-line text-sm">
                    <thead className="bg-surface-warm text-left text-[11px] uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Service</th>
                        <th className="px-4 py-3 font-semibold">Revision</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Risk</th>
                        <th className="px-4 py-3 font-semibold">Deployed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-surface">
                      {(deployments ?? []).slice(0, 5).map((deployment) => (
                        <tr key={deployment.id} className="transition-colors hover:bg-surface-warm/60">
                          <td className="px-4 py-3 font-medium text-ink">{deployment.service}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted">{deployment.revision}</td>
                          <td className="px-4 py-3 capitalize text-ink-muted">{deployment.status.replace("_", " ")}</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5">
                              <span className={`h-2 w-10 rounded-full ${riskBarTone(deployment.risk_score)}/25`}>
                                <span
                                  className={`block h-full rounded-full ${riskBarTone(deployment.risk_score)}`}
                                  style={{ width: `${deployment.risk_score}%` }}
                                />
                              </span>
                              <span className="font-case text-xs text-ink-muted">{deployment.risk_score}</span>
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                            {new Date(deployment.deployed_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </LifecycleSection>

            {/* 4. Fix */}
            <LifecycleSection
              number={4}
              title="Fix (remediation)"
              description="Approve and simulate safe remediation actions."
              action={
                <Link href="/remediation" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  Open Remediation Plans <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard
                  label="Pending remediation"
                  value={pendingPlans}
                  sub={`${plans?.length ?? 0} plans total`}
                  tone={pendingPlans > 0 ? "warning" : "success"}
                  icon={<ShieldIcon className="h-3.5 w-3.5" />}
                />
              </div>
            </LifecycleSection>

            {/* 5. Audit */}
            <LifecycleSection
              number={5}
              title="Audit"
              description="Every lifecycle step — build, deploy, monitor, fix — is recorded."
              action={
                <Link href="/audit-logs" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  Open Audit Log <ArrowRightIcon className="h-3 w-3" />
                </Link>
              }
            >
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <AuditLogTable entries={(auditLogs ?? []).slice(0, 6)} />
                </div>
                <div className="space-y-4 lg:col-span-5">
                  <Card className="p-4">
                    <SectionTitle className="mb-3">Safety guarantees</SectionTitle>
                    <SafetyGuarantees layout="list" className="border-0 bg-transparent p-0" />
                  </Card>
                  <Card>
                    <PanelHeader title="RBAC — current role" />
                    <div className="p-4">
                      <div className="mb-3 flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-soft text-xs font-bold text-blue">
                          LE
                        </span>
                        <div className="leading-tight">
                          <p className="text-sm font-semibold text-ink">Local Engineer</p>
                          <p className="text-xs capitalize text-ink-muted">engineer role</p>
                        </div>
                      </div>
                      <ul className="space-y-1.5 text-xs">
                        <li className="flex items-center gap-1.5 text-ink-muted">
                          <CheckCircleIcon className="h-3 w-3 shrink-0 text-green" /> Create investigations &amp; plans
                        </li>
                        <li className="flex items-center gap-1.5 text-ink-muted">
                          <LockIcon className="h-3 w-3 shrink-0" /> Cannot approve or execute remediation
                        </li>
                      </ul>
                    </div>
                  </Card>
                </div>
              </div>
            </LifecycleSection>

            {/* Terraform workflow (supports Build) */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <SectionTitle>Terraform safety workflow</SectionTitle>
                <Link href="/terraform" className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2">
                  View all <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>
              <Card className="p-5">
                {(terraformPlans ?? []).length === 0 ? (
                  <p className="text-sm text-ink-muted">No Terraform plans generated yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {(terraformPlans ?? []).slice(0, 4).map((plan) => {
                      const meta = TERRAFORM_STATUS_META[plan.status];
                      return (
                        <li
                          key={plan.id}
                          className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface-warm px-3.5 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <FileCodeIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                            <span className="truncate text-sm text-ink-muted">&ldquo;{plan.prompt}&rdquo;</span>
                          </div>
                          <Badge variant={meta.variant} className="shrink-0">
                            {meta.label}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
