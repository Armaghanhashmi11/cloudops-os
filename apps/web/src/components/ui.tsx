"use client";

// The Signal Ledger — design-system primitives for an incident case-file
// interface. Three structural vocabularies, used deliberately and not
// interchangeably:
//   Tag     — routine, machine-reported status (connected, awaiting review)
//   Stamp   — human authority / certification (MOCK MODE, APPROVED)
//   Trace   — the signal itself: a drawn line connecting evidence to cause

import { useId, useState } from "react";
import {
  AlertIcon,
  CheckCircleIcon,
  ClipboardIcon,
  ClockIcon,
  CopyIcon,
  EyeIcon,
  LockIcon,
  ShieldIcon,
  SpinnerIcon,
  TerminalIcon,
  XCircleIcon,
} from "@/components/icons";

// ---------------------------------------------------------------------------
// Tag — quiet monospace status marker with a colored edge tick. Never a pill.

export type BadgeVariant =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "purple"
  | "teal"
  | "outline";

const TAG_STYLES: Record<BadgeVariant, string> = {
  neutral: "border-l-ink-muted bg-surface-warm text-ink-muted",
  info: "border-l-blue bg-blue-soft text-blue",
  success: "border-l-green bg-green-soft text-green",
  warning: "border-l-amber bg-amber-soft text-amber",
  danger: "border-l-red bg-red-soft text-red",
  purple: "border-l-violet bg-violet-soft text-violet",
  teal: "border-l-cyan bg-cyan-soft text-cyan",
  outline: "border-l-line bg-transparent text-ink-muted",
};

const DEFAULT_BADGE_ICON: Partial<Record<BadgeVariant, React.ComponentType<{ className?: string }>>> = {
  success: CheckCircleIcon,
  warning: AlertIcon,
  danger: XCircleIcon,
  info: ClockIcon,
  purple: TerminalIcon,
  teal: ShieldIcon,
};

export function Badge({
  variant = "neutral",
  children,
  dot = false,
  icon,
  className = "",
}: {
  variant?: BadgeVariant;
  children: React.ReactNode;
  dot?: boolean;
  /** Pass a node to override, or `false` to suppress the default status icon. */
  icon?: React.ReactNode | false;
  className?: string;
}) {
  const AutoIcon = icon === undefined && !dot ? DEFAULT_BADGE_ICON[variant] : undefined;
  return (
    <span
      className={`font-case inline-flex items-center gap-1.5 rounded-sm border-l-2 px-2 py-0.5 text-[11px] font-medium uppercase leading-normal tracking-wide ${TAG_STYLES[variant]} ${className}`}
    >
      {dot && <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-current" aria-hidden />}
      {icon !== false && icon}
      {AutoIcon && <AutoIcon className="h-3 w-3 shrink-0" />}
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Stamp — reserved for things with real authority: mode, safety, decisions.

const STAMP_STYLES: Record<"amber" | "green" | "red" | "ink", string> = {
  amber: "border-amber text-amber",
  green: "border-green text-green",
  red: "border-red text-red",
  ink: "border-ink text-ink",
};

export function Stamp({
  children,
  tone = "ink",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "amber" | "green" | "red" | "ink";
  className?: string;
}) {
  return (
    <span
      className={`font-case inline-flex -rotate-2 items-center gap-1.5 rounded-sm border-[1.5px] px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest shadow-stamp ${STAMP_STYLES[tone]} ${className}`}
      style={{ boxShadow: "inset 0 0 0 1px currentColor" }}
    >
      <span className="opacity-70">‡</span>
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Exhibit tag — the evidence-ID sticker (EV-01). A notched corner marks it
// as a physical exhibit label, not a UI chip.

const EXHIBIT_TONE: Record<"muted" | "blue" | "cyan" | "green" | "amber" | "red" | "violet", string> = {
  muted: "text-ink-muted",
  blue: "text-blue",
  cyan: "text-cyan",
  green: "text-green",
  amber: "text-amber",
  red: "text-red",
  violet: "text-violet",
};

export function ExhibitTag({
  children,
  tone = "muted",
  className = "",
  title,
}: {
  children: React.ReactNode;
  tone?: keyof typeof EXHIBIT_TONE;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`font-case relative inline-flex items-center rounded-sm border border-line bg-surface-warm px-1.5 py-0.5 text-[10px] font-semibold ${EXHIBIT_TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Signal trace — an SVG sparkline. Values are real (risk scores, confidence
// percentages already fetched from the API) — this is a reading, not a
// decoration invented to look busy.

export function SignalTrace({
  values,
  width = 240,
  height = 48,
  color = "blue",
  animate = true,
  className = "",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: "blue" | "cyan" | "green" | "amber" | "red" | "violet";
  animate?: boolean;
  className?: string;
}) {
  const gradientId = useId();
  if (values.length < 2) {
    return <div style={{ width, height }} className={className} aria-hidden />;
  }
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);
  const points = values.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * (height - 6) - 3;
    return [x, y] as const;
  });
  const path = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaPath = `${path} L${width},${height} L0,${height} Z`;
  const colorVar = `rgb(var(--color-${color}))`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      role="img"
      aria-label={`Signal trace, ${values.length} readings, latest value ${values[values.length - 1]}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorVar} stopOpacity="0.16" />
          <stop offset="100%" stopColor={colorVar} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
      <path
        d={path}
        fill="none"
        stroke={colorVar}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={animate ? 600 : undefined}
        strokeDashoffset={animate ? 600 : undefined}
        className={animate ? "animate-trace-draw" : undefined}
      />
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === points.length - 1 ? 2.5 : 0} fill={colorVar} />
      ))}
    </svg>
  );
}

