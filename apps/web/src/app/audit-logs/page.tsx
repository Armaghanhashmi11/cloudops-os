"use client";

import { useEffect, useState } from "react";
import { listAuditLogs } from "@/lib/api";
import type { AuditLogEntry } from "@/types";
import { AuditLogTable } from "@/components/AuditLogTable";
import { ErrorState, Loading, PageHeader } from "@/components/ui";

export default function AuditLogsPage() {
  const [entries, setEntries] = useState<AuditLogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listAuditLogs()
      .then(setEntries)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load audit log."));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="Every lifecycle step — infrastructure plans, app deployment plans, investigations, evidence, correlations, remediation approvals, simulated executions, and Terraform decisions — is recorded here for explainability and traceability."
      />
      {error && <ErrorState message={error} />}
      {!entries && !error && <Loading label="Loading audit trail…" />}
      {entries && <AuditLogTable entries={entries} />}
    </div>
  );
}
