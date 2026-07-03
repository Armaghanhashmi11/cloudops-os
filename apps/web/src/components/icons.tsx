"use client";

// Single consistent icon library (lucide-react) wrapped so every icon in the
// app shares the same stroke width and default size. Existing call sites
// import these names (e.g. <ShieldIcon className="h-4 w-4" />) — the
// underlying vector set changed, the API didn't.

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Box,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Clock,
  Cloud,
  Copy,
  Eye,
  FileCode2,
  Gauge,
  GitBranch,
  Hammer,
  Layers,
  Loader2,
  Lock,
  Network,
  Plus,
  Rocket,
  Search,
  Server,
  Shield,
  Terminal,
  TrendingUp,
  Users,
  XCircle,
  Zap,
  type LucideProps,
} from "lucide-react";

const STROKE_WIDTH = 1.75;

function withDefaults(Icon: React.ComponentType<LucideProps>) {
  return function IconWrapper({ className = "h-4 w-4" }: { className?: string }) {
    return <Icon className={className} strokeWidth={STROKE_WIDTH} aria-hidden />;
  };
}

export const SearchIcon = withDefaults(Search);
export const ActivityIcon = withDefaults(Activity);
export const ShieldIcon = withDefaults(Shield);
export const ZapIcon = withDefaults(Zap);
export const TerminalIcon = withDefaults(Terminal);
export const GitBranchIcon = withDefaults(GitBranch);
export const ClipboardIcon = withDefaults(Clipboard);
export const AlertIcon = withDefaults(AlertTriangle);
export const CheckCircleIcon = withDefaults(CheckCircle2);
export const XCircleIcon = withDefaults(XCircle);
export const ClockIcon = withDefaults(Clock);
export const ArrowRightIcon = withDefaults(ArrowRight);
export const ServerIcon = withDefaults(Server);
export const CloudIcon = withDefaults(Cloud);
export const LockIcon = withDefaults(Lock);
export const FileCodeIcon = withDefaults(FileCode2);
export const UsersIcon = withDefaults(Users);
export const EyeIcon = withDefaults(Eye);
export const LayersIcon = withDefaults(Layers);
export const CopyIcon = withDefaults(Copy);
export const ChevronRightIcon = withDefaults(ChevronRight);
export const GaugeIcon = withDefaults(Gauge);
export const PlusIcon = withDefaults(Plus);
export const TrendingUpIcon = withDefaults(TrendingUp);
export const NetworkIcon = withDefaults(Network);
export const BoxIcon = withDefaults(Box);
export const BoxesIcon = withDefaults(Boxes);
export const HammerIcon = withDefaults(Hammer);
export const RocketIcon = withDefaults(Rocket);

export function SpinnerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} strokeWidth={STROKE_WIDTH} aria-hidden />;
}
