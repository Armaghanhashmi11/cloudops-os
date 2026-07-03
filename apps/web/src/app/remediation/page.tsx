"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { listRemediationPlans } from "@/lib/api";
import type { RemediationPlan } from "@/types";
import { RiskBadge } from "@/components/ConfidenceBadge";
import {
  Badge,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  SafetyGuarantees,
  type BadgeVariant,
} from "@/components/ui";
import { ArrowRightIcon, ShieldIcon } from "@/components/icons";

const STATUS_VARIANTS: Record<RemediationPlan["status"], BadgeVariant> = {
  proposed: "info",
  approved: "success",
  rejected: "danger",
  executed: "purple",
};

export default function RemediationListPage() {
  const [plans, setPlans] = useState<RemediationPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listRemediationPlans()
      .then(setPlans)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load plans."));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Safe Remediation"
        title="Remediation plans"
        description="Plans are generated from incident reports. Every plan requires explicit human approval, and this build only ever performs simulated (mock) execution."
      />

      <SafetyGuarantees />

      {error && <ErrorState message={error} />}
      {!plans && !error && <Loading label="Loading plans…" />}
      {plans && plans.length === 0 && (
        <EmptyState
          icon={<ShieldIcon className="h-5 w-5" />}
          title="No remediation plans yet"
          description="Open a completed investigation report and click “Generate remediation plan”."
          action={
            <Link
              href="/investigations"
              className="inline-flex items-center gap-1 text-sm font-medium text-blue hover:underline underline-offset-2"
            >
              Go to investigations <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          }
        />
      )}
      {plans && plans.length > 0 && (
        <div className="overflow-hidden rounded-md border border-line shadow-card">
          <table className="min-w-full divide-y divide-line text-sm">
            <thead className="bg-surface-warm text-left text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Plan</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Risk</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {plans.map((plan) => (
                <tr key={plan.id} className="transition-colors hover:bg-surface-warm/50">
                  <td className="max-w-md px-4 py-3.5 font-medium text-ink">{plan.title}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={STATUS_VARIANTS[plan.status]} className="capitalize">
                      {plan.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <RiskBadge level={plan.overall_risk} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-ink-muted">
                    {new Date(plan.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link
                      href={`/remediation/${plan.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium text-blue hover:underline underline-offset-2"
                    >
                      Review <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
