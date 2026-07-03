"use client";

import { useEffect, useState } from "react";
import { decideTerraformPlan, generateTerraformPlan, listTerraformPlans } from "@/lib/api";
import type { TerraformPlan } from "@/types";
import {
  Badge,
  Card,
  CodeBlock,
  DangerButton,
  EmptyState,
  ErrorState,
  ExhibitTag,
  PageHeader,
  PrimaryButton,
  SafetyBanner,
  SafetyGuarantees,
  Stamp,
  type BadgeVariant,
} from "@/components/ui";
import {
  AlertIcon,
  CheckCircleIcon,
  FileCodeIcon,
  LockIcon,
  SpinnerIcon,
  XCircleIcon,
} from "@/components/icons";

const STATUS_META: Record<TerraformPlan["status"], { label: string; variant: BadgeVariant }> = {
  awaiting_review: { label: "Awaiting review", variant: "info" },
  approved_not_applied: { label: "Approved — not applied", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
};

export default function TerraformPage() {
  const [plans, setPlans] = useState<TerraformPlan[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTerraformPlans().then(setPlans).catch(() => {});
  }, []);

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const plan = await generateTerraformPlan(prompt.trim());
      setPlans((current) => [plan, ...current]);
      setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecision(planId: number, approve: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await decideTerraformPlan(planId, { decided_by: "admin", approve });
      setPlans((current) => current.map((p) => (p.id === planId ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Infrastructure as Code"
        title="Terraform automation"
        description="Generate Terraform modules from a prompt, review the (mock) validate/plan output and warnings, then approve or reject."
      />

      <SafetyBanner>
        <b>This platform never runs terraform apply — no apply endpoint exists.</b> Approved
        modules are marked <ExhibitTag>approved_not_applied</ExhibitTag> and are meant to go
        through a Git PR pipeline with human review.
      </SafetyBanner>

      <SafetyGuarantees />

      <Card className="p-6">
        <form onSubmit={handleGenerate}>
          <label className="mb-2 flex items-center gap-2 text-sm font-medium text-ink-muted">
            <FileCodeIcon className="h-4 w-4 text-blue" />
            Describe the infrastructure you need
          </label>
          <div className="flex flex-wrap gap-3">
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Create an encrypted S3 bucket for backups"
              className="min-w-[280px] flex-1 rounded-md border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-blue/60 focus:outline-none focus:ring-2 focus:ring-blue/20"
            />
            <PrimaryButton type="submit" disabled={busy || !prompt.trim()}>
              {busy ? (
                <>
                  <SpinnerIcon className="h-4 w-4" /> Generating…
                </>
              ) : (
                "Generate module"
              )}
            </PrimaryButton>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
            Templates available: S3 bucket (encrypted, versioned, public-access blocked) · VPC with
            private subnets · EC2 instance with encrypted root volume.
          </p>
        </form>
      </Card>

      {error && <ErrorState message={error} />}

      {plans.length === 0 && (
        <EmptyState
          icon={<FileCodeIcon className="h-5 w-5" />}
          title="No Terraform plans yet"
          description="Generate your first module above — try “Create an encrypted S3 bucket for backups”."
        />
      )}

      <div className="space-y-5">
        {plans.map((plan) => {
          const meta = STATUS_META[plan.status];
          return (
            <Card key={plan.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <FileCodeIcon className="h-4 w-4 text-amber" />
                  <p className="text-sm font-medium text-ink">&ldquo;{plan.prompt}&rdquo;</p>
                </div>
                <div className="flex items-center gap-2">
                  <ExhibitTag>{plan.module_name}</ExhibitTag>
                  {plan.status === "approved_not_applied" ? (
                    <Stamp tone="green">Approved</Stamp>
                  ) : plan.status === "rejected" ? (
                    <Stamp tone="red">Rejected</Stamp>
                  ) : (
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  )}
                </div>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <p className="font-case mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                    Generated module
                  </p>
                  <CodeBlock code={plan.terraform_code} className="max-h-72 overflow-y-auto" />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="font-case mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      <CheckCircleIcon className="h-3 w-3 text-green" /> Validate result (mock)
                    </p>
                    <CodeBlock code={plan.validate_output} tone="slate" />
                  </div>
                  <div>
                    <p className="font-case mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      <FileCodeIcon className="h-3 w-3 text-blue" /> Plan result (mock)
                    </p>
                    <CodeBlock code={plan.plan_output} tone="slate" />
                  </div>
                </div>

                {(plan.cost_warnings.length > 0 || plan.security_warnings.length > 0) && (
                  <div className="space-y-1.5 rounded-md border border-line bg-surface-warm px-4 py-3">
                    {plan.cost_warnings.map((warning) => (
                      <p key={warning} className="flex items-start gap-2 text-xs text-amber">
                        <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Cost: {warning}
                      </p>
                    ))}
                    {plan.security_warnings.map((warning) => (
                      <p key={warning} className="flex items-start gap-2 text-xs text-red">
                        <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Security: {warning}
                      </p>
                    ))}
                  </div>
                )}

                {plan.status === "awaiting_review" && (
                  <div className="flex gap-3">
                    <PrimaryButton onClick={() => handleDecision(plan.id, true)} disabled={busy}>
                      <CheckCircleIcon className="h-4 w-4" /> Approve (no apply)
                    </PrimaryButton>
                    <DangerButton onClick={() => handleDecision(plan.id, false)} disabled={busy}>
                      <XCircleIcon className="h-4 w-4" /> Reject
                    </DangerButton>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
