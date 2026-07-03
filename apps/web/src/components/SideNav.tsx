"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ActivityIcon,
  BoxIcon,
  ClipboardIcon,
  CloudIcon,
  FileCodeIcon,
  GaugeIcon,
  GitBranchIcon,
  HammerIcon,
  RocketIcon,
  SearchIcon,
  ShieldIcon,
} from "@/components/icons";

type Tone = "blue" | "violet" | "amber" | "cyan" | "green";

const TONE_ACTIVE: Record<Tone, string> = {
  blue: "bg-blue-soft text-blue",
  violet: "bg-violet-soft text-violet",
  amber: "bg-amber-soft text-amber",
  cyan: "bg-cyan-soft text-cyan",
  green: "bg-green-soft text-green",
};

const TONE_TAB: Record<Tone, string> = {
  blue: "bg-blue",
  violet: "bg-violet",
  amber: "bg-amber",
  cyan: "bg-cyan",
  green: "bg-green",
};

const NAV_SECTIONS: {
  label: string;
  tone: Tone;
  items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: "Overview",
    tone: "blue",
    items: [{ href: "/dashboard", label: "Lifecycle Dashboard", icon: GaugeIcon }],
  },
  {
    label: "Build & Deploy",
    tone: "violet",
    items: [
      { href: "/", label: "Build Infrastructure", icon: HammerIcon },
      { href: "/deploy", label: "Deploy Application", icon: RocketIcon },
    ],
  },
  {
    label: "Operate",
    tone: "amber",
    items: [
      { href: "/investigations", label: "Monitor & Troubleshoot", icon: SearchIcon },
      { href: "/deployments", label: "Deployment Risk", icon: GitBranchIcon },
      { href: "/remediation", label: "Remediation Plans", icon: ShieldIcon },
    ],
  },
  {
    label: "Infrastructure",
    tone: "cyan",
    items: [
      { href: "/cloud-providers", label: "Cloud Providers", icon: CloudIcon },
      { href: "/kubernetes", label: "Kubernetes", icon: BoxIcon },
      { href: "/terraform", label: "Terraform", icon: FileCodeIcon },
    ],
  },
  {
    label: "Govern",
    tone: "green",
    items: [{ href: "/audit-logs", label: "Audit Log", icon: ClipboardIcon }],
  },
];

export function SideNav() {
  const pathname = usePathname();

  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-line bg-surface-warm">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-6">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-sm border border-ink bg-ink text-canvas">
          <ActivityIcon className="h-4 w-4" />
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-surface-warm bg-blue" aria-hidden />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight text-ink">CloudOps AI</p>
          <p className="font-case text-[10px] font-medium uppercase tracking-widest text-ink-muted">
            Build · Deploy · Monitor · Fix · Audit
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="font-case mb-1.5 flex items-center gap-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
              <span className={`h-1.5 w-1.5 rounded-full ${TONE_TAB[section.tone]}`} aria-hidden />
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group relative flex items-center gap-2.5 rounded-r-md py-2 pl-3.5 pr-3 text-sm font-medium transition-colors ${
                      active ? TONE_ACTIVE[section.tone] : "text-ink-muted hover:bg-surface hover:text-ink"
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full transition-colors ${
                        active ? TONE_TAB[section.tone] : "bg-transparent group-hover:bg-line"
                      }`}
                      aria-hidden
                    />
                    <Icon className={`h-4 w-4 ${active ? "" : "text-ink-muted"}`} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-4">
        <div className="rounded-md border border-line bg-surface px-3 py-2.5 text-[11px] leading-normal text-ink-muted">
          <p className="font-case mb-1 flex items-center gap-1.5 font-semibold uppercase tracking-wide text-green">
            <ShieldIcon className="h-3.5 w-3.5" /> Safety guarantees
          </p>
          Read-only investigations · human approval required · execution simulated · full audit
          trail. No real infrastructure is ever created.
        </div>
      </div>
    </aside>
  );
}
