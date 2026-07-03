import { Card, ExhibitTag, PanelHeader } from "@/components/ui";
import { ActivityIcon, CloudIcon, LayersIcon, ServerIcon } from "@/components/icons";

const SOURCE_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  aws: { label: "AWS", icon: CloudIcon, color: "text-amber" },
  kubernetes: { label: "Kubernetes", icon: LayersIcon, color: "text-blue" },
  monitoring: { label: "Monitoring", icon: ActivityIcon, color: "text-green" },
  azure: { label: "Azure", icon: CloudIcon, color: "text-cyan" },
  gcp: { label: "GCP", icon: CloudIcon, color: "text-red" },
};

interface ParsedResource {
  raw: string;
  source: string;
  resourceType: string;
  resourceId: string;
}

function parse(system: string): ParsedResource {
  const [source, resourceType, ...rest] = system.split(":");
  return { raw: system, source, resourceType: resourceType ?? "resource", resourceId: rest.join(":") || system };
}

export function AffectedResources({ systems }: { systems: string[] }) {
  if (systems.length === 0) return null;
  const resources = systems.map(parse);

  return (
    <Card className="overflow-hidden">
      <PanelHeader title={`Affected resources · ${resources.length}`} />
      <ul className="divide-y divide-line">
        {resources.map((resource) => {
          const meta = SOURCE_META[resource.source] ?? { label: resource.source, icon: ServerIcon, color: "text-ink-muted" };
          const Icon = meta.icon;
          return (
            <li key={resource.raw} className="flex items-center gap-3 px-4 py-2.5">
              <Icon className={`h-4 w-4 shrink-0 ${meta.color}`} />
              <div className="min-w-0 flex-1">
                <p className="font-case text-[10px] uppercase tracking-widest text-ink-muted">
                  {meta.label} · {resource.resourceType.replace(/_/g, " ")}
                </p>
                <ExhibitTag className="mt-1 max-w-full truncate">{resource.resourceId}</ExhibitTag>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
