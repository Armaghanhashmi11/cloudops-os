export type InvestigationStatus = "pending" | "running" | "completed" | "failed";

export interface Investigation {
  id: number;
  workspace_id: number;
  question: string;
  requested_by: string;
  status: InvestigationStatus;
  created_at: string;
  completed_at: string | null;
}

export type EvidenceSeverity = "info" | "warning" | "critical";

export interface EvidenceItem {
  id: number;
  source: string;
  resource_type: string;
  resource_id: string;
  severity: EvidenceSeverity;
  event_timestamp: string | null;
  title: string;
  summary: string;
  raw_data: Record<string, unknown>;
}

export interface TimelineEntry {
  timestamp: string;
  description: string;
  source: string;
}

export type ConfidenceLevel = "low" | "medium" | "medium-high" | "high";
export type RiskLevel = "low" | "medium" | "high";

export interface IncidentReport {
  id: number;
  investigation_id: number;
  title: string;
  executive_summary: string;
  affected_systems: string[];
  timeline: TimelineEntry[];
  likely_root_cause: string;
  confidence: ConfidenceLevel;
  risk_level: RiskLevel;
  recommended_next_steps: string[];
  missing_data: string[];
  safety_notes: string[];
  created_at: string;
}

export interface CorrelationFinding {
  id: number;
  rule: string;
  description: string;
  confidence: string;
  evidence_ids: number[];
  created_at: string;
}

export interface InvestigationDetail extends Investigation {
  evidence: EvidenceItem[];
  report: IncidentReport | null;
  correlations: CorrelationFinding[];
}

export type ConnectorType = "aws" | "azure" | "gcp" | "kubernetes" | "monitoring";
export type ConnectorMode = "mock" | "live";
export type ConnectorStatus = "connected" | "not_configured" | "error";

export interface CloudConnector {
  id: number;
  workspace_id: number;
  type: ConnectorType;
  name: string;
  mode: ConnectorMode;
  status: ConnectorStatus;
  read_only: boolean;
  created_at: string;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  investigation_id: number | null;
  details: Record<string, unknown>;
  created_at: string;
}

// --- Phase 3/4: remediation ------------------------------------------------

export type PlanStatus = "proposed" | "approved" | "rejected" | "executed";

export interface RemediationAction {
  id: number;
  order: number;
  action_type: string;
  title: string;
  description: string;
  command: string | null;
  target_resource: string;
  risk: RiskLevel;
  blast_radius: string;
  rollback_plan: string;
  executable: boolean;
}

export interface Approval {
  id: number;
  decided_by: string;
  decision: "approved" | "rejected";
  comment: string | null;
  created_at: string;
}

export interface Execution {
  id: number;
  action_id: number;
  executed_by: string;
  status: "dry_run_ok" | "simulated_success" | "blocked" | "failed";
  mode: string;
  dry_run_output: string | null;
  output: string | null;
  created_at: string;
}

export interface RemediationPlan {
  id: number;
  investigation_id: number;
  title: string;
  problem_summary: string;
  status: PlanStatus;
  overall_risk: RiskLevel;
  requires_approval: boolean;
  created_by: string;
  created_at: string;
}

export interface RemediationPlanDetail extends RemediationPlan {
  actions: RemediationAction[];
  approvals: Approval[];
  executions: Execution[];
}

// --- Phase 5: deployments ----------------------------------------------------

export interface DeploymentEvent {
  id: number;
  service: string;
  environment: string;
  revision: string;
  previous_revision: string | null;
  status: "success" | "failed" | "rolled_back" | "in_progress";
  triggered_by: string;
  pipeline: string;
  commit_message: string | null;
  risk_score: number;
  risk_factors: string[];
  deployed_at: string;
}

// --- Phase 6: terraform --------------------------------------------------------

export interface TerraformPlan {
  id: number;
  prompt: string;
  module_name: string;
  terraform_code: string;
  validate_output: string;
  plan_output: string;
  cost_warnings: string[];
  security_warnings: string[];
  status: "awaiting_review" | "approved_not_applied" | "rejected";
  created_by: string;
  created_at: string;
}

// --- Phase 8: users ---------------------------------------------------------------

export interface PlatformUser {
  id: number;
  username: string;
  display_name: string;
  role: "viewer" | "engineer" | "approver" | "admin";
  created_at: string;
}

