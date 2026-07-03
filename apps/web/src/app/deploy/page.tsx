"use client";

import { useEffect, useState } from "react";
import {
  decideAppDeploymentPlan,
  generateAppDeploymentPlan,
  listAppDeploymentPlans,
  listInfrastructurePlans,
} from "@/lib/api";
import type { AppDeploymentPlan, InfrastructurePlan } from "@/types";
import {
  Card,
  DangerButton,
  EmptyState,
  ErrorState,
  ExhibitTag,
  PageHeader,
  PrimaryButton,
  Stamp,
} from "@/components/ui";
import { CheckCircleIcon, EyeIcon, RocketIcon, SpinnerIcon, XCircleIcon } from "@/components/icons";

export default function DeployApplicationPage() {
  const [infraPlans, setInfraPlans] = useState<InfrastructurePlan[]>([]);
  const [plans, setPlans] = useState<AppDeploymentPlan[] | null>(null);
  const [targetId, setTargetId] = useState<string>("");
  const [appName, setAppName] = useState("");
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [decidingId, setDecidingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listInfrastructurePlans().then(setInfraPlans).catch(() => {});
    listAppDeploymentPlans()
      .then(setPlans)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load deployment plans."));
  }, []);

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    if (!appName.trim() || !image.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const plan = await generateAppDeploymentPlan({
        infrastructure_plan_id: targetId ? Number(targetId) : null,
        app_name: appName.trim(),
        image: image.trim(),
      });
      setPlans((current) => [plan, ...(current ?? [])]);
      setAppName("");
      setImage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(planId: number, approve: boolean) {
    if (decidingId) return;
    setDecidingId(planId);
    setError(null);
    try {
      const updated = await decideAppDeploymentPlan(planId, { decided_by: "oncall-lead", approve });
      setPlans((current) => (current ?? []).map((p) => (p.id === planId ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lifecycle · Deploy"
        title="Deploy Application"
        description="Ship an application onto previously built (mock) infrastructure. Plans are proposals only — nothing is built, pushed, or applied for real."
      />

      <Card className="p-6">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="font-case mb-1 block text-[11px] uppercase tracking-widest text-ink-muted">
                Target infrastructure
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">No infrastructure plan (generic mock target)</option>
                {infraPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.provider} · {plan.region} · {plan.plan_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-case mb-1 block text-[11px] uppercase tracking-widest text-ink-muted">App name</label>
              <input
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="e.g. checkout-service"
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>
          </div>
          <div>
            <label className="font-case mb-1 block text-[11px] uppercase tracking-widest text-ink-muted">
              Image / artifact
            </label>
            <input
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="e.g. checkout-service:1.4.0"
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <PrimaryButton type="submit" disabled={busy || !appName.trim() || !image.trim()}>
              {busy ? (
                <>
                  <SpinnerIcon className="h-4 w-4" /> Planning deployment…
                </>
              ) : (
                "Generate deployment plan"
              )}
            </PrimaryButton>
            <p className="text-xs text-ink-muted">Simulated only — no image is built, pushed, or applied.</p>
          </div>
        </form>
      </Card>

      {error && <ErrorState message={error} />}

      {plans && plans.length === 0 && (
        <EmptyState
          icon={<RocketIcon className="h-5 w-5" />}
          title="No deployment plans yet"
          description="Pick a target and enter an app name above to generate your first deployment plan."
        />
      )}

      <div className="space-y-5">
        {(plans ?? []).map((plan) => (
          <Card key={plan.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <ExhibitTag>{plan.app_name}</ExhibitTag>
                <p className="text-sm font-medium text-ink">{plan.image}</p>
              </div>
              {plan.status === "approved_not_created" ? (
                <Stamp tone="green">Approved — not created</Stamp>
              ) : plan.status === "rejected" ? (
                <Stamp tone="red">Rejected</Stamp>
              ) : (
                <Stamp tone="amber">Planned — not created</Stamp>
              )}
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <div>
                <p className="font-case mb-1 text-[10px] uppercase tracking-widest text-ink-muted">Target</p>
                <p className="mb-4 text-sm text-ink-secondary">{plan.target_summary}</p>
                <p className="font-case mb-1.5 text-[10px] uppercase tracking-widest text-ink-muted">Deployment steps</p>
                <ol className="space-y-1.5">
                  {plan.steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-2 text-sm text-ink-secondary">
                      <span className="font-case text-ink-muted">{index + 1}.</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="font-case mb-1.5 text-[10px] uppercase tracking-widest text-ink-muted">
                  Monitoring &amp; observability
                </p>
                <ul className="mb-4 space-y-1.5">
                  {plan.monitoring_steps.map((step) => (
                    <li key={step} className="flex items-start gap-2 text-sm text-ink-secondary">
                      <EyeIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" />
                      {step}
                    </li>
                  ))}
                </ul>
                {plan.status === "planned_not_created" && (
                  <div className="flex gap-3">
                    <PrimaryButton onClick={() => handleDecision(plan.id, true)} disabled={decidingId === plan.id}>
                      <CheckCircleIcon className="h-4 w-4" /> Approve
                    </PrimaryButton>
                    <DangerButton onClick={() => handleDecision(plan.id, false)} disabled={decidingId === plan.id}>
                      <XCircleIcon className="h-4 w-4" /> Reject
                    </DangerButton>
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
