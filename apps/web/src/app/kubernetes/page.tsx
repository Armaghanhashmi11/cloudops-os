"use client";

import { Badge, Card, ExhibitTag, PageHeader, PanelHeader } from "@/components/ui";
import { BoxIcon, LayersIcon, ServerIcon } from "@/components/icons";

interface MockPod {
  name: string;
  namespace: string;
  status: "Running" | "Pending" | "CrashLoopBackOff";
  restarts: number;
}

interface MockNode {
  name: string;
  status: "Ready" | "NotReady";
  cpu: string;
  memory: string;
}

interface MockCluster {
  name: string;
  provider: string;
  region: string;
  version: string;
  nodes: MockNode[];
  pods: MockPod[];
}

const MOCK_CLUSTERS: MockCluster[] = [
  {
    name: "prod-eks-cluster",
    provider: "AWS (EKS)",
    region: "eu-central-1",
    version: "1.29",
    nodes: [
      { name: "ip-10-0-1-11.eks", status: "Ready", cpu: "34%", memory: "58%" },
      { name: "ip-10-0-1-12.eks", status: "Ready", cpu: "41%", memory: "62%" },
      { name: "ip-10-0-1-13.eks", status: "Ready", cpu: "29%", memory: "51%" },
    ],
    pods: [
      { name: "api-7d9f9c6b7-x2kq1", namespace: "production", status: "CrashLoopBackOff", restarts: 6 },
      { name: "api-7d9f9c6b7-m91pl", namespace: "production", status: "Running", restarts: 0 },
      { name: "worker-6c8d7f5-abc12", namespace: "production", status: "Running", restarts: 0 },
      { name: "ingress-nginx-controller-9f8b6", namespace: "ingress-nginx", status: "Running", restarts: 0 },
    ],
  },
  {
    name: "staging-aks-cluster",
    provider: "Azure (AKS)",
    region: "westeurope",
    version: "1.28",
    nodes: [
      { name: "aks-nodepool1-11223344", status: "Ready", cpu: "18%", memory: "37%" },
      { name: "aks-nodepool1-11223345", status: "Ready", cpu: "22%", memory: "40%" },
    ],
    pods: [
      { name: "checkout-5f6d8c9-p1a2b", namespace: "staging", status: "Running", restarts: 0 },
      { name: "checkout-5f6d8c9-q3c4d", namespace: "staging", status: "Pending", restarts: 0 },
    ],
  },
];

const POD_STATUS_VARIANT = {
  Running: "success",
  Pending: "warning",
  CrashLoopBackOff: "danger",
} as const;

const NODE_STATUS_VARIANT = {
  Ready: "success",
  NotReady: "danger",
} as const;

export default function KubernetesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Infrastructure"
        title="Kubernetes"
        description="Cluster-level mock inventory — nodes and pods across the clusters built through Build Infrastructure. Read-only; no kubectl commands are ever executed against a real cluster from this view."
      />

      <div className="space-y-5">
        {MOCK_CLUSTERS.map((cluster) => (
          <Card key={cluster.name} className="overflow-hidden">
            <PanelHeader
              title={cluster.name}
              action={
                <div className="flex items-center gap-2">
                  <ExhibitTag>{cluster.provider}</ExhibitTag>
                  <ExhibitTag>{cluster.region}</ExhibitTag>
                  <ExhibitTag>k8s {cluster.version}</ExhibitTag>
                </div>
              }
            />
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <div>
                <p className="font-case mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  <ServerIcon className="h-3.5 w-3.5" /> Nodes · {cluster.nodes.length}
                </p>
                <div className="overflow-hidden rounded-md border border-line">
                  <table className="min-w-full divide-y divide-line text-sm">
                    <thead className="bg-surface-warm text-left text-[10px] uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Node</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">CPU</th>
                        <th className="px-3 py-2 font-semibold">Memory</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-surface">
                      {cluster.nodes.map((node) => (
                        <tr key={node.name}>
                          <td className="px-3 py-2 font-mono text-xs text-ink-secondary">{node.name}</td>
                          <td className="px-3 py-2">
                            <Badge variant={NODE_STATUS_VARIANT[node.status]}>{node.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-xs text-ink-muted">{node.cpu}</td>
                          <td className="px-3 py-2 text-xs text-ink-muted">{node.memory}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <p className="font-case mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  <BoxIcon className="h-3.5 w-3.5" /> Pods · {cluster.pods.length}
                </p>
                <div className="overflow-hidden rounded-md border border-line">
                  <table className="min-w-full divide-y divide-line text-sm">
                    <thead className="bg-surface-warm text-left text-[10px] uppercase tracking-wider text-ink-muted">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Pod</th>
                        <th className="px-3 py-2 font-semibold">Namespace</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Restarts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-surface">
                      {cluster.pods.map((pod) => (
                        <tr key={pod.name}>
                          <td className="px-3 py-2 font-mono text-xs text-ink-secondary">{pod.name}</td>
                          <td className="px-3 py-2 text-xs text-ink-muted">{pod.namespace}</td>
                          <td className="px-3 py-2">
                            <Badge variant={POD_STATUS_VARIANT[pod.status]}>{pod.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-xs text-ink-muted">{pod.restarts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="flex items-start gap-3 p-4">
        <LayersIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
        <p className="text-xs leading-normal text-ink-muted">
          This is a static mock inventory for demonstration. Cluster/node/pod state is not yet wired to a real
          Kubernetes API — when it is, this page reads live (read-only) state the same way Monitor &amp;
          Troubleshoot reads mock evidence today.
        </p>
      </Card>
    </div>
  );
}
