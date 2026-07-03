"use client";

import { useEffect, useState } from "react";
import { Badge, Stamp } from "@/components/ui";
import { EyeIcon } from "@/components/icons";

interface Health {
  status: string;
  read_only_mode: boolean;
  ai_provider: string;
  environment?: string;
  connector_modes?: Record<string, string>;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

export function TopHeader() {
  const [health, setHealth] = useState<Health | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setOffline(true));
  }, []);

  const allMock =
    !health?.connector_modes || Object.values(health.connector_modes).every((m) => m === "mock");

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="flex h-12 items-center justify-between gap-4 px-6">
        <div className="font-case flex items-center gap-2 text-[11px] font-medium uppercase tracking-widest text-ink-muted">
          <span className="hidden sm:inline">Case log · local node</span>
        </div>
        <div className="flex items-center gap-2.5">
          {offline && (
            <Badge variant="danger" dot>
              API offline
            </Badge>
          )}
          {health && (
            <>
              <Badge variant="neutral" icon={false}>
                ENV: {(health.environment ?? "local").toUpperCase()}
              </Badge>
              {allMock && <Stamp tone="amber">Mock mode</Stamp>}
              {health.read_only_mode && (
                <Stamp tone="green" className="hidden md:inline-flex">
                  Read-only safe
                </Stamp>
              )}
            </>
          )}
          <div className="ml-1.5 flex items-center gap-2 rounded-md border border-line bg-surface-warm py-1 pl-1 pr-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-blue-soft text-xs font-bold text-blue">
              LE
            </span>
            <div className="leading-tight">
              <p className="text-xs font-medium text-ink-muted">Local Engineer</p>
              <p className="font-case flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink-muted">
                <EyeIcon className="h-2.5 w-2.5" /> engineer role
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
