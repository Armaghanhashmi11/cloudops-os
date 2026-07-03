import type { AuditLogEntry } from "@/types";
import { Card, EmptyState } from "@/components/ui";
import {
  ClipboardIcon,
  FileCodeIcon,
  HammerIcon,
  RocketIcon,
  SearchIcon,
  ShieldIcon,
  TerminalIcon,
} from "@/components/icons";

// Map action prefixes to icon + accent so the ledger reads at a glance —
// one branch per lifecycle stage (Build, Deploy, Monitor, Fix, Audit).
function actionMeta(action: string): {
  icon: React.ComponentType<{ className?: string }>;
  tick: string;
  text: string;
} {
  if (action.startsWith("infrastructure."))
    return { icon: HammerIcon, tick: "border-l-cyan", text: "text-cyan" };
  if (action.startsWith("app_deployment."))
    return { icon: RocketIcon, tick: "border-l-violet", text: "text-violet" };
  if (action.startsWith("investigation."))
    return { icon: SearchIcon, tick: "border-l-blue", text: "text-blue" };
  if (action.includes("executed"))
    return { icon: TerminalIcon, tick: "border-l-violet", text: "text-violet" };
  if (action.startsWith("remediation."))
    return { icon: ShieldIcon, tick: "border-l-green", text: "text-green" };
  if (action.startsWith("terraform."))
    return { icon: FileCodeIcon, tick: "border-l-amber", text: "text-amber" };
  return { icon: ClipboardIcon, tick: "border-l-ink-muted", text: "text-ink-muted" };
}

export function AuditLogTable({ entries }: { entries: AuditLogEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardIcon className="h-5 w-5" />}
        title="No audit events yet"
        description="Build infrastructure, deploy an app, or run an investigation — every lifecycle step will appear here."
      />
    );
  }

  // The ledger reads newest-first on screen but the entry number reflects
  // true recording order — row 1 is the first thing that ever happened.
  const total = entries.length;

  return (
    <Card className="overflow-hidden">
      <ol>
        {entries.map((entry, index) => {
          const meta = actionMeta(entry.action);
          const Icon = meta.icon;
          const detailText = JSON.stringify(entry.details);
          return (
            <li key={entry.id} className={`border-l-2 ${meta.tick} ${index > 0 ? "border-t border-line" : ""}`}>
              <div className="flex items-start gap-3 px-4 py-3">
                <span className="font-case mt-0.5 w-6 shrink-0 text-right text-[11px] text-ink-muted">
                  {total - index}
                </span>
                <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${meta.text}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <code className={`font-mono text-xs font-semibold ${meta.text}`}>{entry.action}</code>
                    <span className="font-case text-[11px] text-ink-muted">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    actor <span className="font-medium text-ink">{entry.actor}</span>
                    {entry.investigation_id ? (
                      <>
                        {" · "}investigation <span className="font-medium text-ink">#{entry.investigation_id}</span>
                      </>
                    ) : null}
                  </p>
                  {detailText !== "{}" && (
                    <details className="mt-1.5">
                      <summary className="font-case text-[10px] uppercase tracking-wide text-ink-muted hover:text-ink">
                        details
                      </summary>
                      <pre className="mt-1 max-w-2xl overflow-x-auto rounded-sm border border-line bg-surface-warm px-3 py-2 font-mono text-[11px] text-ink-muted">
                        {JSON.stringify(entry.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
