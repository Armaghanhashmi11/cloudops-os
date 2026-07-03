"use client";

import type { CloudProviderId } from "@/types";
import { BoxIcon, CloudIcon, LayersIcon } from "@/components/icons";

type Tone = "amber" | "blue" | "red" | "violet" | "cyan";

const TONE_ACTIVE: Record<Tone, string> = {
  amber: "border-amber bg-amber-soft text-amber",
  blue: "border-blue bg-blue-soft text-blue",
  red: "border-red bg-red-soft text-red",
  violet: "border-violet bg-violet-soft text-violet",
  cyan: "border-cyan bg-cyan-soft text-cyan",
};

const PROVIDERS: {
  id: CloudProviderId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: Tone;
}[] = [
  { id: "aws", label: "AWS", description: "Amazon Web Services", icon: CloudIcon, tone: "amber" },
  { id: "azure", label: "Azure", description: "Microsoft Azure", icon: CloudIcon, tone: "blue" },
  { id: "gcp", label: "GCP", description: "Google Cloud", icon: CloudIcon, tone: "red" },
  { id: "kubernetes", label: "Kubernetes", description: "Managed cluster (EKS/AKS/GKE)", icon: LayersIcon, tone: "violet" },
  { id: "local_kubernetes", label: "Local Kubernetes", description: "kind / minikube / Docker Desktop", icon: BoxIcon, tone: "cyan" },
];

export function ProviderSelector({
  value,
  onChange,
}: {
  value: CloudProviderId;
  onChange: (provider: CloudProviderId) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {PROVIDERS.map((provider) => {
        const active = value === provider.id;
        const Icon = provider.icon;
        return (
          <button
            key={provider.id}
            type="button"
            onClick={() => onChange(provider.id)}
            aria-pressed={active}
            className={`flex flex-col items-center gap-1.5 rounded-md border p-3.5 text-center transition ${
              active ? TONE_ACTIVE[provider.tone] : "border-line bg-surface text-ink-muted hover:border-ink-muted"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="text-xs font-semibold">{provider.label}</span>
            <span className="font-case text-[10px] leading-tight opacity-80">{provider.description}</span>
          </button>
        );
      })}
    </div>
  );
}
