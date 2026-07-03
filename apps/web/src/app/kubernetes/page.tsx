"use client";

import { useEffect, useState } from "react";
import { getKubernetesInventory, getKubernetesPodLogs } from "@/lib/api";
import type { KubernetesInventory, KubernetesPod, KubernetesPodLogs } from "@/types";
import {
  Badge,
  Card,
  CodeBlock,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  PanelHeader,
  SecondaryButton,
  Stamp,
  StatCard,
} from "@/components/ui";
import {
  AlertIcon,
  BoxIcon,
  ClockIcon,
  FileCodeIcon,
  LayersIcon,
  NetworkIcon,
  RocketIcon,
  ServerIcon,
  ShieldIcon,
  SpinnerIcon,
  TerminalIcon,
  XCircleIcon,
} from "@/components/icons";

const POD_PHASE_VARIANT: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  Running: "success",
  Pending: "warning",
  Failed: "danger",
  Succeeded: "neutral",
  Unknown: "neutral",
};

const FINDING_SEVERITY_META = {
  critical: { icon: XCircleIcon, tone: "border-l-red bg-red-soft text-red" },
  warning: { icon: AlertIcon, tone: "border-l-amber bg-amber-soft text-amber" },
} as const;

function StatusPanel({ inventory }: { inventory: KubernetesInventory }) {
  const { status } = inventory;
  return (
    <Card className="overflow-hidden">
      <PanelHeader
        title="Connector status"
        action={
          status.mode === "mock" ? (
            <Stamp tone="amber">Mock mode</Stamp>
          ) : status.connected ? (
            <Stamp tone="green">Kubernetes read-only · connected</Stamp>
          ) : (
            <Stamp tone="red">Kubernetes read-only · disconnected</Stamp>
          )
        }
      />
      <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        <div>
          <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Mode</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {status.mode === "mock" ? "Mock" : "Kubernetes read-only"}
          </p>
        </div>
        <div>
          <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Connection</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-ink">
            <span className={`h-1.5 w-1.5 rounded-full ${status.connected ? "bg-green" : "bg-red"}`} aria-hidden />
            {status.connected ? "Connected" : "Disconnected"}
          </p>
        </div>
        <div>
          <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Context</p>
          <p className="mt-1 truncate text-sm font-semibold text-ink" title={status.context ?? undefined}>
            {status.context ?? "—"}
          </p>
        </div>
        <div>
          <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">Cluster version</p>
          <p className="mt-1 text-sm font-semibold text-ink">{status.cluster_version ?? "—"}</p>
        </div>
      </div>
      {status.error && (
        <div className="border-t border-line px-5 py-4">
          <div className="flex items-start gap-3 rounded-md border-l-[3px] border-red bg-red-soft px-4 py-3">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red" />
            <div className="text-sm text-ink">
              <p className="font-case text-[10px] font-semibold uppercase tracking-wide text-red">{status.error.reason}</p>
              <p className="mt-0.5">{status.error.message}</p>
              <p className="mt-1.5 text-xs text-ink-muted">
                See <code className="font-mono">KUBERNETES_READONLY_SETUP.md</code> for KUBECONFIG / RBAC setup.
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function ResourceTable<T>({
  icon: Icon,
  title,
  count,
  columns,
  rows,
  rowKey,
  emptyLabel,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  count: number;
  columns: { key: string; label: string; render: (row: T) => React.ReactNode }[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  emptyLabel: string;
}) {
  return (
    <Card className="overflow-hidden">
      <PanelHeader
        title={`${title} · ${count}`}
        action={<Icon className="h-3.5 w-3.5 text-ink-muted" />}
      />
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-muted">{emptyLabel}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-line text-sm">
            <thead className="bg-surface-warm text-left text-[10px] uppercase tracking-wider text-ink-muted">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-2.5 font-semibold">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {rows.map((row, index) => (
                <tr key={rowKey(row, index)} className="transition-colors hover:bg-surface-warm/60">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-2.5 text-ink-secondary">
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function PodLogsViewer({
  pods,
  selected,
  onSelect,
}: {
  pods: KubernetesPod[];
  selected: KubernetesPod | null;
  onSelect: (pod: KubernetesPod | null) => void;
}) {
  const [tail, setTail] = useState(200);
  const [logs, setLogs] = useState<KubernetesPodLogs | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setLogs(null);
      return;
    }
    setLoading(true);
    setError(null);
    getKubernetesPodLogs(selected.namespace, selected.name, tail)
      .then(setLogs)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load pod logs."))
      .finally(() => setLoading(false));
  }, [selected, tail]);

  return (
    <Card className="overflow-hidden">
      <PanelHeader
        title="Pod logs viewer"
        action={
          selected && (
            <SecondaryButton onClick={() => onSelect(null)} className="px-2.5 py-1 text-xs">
              Close
            </SecondaryButton>
          )
        }
      />
      <div className="p-5">
        {!selected ? (
          <EmptyState
            icon={<TerminalIcon className="h-5 w-5" />}
            title="No pod selected"
            description="Click “View logs” on any pod in the table below to read its most recent output (read-only, tail-limited)."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink">
                {selected.namespace}/{selected.name}
              </p>
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                Tail lines
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={tail}
                  onChange={(e) => setTail(Math.min(2000, Math.max(1, Number(e.target.value) || 200)))}
                  className="w-20 rounded-md border border-line bg-surface px-2 py-1 text-xs text-ink"
                />
              </label>
            </div>
            {loading && <Loading label="Reading pod logs…" />}
            {error && <ErrorState message={error} />}
            {logs && !loading && <CodeBlock code={logs.log || "(no log output)"} tone="slate" className="max-h-80 overflow-y-auto" />}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function KubernetesPage() {
  const [inventory, setInventory] = useState<KubernetesInventory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPod, setSelectedPod] = useState<KubernetesPod | null>(null);

  useEffect(() => {
    getKubernetesInventory()
      .then(setInventory)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load Kubernetes inventory."));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Infrastructure"
        title="Kubernetes"
        description="Read-only cluster inventory. In mock mode this is demo data; with KUBERNETES_CONNECTOR_MODE=kubernetes_readonly it reads a real cluster via get/list/watch calls only — no kubectl, no writes, ever."
      />

      {error && <ErrorState message={error} />}
      {!inventory && !error && <Loading label="Loading Kubernetes inventory…" />}

      {inventory && (
        <>
          <StatusPanel inventory={inventory} />

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <StatCard label="Namespaces" value={inventory.counts.namespace_count} tone="neutral" icon={<BoxIcon className="h-3.5 w-3.5" />} />
            <StatCard label="Nodes" value={inventory.counts.node_count} tone="info" icon={<ServerIcon className="h-3.5 w-3.5" />} />
            <StatCard label="Pods" value={inventory.counts.pod_count} tone="neutral" icon={<LayersIcon className="h-3.5 w-3.5" />} />
            <StatCard
              label="Unhealthy pods"
              value={inventory.counts.unhealthy_pod_count}
              tone={inventory.counts.unhealthy_pod_count > 0 ? "danger" : "success"}
              icon={<AlertIcon className="h-3.5 w-3.5" />}
            />
            <StatCard
              label="Restart count"
              value={inventory.counts.restart_count_total}
              tone={inventory.counts.restart_count_total > 0 ? "warning" : "success"}
              icon={<ShieldIcon className="h-3.5 w-3.5" />}
            />
          </div>

          <Card className="overflow-hidden">
            <PanelHeader title={`Health findings · ${inventory.health_findings.length}`} />
            {inventory.health_findings.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-muted">
                {inventory.status.connected
                  ? "No issues detected — every pod and deployment looks healthy."
                  : "Not connected — no findings to show."}
              </p>
            ) : (
              <ul>
                {inventory.health_findings.map((finding, index) => {
                  const meta = FINDING_SEVERITY_META[finding.severity];
                  const Icon = meta.icon;
                  return (
                    <li
                      key={`${finding.resource}-${finding.kind}-${index}`}
                      className={`flex items-start gap-3 border-l-2 px-4 py-3 ${meta.tone} ${index > 0 ? "border-t border-line" : ""}`}
                    >
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">
                          {finding.kind} <span className="font-mono font-normal opacity-80">· {finding.resource}</span>
                        </p>
                        <p className="mt-0.5 text-xs leading-normal text-ink">{finding.message}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <PodLogsViewer pods={inventory.pods} selected={selectedPod} onSelect={setSelectedPod} />

          <ResourceTable
            icon={LayersIcon}
            title="Pods"
            count={inventory.pods.length}
            rows={inventory.pods}
            rowKey={(p) => `${p.namespace}/${p.name}`}
            emptyLabel="No pods found."
            columns={[
              { key: "name", label: "Pod", render: (p) => <span className="font-mono text-xs">{p.name}</span> },
              { key: "namespace", label: "Namespace", render: (p) => p.namespace },
              {
                key: "phase",
                label: "Phase",
                render: (p) => <Badge variant={POD_PHASE_VARIANT[p.phase] ?? "neutral"}>{p.phase}</Badge>,
              },
              { key: "ready", label: "Ready", render: (p) => <span className="font-mono text-xs">{p.ready}</span> },
              {
                key: "restarts",
                label: "Restarts",
                render: (p) => <span className={p.restart_count > 0 ? "font-semibold text-amber" : ""}>{p.restart_count}</span>,
              },
              { key: "issue", label: "Issue", render: (p) => (p.issue_reason ? <Badge variant="danger">{p.issue_reason}</Badge> : "—") },
              {
                key: "logs",
                label: "Logs",
                render: (p) => (
                  <button
                    type="button"
                    onClick={() => setSelectedPod(p)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue hover:underline underline-offset-2"
                  >
                    <TerminalIcon className="h-3 w-3" /> View logs
                  </button>
                ),
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            <ResourceTable
              icon={BoxIcon}
              title="Namespaces"
              count={inventory.namespaces.length}
              rows={inventory.namespaces}
              rowKey={(n) => n.name}
              emptyLabel="No namespaces found."
              columns={[
                { key: "name", label: "Name", render: (n) => n.name },
                { key: "status", label: "Status", render: (n) => <Badge variant="neutral">{n.status}</Badge> },
              ]}
            />
            <ResourceTable
              icon={ServerIcon}
              title="Nodes"
              count={inventory.nodes.length}
              rows={inventory.nodes}
              rowKey={(n) => n.name}
              emptyLabel="No nodes found."
              columns={[
                { key: "name", label: "Node", render: (n) => <span className="font-mono text-xs">{n.name}</span> },
                { key: "status", label: "Status", render: (n) => <Badge variant={n.status === "Ready" ? "success" : "danger"}>{n.status}</Badge> },
                { key: "cpu", label: "CPU alloc.", render: (n) => n.cpu_allocatable ?? "—" },
                { key: "memory", label: "Memory alloc.", render: (n) => n.memory_allocatable ?? "—" },
              ]}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <ResourceTable
              icon={RocketIcon}
              title="Deployments"
              count={inventory.deployments.length}
              rows={inventory.deployments}
              rowKey={(d) => `${d.namespace}/${d.name}`}
              emptyLabel="No deployments found."
              columns={[
                { key: "name", label: "Deployment", render: (d) => d.name },
                { key: "namespace", label: "Namespace", render: (d) => d.namespace },
                {
                  key: "replicas",
                  label: "Replicas",
                  render: (d) => (
                    <span className={d.unavailable_replicas > 0 ? "font-semibold text-amber" : ""}>
                      {d.available_replicas}/{d.desired_replicas}
                    </span>
                  ),
                },
              ]}
            />
            <ResourceTable
              icon={NetworkIcon}
              title="Services"
              count={inventory.services.length}
              rows={inventory.services}
              rowKey={(s) => `${s.namespace}/${s.name}`}
              emptyLabel="No services found."
              columns={[
                { key: "name", label: "Service", render: (s) => s.name },
                { key: "namespace", label: "Namespace", render: (s) => s.namespace },
                { key: "type", label: "Type", render: (s) => <Badge variant="neutral">{s.type}</Badge> },
                { key: "ports", label: "Ports", render: (s) => <span className="font-mono text-xs">{s.ports.join(", ") || "—"}</span> },
              ]}
            />
          </div>

          <ResourceTable
            icon={ClockIcon}
            title="Recent events"
            count={inventory.events.length}
            rows={inventory.events}
            rowKey={(e, i) => `${e.namespace}-${e.reason}-${e.last_seen}-${i}`}
            emptyLabel="No recent events."
            columns={[
              {
                key: "type",
                label: "Type",
                render: (e) => <Badge variant={e.type === "Warning" ? "warning" : "neutral"}>{e.type ?? "—"}</Badge>,
              },
              { key: "reason", label: "Reason", render: (e) => e.reason ?? "—" },
              { key: "object", label: "Object", render: (e) => <span className="font-mono text-xs">{e.involved_object ?? "—"}</span> },
              { key: "message", label: "Message", render: (e) => <span className="text-xs">{e.message ?? "—"}</span> },
              { key: "count", label: "Count", render: (e) => e.count },
            ]}
          />

          <Card className="flex items-start gap-3 p-4">
            <FileCodeIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
            <p className="text-xs leading-normal text-ink-muted">
              Every read here is a <span className="font-mono">list</span>/<span className="font-mono">get</span> call
              via the official Kubernetes client — this page never creates, updates, deletes, patches, scales, execs,
              or port-forwards anything. See <span className="font-mono">KUBERNETES_READONLY_SETUP.md</span> for setup
              and the exact RBAC permissions required.
            </p>
          </Card>
        </>
      )}
    </div>
  );
}
