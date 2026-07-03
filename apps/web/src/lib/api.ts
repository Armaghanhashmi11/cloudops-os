import type {
  AppDeploymentPlan,
  AuditLogEntry,
  CloudConnector,
  CloudProviderId,
  ConnectorType,
  DeploymentEvent,
  Execution,
  IncidentReport,
  InfrastructurePlan,
  Investigation,
  InvestigationDetail,
  KubernetesHealth,
  KubernetesInventory,
  KubernetesPodLogs,
  KubernetesStatus,
  PlatformUser,
  RemediationPlan,
  RemediationPlanDetail,
  TerraformPlan,
} from "@/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`API request failed (${response.status}): ${body}`);
  }

  return response.json() as Promise<T>;
}

export function createInvestigation(question: string): Promise<Investigation> {
  return request<Investigation>("/investigations", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}

export function runInvestigation(investigationId: number): Promise<IncidentReport> {
  return request<IncidentReport>(`/investigations/${investigationId}/run`, {
    method: "POST",
  });
}

export function listInvestigations(): Promise<Investigation[]> {
  return request<Investigation[]>("/investigations");
}

export function getInvestigation(investigationId: number): Promise<InvestigationDetail> {
  return request<InvestigationDetail>(`/investigations/${investigationId}`);
}

export function listConnectors(): Promise<CloudConnector[]> {
  return request<CloudConnector[]>("/connectors");
}

export function createConnector(payload: { type: ConnectorType; name: string }): Promise<CloudConnector> {
  return request<CloudConnector>("/connectors", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listAuditLogs(): Promise<AuditLogEntry[]> {
  return request<AuditLogEntry[]>("/audit-logs");
}

// --- Phase 3/4: remediation --------------------------------------------------

export function listRemediationPlans(): Promise<RemediationPlan[]> {
  return request<RemediationPlan[]>("/remediation-plans");
}

export function createRemediationPlan(investigationId: number): Promise<RemediationPlan> {
  return request<RemediationPlan>(`/remediation-plans/from-investigation/${investigationId}`, {
    method: "POST",
  });
}

export function getRemediationPlan(planId: number): Promise<RemediationPlanDetail> {
  return request<RemediationPlanDetail>(`/remediation-plans/${planId}`);
}

export function decideRemediationPlan(
  planId: number,
  payload: { decided_by: string; decision: "approved" | "rejected"; comment?: string }
): Promise<RemediationPlanDetail> {
  return request<RemediationPlanDetail>(`/remediation-plans/${planId}/approvals`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function executeRemediationAction(
  planId: number,
  payload: { action_id: number; executed_by: string }
): Promise<Execution> {
  return request<Execution>(`/remediation-plans/${planId}/execute`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Phase 5: deployments -------------------------------------------------------

export function listDeployments(): Promise<DeploymentEvent[]> {
  return request<DeploymentEvent[]>("/deployments");
}

// --- Phase 6: terraform ------------------------------------------------------------

export function listTerraformPlans(): Promise<TerraformPlan[]> {
  return request<TerraformPlan[]>("/terraform-plans");
}

export function generateTerraformPlan(prompt: string): Promise<TerraformPlan> {
  return request<TerraformPlan>("/terraform-plans", {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
}

export function decideTerraformPlan(
  planId: number,
  payload: { decided_by: string; approve: boolean }
): Promise<TerraformPlan> {
  return request<TerraformPlan>(`/terraform-plans/${planId}/decision`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Phase 8: users -------------------------------------------------------------------

export function listUsers(): Promise<PlatformUser[]> {
  return request<PlatformUser[]>("/users");
}

// --- Build Infrastructure ----------------------------------------------------------

export function listInfrastructurePlans(): Promise<InfrastructurePlan[]> {
  return request<InfrastructurePlan[]>("/infrastructure-plans");
}

export function generateInfrastructurePlan(payload: {
  prompt: string;
  provider: CloudProviderId;
  region: string;
  created_by?: string;
}): Promise<InfrastructurePlan> {
  return request<InfrastructurePlan>("/infrastructure-plans", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function decideInfrastructurePlan(
  planId: number,
  payload: { decided_by: string; approve: boolean }
): Promise<InfrastructurePlan> {
  return request<InfrastructurePlan>(`/infrastructure-plans/${planId}/decision`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Deploy Application -------------------------------------------------------------

export function listAppDeploymentPlans(): Promise<AppDeploymentPlan[]> {
  return request<AppDeploymentPlan[]>("/app-deployment-plans");
}

export function generateAppDeploymentPlan(payload: {
  infrastructure_plan_id?: number | null;
  app_name: string;
  image: string;
  created_by?: string;
}): Promise<AppDeploymentPlan> {
  return request<AppDeploymentPlan>("/app-deployment-plans", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function decideAppDeploymentPlan(
  planId: number,
  payload: { decided_by: string; approve: boolean }
): Promise<AppDeploymentPlan> {
  return request<AppDeploymentPlan>(`/app-deployment-plans/${planId}/decision`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// --- Kubernetes read-only inspector -------------------------------------------------

export function getKubernetesStatus(): Promise<KubernetesStatus> {
  return request<KubernetesStatus>("/kubernetes/status");
}

export function getKubernetesInventory(): Promise<KubernetesInventory> {
  return request<KubernetesInventory>("/kubernetes/inventory");
}

export function getKubernetesHealth(): Promise<KubernetesHealth> {
  return request<KubernetesHealth>("/kubernetes/health");
}

export function getKubernetesPodLogs(
  namespace: string,
  podName: string,
  tail = 200
): Promise<KubernetesPodLogs> {
  return request<KubernetesPodLogs>(
    `/kubernetes/pods/${encodeURIComponent(namespace)}/${encodeURIComponent(podName)}/logs?tail=${tail}`
  );
}
