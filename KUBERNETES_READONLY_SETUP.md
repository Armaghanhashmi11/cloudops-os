# Kubernetes Read-Only Cluster Inspector — Setup

CloudOps OS can connect to a real Kubernetes cluster in **strictly read-only
mode**. This document covers both supported modes, how to configure a real
cluster, the exact RBAC permissions required, and what this feature does and
does not do.

## Modes

| `KUBERNETES_CONNECTOR_MODE` | Behavior |
|---|---|
| `mock` (default) | No cluster is contacted. `/kubernetes` and the Monitor & Troubleshoot investigation flow use a static, realistic demo cluster snapshot. |
| `kubernetes_readonly` | Connects to a real cluster via the official `kubernetes` Python client, using `get`/`list`/`watch` operations only. |

Mock mode is the default so the app runs out of the box with zero setup.
Nothing about switching modes changes any other part of the platform —
Build Infrastructure, Deploy Application, remediation, and Terraform stay
exactly as mock/simulated as they've always been. **This is the only
connector in the whole platform with a real implementation; AWS, Azure, and
GCP remain fully mocked.**

## Mock mode usage

Nothing to configure — this is the default. Run the app normally:

```bash
cd apps/api
uvicorn app.main:app --reload --port 8000
```

`GET /api/kubernetes/status` will report `"mode": "mock", "connected": true`
and every table on the `/kubernetes` page is demo data (one cluster, a
`CrashLoopBackOff` pod, a `Pending` pod, and matching events/deployments) —
the same shape a real cluster would return, so the UI and the Monitor &
Troubleshoot flow behave identically in either mode.

## Switching to a real cluster