// --- Build Infrastructure ----------------------------------------------------------

export type CloudProviderId = "aws" | "azure" | "gcp" | "kubernetes" | "local_kubernetes";
export type InfrastructurePlanStatus = "planned_not_created" | "approved_not_created" | "rejected";

export interface InfrastructureDiagram {
  network_chain: string[];
  kubernetes_chain: string[] | null;
}

export interface InfrastructurePlan {
  id: number;
  prompt: string;
  provider: CloudProviderId;
  region: string;
  plan_name: string;
  architecture: Record<string, string[]>;
  diagram: InfrastructureDiagram;
  estimated_cost_monthly_usd: number;
  risk_level: RiskLevel;
  security_warnings: string[];
  deployment_steps: string[];
  console_steps: string[];
  terraform_code: string;
  kubernetes_yaml: string | null;
  cli_commands: string[];
  status: InfrastructurePlanStatus;
  created_by: string;
  created_at: string;
}

// --- Deploy Application -------------------------------------------------------------

export type AppDeploymentPlanStatus = "planned_not_created" | "approved_not_created" | "rejected";

export interface AppDeploymentPlan {
  id: number;
  infrastructure_plan_id: number | null;
  app_name: string;
  image: string;
  target_summary: string;
  steps: string[];
  monitoring_steps: string[];
  risk_level: RiskLevel;
  status: AppDeploymentPlanStatus;
  created_by: string;
  created_at: string;
}

// --- Kubernetes read-only inspector -------------------------------------------------

export type KubernetesConnectorMode = "mock" | "kubernetes_readonly";

export interface KubernetesErrorDetail {
  reason: "kubeconfig_missing" | "context_invalid" | "unreachable" | "permission_denied" | "unknown";
  message: string;
}

export interface KubernetesStatus {
  mode: KubernetesConnectorMode;
  connected: boolean;
  context: string | null;
  cluster_version: string | null;
  error: KubernetesErrorDetail | null;
}

export interface KubernetesNamespace {
  name: string;
  status: string;
  created_at: string | null;
}

export interface KubernetesNode {
  name: string;
  status: "Ready" | "NotReady";
  kubelet_version: string | null;
  cpu_allocatable: string | null;
  memory_allocatable: string | null;
  created_at: string | null;
}

export interface KubernetesPod {
  name: string;
  namespace: string;
  phase: string;
  ready: string;
  restart_count: number;
  node: string | null;
  issue_reason: string | null;
  issue_message: string | null;
  created_at: string | null;
}

export interface KubernetesDeployment {
  name: string;
  namespace: string;
  desired_replicas: number;
  available_replicas: number;
  ready_replicas: number;
  unavailable_replicas: number;
  created_at: string | null;
}

export interface KubernetesService {
  name: string;
  namespace: string;
  type: string;
  cluster_ip: string | null;
  ports: string[];
  created_at: string | null;
}

export interface KubernetesEvent {
  namespace: string | null;
  type: string | null;
  reason: string | null;
  message: string | null;
  involved_object: string | null;
  count: number;
  last_seen: string | null;
}

export type KubernetesFindingSeverity = "critical" | "warning";

export interface KubernetesHealthFinding {
  severity: KubernetesFindingSeverity;
  kind: string;
  resource: string;
  message: string;
}

export interface KubernetesHealth {
  connected: boolean;
  error: KubernetesErrorDetail | null;
  unhealthy_pod_count: number;
  restart_count_total: number;
  findings: KubernetesHealthFinding[];
}

export interface KubernetesCounts {
  namespace_count: number;
  node_count: number;
  pod_count: number;
  unhealthy_pod_count: number;
  restart_count_total: number;
}

export interface KubernetesInventory {
  status: KubernetesStatus;
  counts: KubernetesCounts;
  namespaces: KubernetesNamespace[];
  nodes: KubernetesNode[];
  pods: KubernetesPod[];
  deployments: KubernetesDeployment[];
  services: KubernetesService[];
  events: KubernetesEvent[];
  health_findings: KubernetesHealthFinding[];
}

export interface KubernetesPodLogs {
  namespace: string;
  pod_name: string;
  container: string | null;
  tail_lines: number;
  log: string;
}
