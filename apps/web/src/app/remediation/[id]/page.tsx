"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  decideRemediationPlan,
  executeRemediationAction,
  getRemediationPlan,
  listUsers,
} from "@/lib/api";
import type { PlatformUser, RemediationPlanDetail } from "@/types";
import { RiskBadge } from "@/components/ConfidenceBadge";
import {
  Badge,
  Card,
  CodeBlock,
  DangerButton,
  ErrorState,
  ExhibitTag,
  Loading,
  PrimaryButton,
  SafetyGuarantees,
  SectionTitle,
  Stamp,
  type BadgeVariant,
} from "@/components/ui";
import {
  CheckCircleIcon,
  EyeIcon,
  LockIcon,
  ShieldIcon,
  TerminalIcon,
  UsersIcon,
  XCircleIcon,
} from "@/components/icons";

const STATUS_VARIANTS: Record<RemediationPlanDetail["status"], BadgeVariant> = {
  proposed: "info",
  approved: "success",
  rejected: "danger",
  executed: "purple",
};

const ROLE_DESCRIPTIONS: { role: PlatformUser["role"]; can: string }[] = [
  { role: "viewer", can: "Read reports and evidence" },
  { role: "engineer", can: "Create investigations and plans" },
  { role: "approver", can: "Approve/reject and execute" },
  { role: "admin", can: "Everything above" },
];