/** A horizontal rule with a small trace kink in the middle — a section
 * divider that reads as "signal continues" rather than a plain hairline. */
export function TraceDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden>
      <span className="h-px flex-1 bg-line" />
      <svg width="28" height="10" viewBox="0 0 28 10" className="shrink-0 text-graphline">
        <path
          d="M0 5 H8 L11 1 L14 9 L17 5 H28"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cards — index-card geometry: restrained radius, paper border, quiet shadow.

export function Card({
  children,
  className = "",
  accent = false,
}: {
  children: React.ReactNode;
  className?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-md border bg-surface shadow-card ${accent ? "border-blue/40" : "border-line"} ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2 className={`font-case text-[11px] font-semibold uppercase tracking-widest text-ink-muted ${className}`}>
      {children}
    </h2>
  );
}

export function PanelHeader({
  title,
  action,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 ${className}`}>
      <h3 className="font-case text-[11px] font-semibold uppercase tracking-widest text-ink-muted">{title}</h3>
      {action}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page header — a case-file letterhead, not a marketing hero.

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="font-case mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-blue">{eyebrow}</p>
        )}
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1.5 text-sm leading-normal text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stat / ledger tile — used for KPI rows across the app.

type StatTone = "neutral" | "success" | "warning" | "danger" | "info" | "purple" | "teal";

const STAT_TONE_STYLES: Record<StatTone, { icon: string; chip: string }> = {
  neutral: { icon: "text-ink-muted", chip: "bg-surface-warm" },
  success: { icon: "text-green", chip: "bg-green-soft" },
  warning: { icon: "text-amber", chip: "bg-amber-soft" },
  danger: { icon: "text-red", chip: "bg-red-soft" },
  info: { icon: "text-blue", chip: "bg-blue-soft" },
  purple: { icon: "text-violet", chip: "bg-violet-soft" },
  teal: { icon: "text-cyan", chip: "bg-cyan-soft" },
};

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  tone?: StatTone;
}) {
  const toneStyle = STAT_TONE_STYLES[tone];
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="font-case text-[10px] font-semibold uppercase tracking-widest text-ink-muted">{label}</p>
        {icon && (
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-sm ${toneStyle.chip} ${toneStyle.icon}`}>
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {sub && <p className="font-case mt-1 text-[11px] text-ink-muted">{sub}</p>}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Meters

const LEVEL_PCT: Record<string, number> = {
  low: 35,
  medium: 60,
  "medium-high": 80,
  high: 95,
};

export function ConfidenceMeter({ level }: { level: string }) {
  const pct = LEVEL_PCT[level] ?? 50;
  return (
    <div className="flex items-center gap-3">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-warm">
        <div className="h-full rounded-full bg-blue transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-case text-[11px] font-medium text-ink-muted">
        {level} · {pct}%
      </span>
    </div>
  );
}

export function RiskMeter({ score }: { score: number }) {
  const color = score >= 60 ? "bg-red" : score >= 30 ? "bg-amber" : "bg-green";
  const text = score >= 60 ? "text-red" : score >= 30 ? "text-amber" : "text-green";
  return (
    <div className="flex w-36 items-center gap-2">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-warm">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`font-case text-[11px] font-semibold tabular-nums ${text}`}>{score}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Safety banner — cautionary notes surfaced from an incident report.

export function SafetyBanner({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-3 rounded-md border-l-[3px] border-amber bg-amber-soft px-4 py-3 ${className}`}>
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
      <div className="text-sm leading-normal text-ink">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Safety guarantees checklist
//
// The single source of truth for the five safety statements every
// execution-adjacent page (remediation, Terraform, investigation reports)
// must show verbatim: MOCK MODE, no real infrastructure touched, no
// destructive actions, human approval required, audit log enabled.

const SAFETY_GUARANTEES = [
  { icon: TerminalIcon, label: "MOCK MODE — execution is simulated", tone: "warning" as StatTone },
  { icon: ShieldIcon, label: "No real infrastructure is touched", tone: "teal" as StatTone },
  { icon: LockIcon, label: "No destructive actions exist in this build", tone: "success" as StatTone },
  { icon: EyeIcon, label: "Human approval required for every action", tone: "info" as StatTone },
  { icon: ClipboardIcon, label: "Full audit log enabled", tone: "neutral" as StatTone },
] as const;

export function SafetyGuarantees({
  className = "",
  layout = "grid",
}: {
  className?: string;
  layout?: "grid" | "list";
}) {
  return (
    <div
      className={`grid gap-3 rounded-md border border-line bg-surface p-4 ${
        layout === "grid" ? "sm:grid-cols-2 lg:grid-cols-5" : "grid-cols-1"
      } ${className}`}
    >
      {SAFETY_GUARANTEES.map(({ icon: Icon, label, tone }) => {
        const toneStyle = STAT_TONE_STYLES[tone];
        return (
          <div key={label} className="flex items-center gap-2 text-xs text-ink-muted">
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-sm ${toneStyle.chip} ${toneStyle.icon}`}>
              <Icon className="h-3 w-3" />
            </span>
            {label}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading / empty / error states

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-ink-muted">
      <SpinnerIcon className="h-4 w-4 text-blue" />
      {label}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border-l-[3px] border-red bg-red-soft px-4 py-3">
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red" />
      <div className="text-sm text-ink">
        <p className="font-medium">Something went wrong</p>
        <p className="font-case mt-0.5 break-all text-xs text-red">{message}</p>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-line bg-surface-warm text-ink-muted">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Code block with copy — the one surface that stays dark, by design, so
// commands/logs/Terraform plans read like a real terminal transcript.

export function CodeBlock({
  code,
  tone = "emerald",
  className = "",
}: {
  code: string;
  tone?: "emerald" | "slate" | "purple";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const toneClass = tone === "emerald" ? "text-green" : tone === "purple" ? "text-violet" : "text-command-text";

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  return (
    <div className={`group relative rounded-md border border-ink/40 bg-command-bg ${className}`}>
      <button
        type="button"
        onClick={copy}
        className="absolute right-2 top-2 flex items-center gap-1 rounded-sm border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-command-text/70 opacity-0 transition-opacity hover:text-command-text group-hover:opacity-100"
      >
        <CopyIcon className="h-3 w-3" />
        {copied ? "Copied" : "Copy"}
      </button>
      <pre className={`overflow-x-auto whitespace-pre-wrap px-4 py-3 font-mono text-xs leading-normal ${toneClass}`}>
        {code}
      </pre>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Buttons — every state (hover, focus, active, disabled) is explicit.
// Modest radius throughout: this is a document system, not a bubble-app one.

const BUTTON_BASE =
  "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${BUTTON_BASE} border border-blue bg-blue text-white shadow-xs hover:border-blue/85 hover:bg-blue/85 disabled:hover:bg-blue ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${BUTTON_BASE} border border-line bg-surface text-ink shadow-xs hover:border-ink-muted hover:bg-surface-warm disabled:hover:bg-surface ${className}`}
    >
      {children}
    </button>
  );
}

export function WarningButton({
  children,
  onClick,
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${BUTTON_BASE} border border-transparent bg-amber-soft text-amber hover:bg-amber/20 disabled:hover:bg-amber-soft ${className}`}
    >
      {children}
    </button>
  );
}

export function DangerButton({
  children,
  onClick,
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${BUTTON_BASE} border border-transparent bg-red-soft text-red hover:bg-red/20 disabled:hover:bg-red-soft ${className}`}
    >
      {children}
    </button>
  );
}
