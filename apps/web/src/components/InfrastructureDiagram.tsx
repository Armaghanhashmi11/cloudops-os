import type { InfrastructureDiagram as DiagramData } from "@/types";
import {
  ActivityIcon,
  BoxIcon,
  CloudIcon,
  GitBranchIcon,
  NetworkIcon,
  ServerIcon,
  ShieldIcon,
} from "@/components/icons";
import { ChevronRightIcon } from "@/components/icons";

const NODE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  Internet: CloudIcon,
  "Load Balancer": NetworkIcon,
  "Public Subnet": ShieldIcon,
  "Private Subnet": ShieldIcon,
  "EC2 / App": ServerIcon,
  Database: ServerIcon,
  Cluster: BoxIcon,
  Nodes: ServerIcon,
  Pods: BoxIcon,
  Service: NetworkIcon,
  Ingress: GitBranchIcon,
};

function Chain({ nodes, tone }: { nodes: string[]; tone: "blue" | "violet" }) {
  const chip = tone === "blue" ? "border-blue/30 bg-blue-soft text-blue" : "border-violet/30 bg-violet-soft text-violet";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {nodes.map((node, index) => {
        const Icon = NODE_ICON[node] ?? ActivityIcon;
        return (
          <div key={`${node}-${index}`} className="flex items-center gap-1.5">
            <span className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${chip}`}>
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {node}
            </span>
            {index < nodes.length - 1 && <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />}
          </div>
        );
      })}
    </div>
  );
}

export function InfrastructureDiagram({ diagram }: { diagram: DiagramData }) {
  return (
    <div className="space-y-3">
      <Chain nodes={diagram.network_chain} tone="blue" />
      {diagram.kubernetes_chain && diagram.kubernetes_chain.length > 0 && (
        <>
          <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">+ Kubernetes</p>
          <Chain nodes={diagram.kubernetes_chain} tone="violet" />
        </>
      )}
    </div>
  );
}