Set these in `apps/api/.env` (copy from `.env.example` if you haven't):

```bash
KUBERNETES_CONNECTOR_MODE=kubernetes_readonly
KUBECONFIG=/path/to/your/kubeconfig      # optional — see resolution order below
KUBERNETES_CONTEXT=your-context-name     # optional — defaults to current-context
```

**KUBECONFIG resolution order** (same as any kubectl-adjacent tool):
1. `KUBECONFIG` env var / setting, if set.
2. Otherwise, the default `~/.kube/config`.

If neither exists, `/api/kubernetes/status` reports
`connected: false, error.reason: "kubeconfig_missing"` — the app keeps
running normally, it just can't read cluster state.

Any of the three local cluster tools below work — the client library and
RBAC setup are identical regardless of which one you use.

### Docker Desktop's built-in Kubernetes

1. Docker Desktop → Settings → Kubernetes → **Enable Kubernetes** → Apply & Restart.
2. It writes directly into `~/.kube/config` under the context `docker-desktop`.
3. Set `KUBERNETES_CONTEXT=docker-desktop` (or leave unset if it's already your current context).

### minikube

```bash
minikube start
# writes to ~/.kube/config under the context "minikube" and sets it current
kubectl config current-context   # confirm it says "minikube"
```

### kind (Kubernetes in Docker)

```bash
kind create cluster --name cloudops-demo
# writes to ~/.kube/config under the context "kind-cloudops-demo"
```

Set `KUBERNETES_CONTEXT=kind-cloudops-demo` if you have other contexts
configured and it isn't already current.

## Recommended read-only RBAC ServiceAccount

Don't point this at your personal admin kubeconfig for anything beyond a
local throwaway cluster. For a shared/real cluster, create a dedicated
ServiceAccount whose RBAC grants **exactly** `get`, `list`, and `watch` —
nothing else — and generate a kubeconfig from its token.

```yaml
# cloudops-readonly-rbac.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: cloudops-readonly
  namespace: default
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: cloudops-readonly
rules:
  - apiGroups: [""]
    resources: ["namespaces", "nodes", "pods", "pods/log", "services", "events"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch"]
  - apiGroups: ["networking.k8s.io"]
    resources: ["ingresses"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: cloudops-readonly
subjects:
  - kind: ServiceAccount
    name: cloudops-readonly
    namespace: default
roleRef:
  kind: ClusterRole
  name: cloudops-readonly
  apiGroup: rbac.authorization.k8s.io
```

Apply it (this is the one and only time `kubectl apply` appears in this
document — it's a one-time cluster admin setup step, run by you, outside
the application):

```bash
kubectl apply -f cloudops-readonly-rbac.yaml
```

Then generate a kubeconfig scoped to that ServiceAccount's token (Kubernetes
1.24+ requires an explicit token request since ServiceAccount tokens are no
longer auto-created as Secrets):

```bash
TOKEN=$(kubectl create token cloudops-readonly --duration=8760h)
SERVER=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')

cat > cloudops-readonly-kubeconfig.yaml <<EOF
apiVersion: v1
kind: Config
clusters:
- cluster:
    server: ${SERVER}
    insecure-skip-tls-verify: true
  name: cloudops
contexts:
- context:
    cluster: cloudops
    user: cloudops-readonly
  name: cloudops
current-context: cloudops
users:
- name: cloudops-readonly
  user:
    token: ${TOKEN}
EOF
```

Point the app at it:

```bash
KUBECONFIG=/path/to/cloudops-readonly-kubeconfig.yaml
KUBERNETES_CONTEXT=cloudops
```

(`insecure-skip-tls-verify: true` is only appropriate for local/throwaway
clusters like kind/minikube. For a real cluster, use its actual CA
certificate instead — the same way you would for any other kubeconfig.)

### Exact permissions this grants — and nothing more

| Verb | What it allows | What it does NOT allow |
|---|---|---|
| `get` | Read one resource by name (e.g. one pod's logs) | Modify it |
| `list` | Enumerate resources of a type | Create/delete any of them |
| `watch` | Stream change notifications (used by the client library internally for some list calls) | Take any action in response |

No `create`, `update`, `patch`, `delete`, or `deletecollection` verb is
granted for anything. There is no RBAC rule for `secrets` or `configmaps` at
all — the ServiceAccount cannot read them even if the application code
somehow tried to (it doesn't).

## Safety guarantees

- **No mutating Kubernetes API is ever called.** `create_*`, `update_*`,
  `patch_*`, `replace_*`, `delete_*`, `connect_*` (exec/port-forward), and
  scale sub-resource calls do not appear anywhere in
  `app/services/kubernetes_inspector.py` or `app/connectors/kubernetes_client.py`
  — enforced by a source-scanning test
  (`tests/test_kubernetes_readonly.py::test_inspector_never_calls_mutating_kubernetes_apis`),
  not just a code review claim.
- **No `kubectl` subprocess.** The connector uses the official `kubernetes`
  Python client exclusively; there is no `subprocess`/`os.system` call
  anywhere in the Kubernetes code.
- **Every `/api/kubernetes/*` route is a GET.** No `POST`, `PUT`, `PATCH`, or
  `DELETE` route exists for Kubernetes — checked against the live OpenAPI
  schema by `test_all_kubernetes_routes_are_get_only`.
- **Secrets and ConfigMaps are never read.** They aren't in the RBAC grant
  above, and no code path in this feature requests them.
- **Pod logs are tail-limited** (default 200 lines, hard cap 2000) — this is
  a log *viewer*, not a log shipping/export feature.
- **Fails safely, every time.** A missing kubeconfig, an invalid context, an
  unreachable API server, and a permission-denied response all produce a
  clean, typed error (`kubeconfig_missing` / `context_invalid` /
  `unreachable` / `permission_denied`) — never a crash, a hang, or a raw
  stack trace. `/status` and `/health` always return `200` with
  `connected: false` and the reason; list endpoints return a structured
  `503`.

## What is not supported yet

Stated plainly, so nobody assumes more than what's built:

- **No live metrics (CPU/memory usage %).** Node/pod resource *capacity* and
  *allocatable* are shown; live utilization requires a `metrics-server`
  install and the `metrics.k8s.io` API group, which this feature
  deliberately does not depend on.
- **No pagination.** `/pods`, `/events`, etc. return everything in one
  response (events are capped at 50). Fine for a demo/small cluster; a very
  large cluster would need pagination added.
- **No multi-cluster support.** One kubeconfig context at a time — the one
  configured via `KUBERNETES_CONTEXT` (or the kubeconfig's current-context).
- **No write path, ever, by design.** There is no roadmap item to add
  `kubectl apply`/`delete`/`scale`/`rollout restart`/`exec` to this feature.
  If that's ever built, it will be a completely separate, explicitly
  approval-gated feature — not an extension of this read-only inspector.
- **Log search/filtering.** The log viewer shows the raw tail; there's no
  keyword search, `grep`-style filtering, or multi-container log merging
  beyond the optional `container` query parameter.
- **AWS/Azure/GCP real connectivity** is explicitly out of scope for this
  phase — see `PROJECT_SUMMARY.md` / the lifecycle dashboard for their
  current (mock-only) status.
