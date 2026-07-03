"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { decideInfrastructurePlan, generateInfrastructurePlan, listInfrastructurePlans } from "@/lib/api";
import type { CloudProviderId, InfrastructurePlan } from "@/types";
import { ProviderSelector } from "@/components/ProviderSelector";
import { InfrastructurePlanCard } from "@/components/InfrastructurePlanCard";
import { Card, EmptyState, ErrorState, PanelHeader, PrimaryButton, SafetyBanner } from "@/components/ui";
import {
  CheckCircleIcon,
  FileCodeIcon,
  HammerIcon,
  LockIcon,
  NetworkIcon,
  SpinnerIcon,
  TerminalIcon,
} from "@/components/icons";

// The mental model for this whole page, stated once, visually, before the
// form: a prompt only ever produces a reviewable plan — never a resource.
const BUILD_FLOW: {
  title: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "blue" | "violet" | "cyan" | "green" | "ink";
}[] = [
  {
    title: "Prompt",
    caption: "Describe the environment in plain language — no forms.",
    icon: TerminalIcon,
    tone: "blue",
  },
  {
    title: "Architecture Plan",
    caption: "Resource breakdown, diagram, cost estimate, and risk level.",
    icon: NetworkIcon,
    tone: "violet",
  },
  {
    title: "Console / IaC",
    caption: "Console steps, Terraform, Kubernetes YAML, and CLI — generated only.",
    icon: FileCodeIcon,
    tone: "cyan",
  },
  {
    title: "Approval",
    caption: "planned_not_created → approved_not_created. Human sign-off required.",
    icon: CheckCircleIcon,
    tone: "green",
  },
  {
    title: "Not Created Yet",
    caption: "No apply step exists. Nothing is ever provisioned.",
    icon: LockIcon,
    tone: "ink",
  },
];

const FLOW_TONE: Record<(typeof BUILD_FLOW)[number]["tone"], string> = {
  blue: "border-blue bg-blue-soft text-blue",
  violet: "border-violet bg-violet-soft text-violet",
  cyan: "border-cyan bg-cyan-soft text-cyan",
  green: "border-green bg-green-soft text-green",
  ink: "border-line bg-surface-warm text-ink-muted",
};

