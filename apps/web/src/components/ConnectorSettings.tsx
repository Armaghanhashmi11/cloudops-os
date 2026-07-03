"use client";

import { useState } from "react";
import type { CloudConnector, ConnectorType } from "@/types";
import { createConnector } from "@/lib/api";
import { Badge, Card, PrimaryButton, type BadgeVariant } from "@/components/ui";
import { ActivityIcon, CloudIcon, LayersIcon, LockIcon } from "@/components/icons";

const STATUS_VARIANTS: Record<CloudConnector["status"], BadgeVariant> = {
  connected: "success",
  not_configured: "neutral",
  error: "danger",
};

const TYPE_META: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string }> = {
  aws: { icon: CloudIcon, color: "text-amber" },
  azure: { icon: CloudIcon, color: "text-cyan" },
  gcp: { icon: CloudIcon, color: "text-red" },
  kubernetes: { icon: LayersIcon, color: "text-blue" },
  monitoring: { icon: ActivityIcon, color: "text-green" },
};

export function ConnectorSettings({ initialConnectors }: { initialConnectors: CloudConnector[] }) {
  const [connectors, setConnectors] = useState(initialConnectors);
  const [name, setName] = useState("");
  const [type, setType] = useState<ConnectorType>("aws");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      const connector = await createConnector({ type, name: name.trim() });
      setConnectors((current) => [...current, connector]);
      setName("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {connectors.map((connector) => {
          const meta = TYPE_META[connector.type] ?? { icon: CloudIcon, color: "text-ink-muted" };
          const Icon = meta.icon;
          return (
            <Card key={connector.id} className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-warm">
                  <Icon className={`h-5 w-5 ${meta.color}`} />
                </span>
                <Badge variant={STATUS_VARIANTS[connector.status]} dot={connector.status === "connected"}>
                  {connector.status.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-sm font-semibold text-ink">{connector.name}</p>
              <p className="mt-0.5 text-xs capitalize text-ink-muted">{connector.type} connector</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge variant="warning">{connector.mode.toUpperCase()} MODE</Badge>
                {connector.read_only && (
                  <Badge variant="success">
                    <LockIcon className="h-3 w-3" /> Read-only
                  </Badge>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-5">
        <form onSubmit={handleAdd}>
          <p className="mb-1 text-sm font-semibold text-ink">Add a connector</p>
          <p className="mb-4 text-xs text-ink-muted">
            Phase 1–8 demo supports mock connectors only. No credentials are collected or stored.
            Live read-only connectors plug into the same interface later.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-ink-muted">Type</label>
              <select
                value={type}
                onChange={(event) => setType(event.target.value as ConnectorType)}
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="aws">AWS</option>
                <option value="azure">Azure</option>
                <option value="gcp">GCP</option>
                <option value="kubernetes">Kubernetes</option>
                <option value="monitoring">Monitoring</option>
              </select>
            </div>
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs text-ink-muted">Name</label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Staging AWS account"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>
            <PrimaryButton type="submit" disabled={submitting || !name.trim()}>
              Add connector
            </PrimaryButton>
          </div>
        </form>
      </Card>
    </div>
  );
}
