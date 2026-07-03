"use client";

import { useEffect, useState } from "react";
import { InvestigationForm } from "@/components/InvestigationForm";
import { InvestigationList } from "@/components/InvestigationList";
import { listInvestigations } from "@/lib/api";
import type { Investigation } from "@/types";
import { Card, ErrorState, Loading, PageHeader, SectionTitle } from "@/components/ui";

export default function InvestigationsPage() {
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listInvestigations()
      .then(setInvestigations)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load investigations."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Incident Investigation"
        title="Ask about production"
        description="The platform collects read-only evidence from AWS, Kubernetes, and monitoring connectors, correlates it, and returns an explainable incident report."
      />

      <Card className="p-6">
        <InvestigationForm />
      </Card>

      <div>
        <SectionTitle className="mb-3">Recent investigations</SectionTitle>
        {loading && <Loading label="Loading investigations…" />}
        {error && <ErrorState message={error} />}
        {!loading && !error && <InvestigationList investigations={investigations} />}
      </div>
    </div>
  );
}