function BuildFlowStrip() {
  return (
    <Card className="overflow-hidden">
      <PanelHeader title="How Build Infrastructure works" />
      <div className="relative p-5">
        <span
          className="absolute left-[calc(10%+4px)] right-[calc(10%+4px)] top-[38px] z-0 hidden h-px bg-line sm:block"
          aria-hidden
        />
        <ol className="grid grid-cols-1 gap-6 sm:grid-cols-5 sm:gap-3">
          {BUILD_FLOW.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="flex flex-col items-center text-center">
                <span
                  className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${FLOW_TONE[step.tone]}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <p className="font-case mt-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink">
                  {index + 1}. {step.title}
                </p>
                <p className="mt-1 max-w-[13rem] text-[11px] leading-snug text-ink-muted sm:max-w-[9.5rem]">
                  {step.caption}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

const EXAMPLE_PROMPTS = [
  "Create an AWS production environment in eu-central-1 with VPC, 2 public subnets, 2 private subnets, ALB, EC2 Auto Scaling group, RDS database, S3 bucket, CloudWatch monitoring, and EKS cluster.",
  "Create a Kubernetes cluster with 3 nodes, an ingress controller, and monitoring.",
  "Create an Azure virtual network with a VM scale set and a load balancer.",
  "Create a GCP VPC with a managed instance group and Cloud SQL database.",
];

export default function BuildInfrastructurePage() {
  const [provider, setProvider] = useState<CloudProviderId>("aws");
  const [region, setRegion] = useState("eu-central-1");
  const [prompt, setPrompt] = useState("");
  const [plans, setPlans] = useState<InfrastructurePlan[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [decidingId, setDecidingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listInfrastructurePlans()
      .then(setPlans)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load infrastructure plans."));
  }, []);

  async function handleGenerate(event: React.FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const plan = await generateInfrastructurePlan({ prompt: prompt.trim(), provider, region: region.trim() || "eu-central-1" });
      setPlans((current) => [plan, ...(current ?? [])]);
      setPrompt("");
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
      const updated = await decideInfrastructurePlan(planId, { decided_by: "admin", approve });
      setPlans((current) => (current ?? []).map((p) => (p.id === planId ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-case mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-blue">
            Case log · build infrastructure
          </p>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Build Infrastructure</h1>
          <p className="mt-1.5 text-sm leading-normal text-ink-muted">
            Describe the environment you need in plain language. The platform designs a provider-specific
            architecture plan, a diagram, console steps, and mock Terraform/YAML/CLI output — nothing is
            provisioned until you approve, and even then it only moves to{" "}
            <span className="font-case text-ink">approved_not_created</span>.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="font-case shrink-0 rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium uppercase tracking-wide text-ink-secondary hover:border-blue/40 hover:text-blue"
        >
          Lifecycle dashboard →
        </Link>
      </div>

      <BuildFlowStrip />

      <SafetyBanner>
        <span className="font-medium">No real infrastructure is ever created here.</span> Every plan is
        generated only — there is no Terraform apply, no kubectl apply, and no code path anywhere in this
        build that can create, modify, or delete a real AWS, Azure, GCP, or Kubernetes resource. A plan
        starts as <span className="font-case">planned_not_created</span> and, once approved, moves to{" "}
        <span className="font-case">approved_not_created</span> — never further.
      </SafetyBanner>

      <Card className="p-6">
        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label className="font-case mb-2 block text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Cloud provider
            </label>
            <ProviderSelector value={provider} onChange={setProvider} />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px]">
              <label className="font-case mb-1 block text-[11px] uppercase tracking-widest text-ink-muted">Region</label>
              <input
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. eu-central-1"
                className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-blue/60 focus:outline-none focus:ring-2 focus:ring-blue/20"
              />
            </div>
          </div>

          <div>
            <label className="font-case mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <HammerIcon className="h-3.5 w-3.5 text-blue" />
              Describe the infrastructure you need
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Create an AWS production environment with a VPC, ALB, EC2 Auto Scaling group, RDS database, and EKS cluster."
              rows={4}
              className="w-full resize-none rounded-md border border-line bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-muted transition-colors focus:border-blue/60 focus:outline-none focus:ring-2 focus:ring-blue/20"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPrompt(example)}
                className="font-case max-w-xs truncate rounded-sm border border-line bg-surface-warm px-2.5 py-1.5 text-left text-[11px] text-ink-muted transition duration-200 hover:border-blue/40 hover:text-blue"
                title={example}
              >
                {example}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <PrimaryButton type="submit" disabled={busy || !prompt.trim()}>
              {busy ? (
                <>
                  <SpinnerIcon className="h-4 w-4" /> Designing infrastructure…
                </>
              ) : (
                "Generate architecture plan"
              )}
            </PrimaryButton>
            <p className="text-xs text-ink-muted">
              Simulated only — no AWS/Azure/GCP/Kubernetes resources are ever created.
            </p>
          </div>
        </form>
      </Card>

      {error && <ErrorState message={error} />}

      {plans && plans.length === 0 && (
        <EmptyState
          icon={<HammerIcon className="h-5 w-5" />}
          title="No infrastructure plans yet"
          description="Describe an environment above to generate your first architecture plan."
        />
      )}

      <div className="space-y-5">
        {(plans ?? []).map((plan) => (
          <InfrastructurePlanCard
            key={plan.id}
            plan={plan}
            deciding={decidingId === plan.id}
            onDecide={(approve) => handleDecision(plan.id, approve)}
          />
        ))}
      </div>
    </div>
  );
}
