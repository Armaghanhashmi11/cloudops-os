"use client";

import { useEffect, useState } from "react";
import { listConnectors } from "@/lib/api";
import type { CloudConnector } from "@/types";
import { ConnectorSettings } from "@/components/ConnectorSettings";
import { ErrorState, Loading, PageHeader } from "@/components/ui";

export default function CloudProvidersPage() {
  const [connectors, setConnectors] = useState<CloudConnector[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listConnectors()
      .then(setConnectors)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load cloud providers."));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Infrastructure"
        title="Cloud Providers"
        description="The demo ships with read-only mock AWS, Azure, GCP, Kubernetes, and monitoring connectors so the platform works without any cloud credentials. These are the same providers available in Build Infrastructure's provider selector. Live connectors are added in later phases behind explicit configuration flags."
      />
      {error && <ErrorState message={error} />}
      {!connectors && !error && <Loading label="Loading cloud providers…" />}
      {connectors && <ConnectorSettings initialConnectors={connectors} />}
    </div>
  );
}