export default function RemediationDetailPage() {
  const params = useParams<{ id: string }>();
  const planId = Number(params.id);

  const [plan, setPlan] = useState<RemediationPlanDetail | null>(null);
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [actor, setActor] = useState("oncall-lead");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getRemediationPlan(planId)
      .then(setPlan)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load plan."));
  }, [planId]);

  useEffect(() => {
    load();
    listUsers().then(setUsers).catch(() => {});
  }, [load]);

  const actorUser = users.find((u) => u.username === actor);
  const actorCanApprove = actorUser?.role === "approver" || actorUser?.role === "admin";

  async function decide(decision: "approved" | "rejected") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await decideRemediationPlan(planId, {
        decided_by: actor,
        decision,
        comment: comment || undefined,
      });
      setPlan(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusy(false);
    }
  }

  async function execute(actionId: number) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await executeRemediationAction(planId, { action_id: actionId, executed_by: actor });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution refused.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !plan) return <ErrorState message={error} />;
  if (!plan) return <Loading label="Loading plan…" />;

  const executionsByAction = new Map(plan.executions.map((e) => [e.action_id, e]));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {plan.status === "approved" ? (
            <Stamp tone="green">Approved</Stamp>
          ) : plan.status === "rejected" ? (
            <Stamp tone="red">Rejected</Stamp>
          ) : (
            <Badge variant={STATUS_VARIANTS[plan.status]} className="capitalize">
              {plan.status}
            </Badge>
          )}
          <RiskBadge level={plan.overall_risk} />
          <Stamp tone="amber">Mock mode</Stamp>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{plan.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-normal text-ink-muted">{plan.problem_summary}</p>
      </div>

      <SafetyGuarantees />

      {/* RBAC + approval */}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldIcon className="h-4 w-4 text-blue" />
            <p className="text-sm font-semibold text-ink">Approval decision</p>
          </div>

          {plan.status === "proposed" ? (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="mb-1 block text-xs text-ink-muted">Acting as</label>
                  <select
                    value={actor}
                    onChange={(e) => setActor(e.target.value)}
                    className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
                  >
                    {users.map((user) => (
                      <option key={user.id} value={user.username}>
                        {user.display_name} ({user.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-[220px] flex-1">
                  <label className="mb-1 block text-xs text-ink-muted">Comment (optional)</label>
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                    placeholder="e.g. Evidence reviewed, rollback approved"
                  />
                </div>
              </div>

              {actorCanApprove ? (
                <div className="mt-4 flex gap-3">
                  <PrimaryButton onClick={() => decide("approved")} disabled={busy}>
                    <CheckCircleIcon className="h-4 w-4" /> Approve plan
                  </PrimaryButton>
                  <DangerButton onClick={() => decide("rejected")} disabled={busy}>
                    <XCircleIcon className="h-4 w-4" /> Reject
                  </DangerButton>
                </div>
              ) : (
                <div className="mt-4 flex items-start gap-2.5 rounded-md border border-line bg-surface px-4 py-3">
                  <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <p className="text-sm text-ink-muted">
                    <span className="font-medium text-ink-muted">Restricted:</span>{" "}
                    {actorUser
                      ? `${actorUser.display_name} has the ${actorUser.role} role, which cannot approve or execute remediation. Switch to an approver or admin.`
                      : "Select a user to see their permissions."}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              {plan.approvals.map((approval) => (
                <div key={approval.id} className="flex items-start gap-2.5">
                  {approval.decision === "approved" ? (
                    <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-green" />
                  ) : (
                    <XCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-red" />
                  )}
                  <p className="text-sm text-ink-muted">
                    <span className="font-medium capitalize">{approval.decision}</span> by{" "}
                    <span className="font-medium text-ink">{approval.decided_by}</span>
                    {approval.comment ? <> — &ldquo;{approval.comment}&rdquo;</> : null}
                    <span className="ml-1 text-xs text-ink-muted">
                      {new Date(approval.created_at).toLocaleString()}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* RBAC legend */}
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <UsersIcon className="h-4 w-4 text-blue" />
            <p className="text-sm font-semibold text-ink">Role-based access</p>
          </div>
          <div className="space-y-2">
            {ROLE_DESCRIPTIONS.map(({ role, can }) => {
              const isActorRole = actorUser?.role === role;
              return (
                <div
                  key={role}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                    isActorRole
                      ? "border-blue/30 bg-blue/[0.06]"
                      : "border-line bg-surface"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <EyeIcon className="h-3 w-3 text-ink-muted" />
                    <span className="text-xs font-semibold capitalize text-ink-muted">{role}</span>
                    {isActorRole && (
                      <span className="text-[10px] font-medium uppercase text-blue">
                        current
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-ink-muted">{can}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {error && <ErrorState message={error} />}

      {/* Stepper */}
      <section>
        <SectionTitle className="mb-4">Plan actions</SectionTitle>
        <div className="relative space-y-0">
          {plan.actions.map((action, index) => {
            const execution = executionsByAction.get(action.id);
            const isLast = index === plan.actions.length - 1;
            return (
              <div key={action.id} className="relative flex gap-4 pb-6">
                {/* stepper rail */}
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${
                      execution
                        ? "border-violet/40 bg-violet/15 text-violet"
                        : "border-line bg-surface-warm text-ink-muted"
                    }`}
                  >
                    {execution ? <CheckCircleIcon className="h-4 w-4" /> : index + 1}
                  </span>
                  {!isLast && (
                    <span
                      className={`mt-1 w-px flex-1 ${execution ? "bg-violet/40" : "bg-line"}`}
                      aria-hidden
                    />
                  )}
                </div>

                {/* card */}
                <Card className="flex-1 p-5">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{action.title}</p>
                    <RiskBadge level={action.risk} />
                    <ExhibitTag>{action.action_type}</ExhibitTag>
                    {!action.executable && (
                      <Badge variant="outline">
                        <EyeIcon className="h-3 w-3" /> manual step — human only
                      </Badge>
                    )}
                    {execution && (
                      <Badge variant="purple" className="ml-auto">
                        {execution.status} · {execution.mode}
                      </Badge>
                    )}
                  </div>

                  <p className="text-sm leading-normal text-ink-muted">{action.description}</p>

                  {action.command && <CodeBlock code={action.command} className="mt-3" />}

                  <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
                    <div className="rounded-md border border-line bg-surface-warm px-3 py-2">
                      <p className="font-case mb-0.5 font-semibold uppercase tracking-widest text-ink-muted">
                        Target
                      </p>
                      <p className="text-ink-muted">{action.target_resource}</p>
                    </div>
                    <div className="rounded-md border border-line bg-surface-warm px-3 py-2">
                      <p className="font-case mb-0.5 font-semibold uppercase tracking-widest text-ink-muted">
                        Blast radius
                      </p>
                      <p className="text-ink-muted">{action.blast_radius}</p>
                    </div>
                    <div className="rounded-md border border-line bg-surface-warm px-3 py-2">
                      <p className="font-case mb-0.5 font-semibold uppercase tracking-widest text-ink-muted">
                        Rollback plan
                      </p>
                      <p className="text-ink-muted">{action.rollback_plan}</p>
                    </div>
                  </div>

                  {action.executable &&
                    (plan.status === "approved" || plan.status === "executed") &&
                    !execution && (
                      <div className="mt-4">
                        {actorCanApprove ? (
                          <button
                            onClick={() => execute(action.id)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 rounded-md bg-violet px-4 py-2 text-sm font-semibold text-white transition duration-150 hover:bg-violet/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
                          >
                            <TerminalIcon className="h-4 w-4" /> Execute (simulated)
                          </button>
                        ) : (
                          <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                            <LockIcon className="h-3.5 w-3.5" /> Execution requires the approver or
                            admin role.
                          </p>
                        )}
                      </div>
                    )}

                  {execution && (
                    <div className="mt-4 overflow-hidden rounded-md border border-line">
                      <div className="flex items-center gap-2 border-b border-violet/20 bg-violet-soft px-3.5 py-2">
                        <TerminalIcon className="h-3.5 w-3.5 text-violet" />
                        <p className="font-case text-[11px] font-semibold uppercase tracking-widest text-violet">
                          Execution record · {execution.executed_by} ·{" "}
                          {new Date(execution.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="space-y-2 bg-command-bg px-3.5 py-3">
                        {execution.dry_run_output && (
                          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-normal text-command-text/70">
                            {execution.dry_run_output}
                          </pre>
                        )}
                        {execution.output && (
                          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-normal text-command-text">
                            {execution.output}
                          </pre>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
