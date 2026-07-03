"use client";

import { useState } from "react";
import type { InfrastructurePlan } from "@/types";
import { InfrastructureDiagram } from "@/components/InfrastructureDiagram";
import {
  Badge,
  CodeBlock,
  DangerButton,
  ExhibitTag,
  PanelHeader,
  PrimaryButton,
  Stamp,
} from "@/components/ui";
import { AlertIcon, CheckCircleIcon, TerminalIcon, XCircleIcon } from "@/components/icons";

const TABS = ["Console Steps", "Terraform", "Kubernetes YAML", "CLI Commands"] as const;
type Tab = (typeof TABS)[number];

const RISK_VARIANT = { low: "success", medium: "warning", high: "danger" } as const;

const ARCHITECTURE_LABELS: Record<string, string> = {
  network: "Network",
  compute: "Compute",
  load_balancer: "Load Balancer",
  database: "Database",
  storage: "Storage",
  kubernetes: "Kubernetes",
  iam_security: "IAM / Security",
  monitoring: "Monitoring",
};

const ARCHITECTURE_ORDER = ["network", "compute", "load_balancer", "database", "storage", "kubernetes", "iam_security", "monitoring"];

export function InfrastructurePlanCard({
  plan,
  onDecide,
  deciding = false,
}: {
  plan: InfrastructurePlan;
  onDecide?: (approve: boolean) => void;
  deciding?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("Console Steps");
  const availableTabs = TABS.filter((t) => t !== "Kubernetes YAML" || plan.kubernetes_yaml);

  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <ExhibitTag>{plan.provider}</ExhibitTag>
          <p className="text-sm font-semibold text-ink">&ldquo;{plan.prompt}&rdquo;</p>
        </div>
        <div className="flex items-center gap-2">
          {plan.status === "approved_not_created" ? (
            <Stamp tone="green">Approved — not created</Stamp>
          ) : plan.status === "rejected" ? (
            <Stamp tone="red">Rejected</Stamp>
          ) : (
            <Stamp tone="amber">Planned — not created</Stamp>
          )}
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <div>
            <p className="font-case mb-2 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
              Architecture plan · {plan.region}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ARCHITECTURE_ORDER.filter((key) => plan.architecture[key]).map((key) => (
                <div key={key} className="rounded-md border border-line bg-surface-warm p-3">
                  <p className="font-case text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                    {ARCHITECTURE_LABELS[key] ?? key}
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {plan.architecture[key].map((item) => (
                      <li key={item} className="text-xs leading-normal text-ink-secondary">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="font-case mb-2 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
              Infrastructure diagram
            </p>
            <div className="rounded-md border border-line bg-surface-warm p-4">
              <InfrastructureDiagram diagram={plan.diagram} />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap gap-1 border-b border-line">
              {availableTabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`font-case -mb-px border-b-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide transition ${
                    tab === t ? "border-blue text-blue" : "border-transparent text-ink-muted hover:text-ink"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="pt-3">
              {tab === "Console Steps" && (
                <ol className="space-y-2">
                  {plan.console_steps.map((step, index) => (
                    <li key={step} className="flex items-start gap-2.5 text-sm text-ink-secondary">
                      <span className="font-case mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue/15 text-[11px] font-bold text-blue">
                        {index + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              )}
              {tab === "Terraform" && <CodeBlock code={plan.terraform_code} tone="emerald" />}
              {tab === "Kubernetes YAML" && plan.kubernetes_yaml && <CodeBlock code={plan.kubernetes_yaml} tone="purple" />}
              {tab === "CLI Commands" && (
                <CodeBlock code={plan.cli_commands.join("\n")} tone="slate" />
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md border border-line bg-surface-warm p-3">
              <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Est. cost / month</p>
              <p className="mt-1 text-xl font-semibold text-ink">${plan.estimated_cost_monthly_usd}</p>
            </div>
            <div className="rounded-md border border-line bg-surface-warm p-3">
              <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Risk</p>
              <div className="mt-1.5">
                <Badge variant={RISK_VARIANT[plan.risk_level]} className="capitalize">
                  {plan.risk_level}
                </Badge>
              </div>
            </div>
          </div>

          <div className="rounded-md border-l-[3px] border-amber bg-amber-soft p-3.5">
            <p className="font-case mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber">
              <AlertIcon className="h-3 w-3" /> Security warnings
            </p>
            <ul className="space-y-1">
              {plan.security_warnings.map((warning) => (
                <li key={warning} className="text-xs leading-normal text-ink">
                  {warning}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-md border border-line bg-surface-warm p-3.5">
            <p className="font-case mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
              Deployment steps
            </p>
            <ol className="space-y-1">
              {plan.deployment_steps.map((step, index) => (
                <li key={step} className="flex items-start gap-2 text-xs text-ink-secondary">
                  <span className="font-case text-ink-muted">{index + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          {plan.status === "planned_not_created" && onDecide && (
            <div className="flex gap-2">
              <PrimaryButton onClick={() => onDecide(true)} disabled={deciding} className="flex-1 justify-center">
                <CheckCircleIcon className="h-4 w-4" /> Approve
              </PrimaryButton>
              <DangerButton onClick={() => onDecide(false)} disabled={deciding} className="flex-1 justify-center">
                <XCircleIcon className="h-4 w-4" /> Reject
              </DangerButton>
            </div>
          )}

          <p className="font-case flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-ink-muted">
            <TerminalIcon className="h-3 w-3" /> {plan.plan_name} · {new Date(plan.created_at).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}
