export const FIVE_GATE_STAGES = [
  {
    stage: 1,
    title: 'Agent sandbox',
    subtitle: 'before the PR',
    status: 'Configured in repo',
    checks: [
      'Lint and format (ESLint + .editorconfig)',
      'Unit tests (node --test)',
      'SonarQube MCP hook',
      'Gitleaks (.gitleaks.toml + local check)',
      'CodeRabbit CLI (.coderabbit.yaml)',
      'Semgrep rules (.semgrep/rules.yml)',
    ],
  },
  {
    stage: 2,
    title: 'Pull request',
    subtitle: 'required checks',
    status: 'Workflow ready',
    checks: [
      'Build and tests (pr-checks.yml)',
      'CodeRabbit review',
      'SonarQube gate (when SONAR_ENABLED)',
      'Semgrep SAST',
      'Trivy: deps, IaC',
      'Dependency review',
    ],
  },
  {
    stage: 3,
    title: 'Preview env',
    subtitle: 'one per PR',
    status: 'Workflow & specs ready',
    checks: [
      'Playwright E2E (tests/e2e/)',
      'OWASP ZAP baseline scan',
      'API fuzzing (once API exists)',
      'Accessibility (@axe-core/playwright)',
      'k6 smoke test (perf/smoke.js)',
      'Visual diff screenshot test',
    ],
  },
  {
    stage: 4,
    title: 'Post-merge',
    subtitle: 'build once',
    status: 'Dockerfile & release.yml ready',
    checks: [
      'Container build (non-root nginx)',
      'Trivy image scan',
      'SBOM (SPDX JSON artifact)',
      'Cosign keyless OIDC signature',
      'SLSA provenance attestation',
      'Staging tests',
    ],
  },
  {
    stage: 5,
    title: 'Production',
    subtitle: 'progressive',
    status: 'K8s / Argo manifests ready',
    checks: [
      'Kyverno signature check',
      'Argo Rollouts canary analysis',
      'Auto-rollback on SLO breach',
      'Synthetic AC tests',
      'SLO alerts (Prometheus)',
      'Runtime security',
    ],
  },
]

export const AUTO_DEPLOY_PIPELINE = [
  { title: 'Merge queue', detail: 're-tested on latest main' },
  { title: 'Build and scan', detail: 'one image, Trivy, SBOM' },
  { title: 'Sign and attest', detail: 'Cosign, SLSA provenance' },
  { title: 'GitOps commit', detail: 'Release agent bumps digest' },
  { title: 'Staging', detail: 'smoke, load, migration checks' },
]

export const CANARY_STEPS = [
  { pct: '5%', label: 'analysis passed' },
  { pct: '25%', label: 'analysis passed' },
  { pct: '50%', label: 'analysis passed' },
  { pct: '100%', label: 'promoted, Jira closed', highlight: true },
]

export const ARCHITECTURE_LAYERS = [
  {
    num: 1,
    name: 'Intake',
    components: ['Jira Cloud', 'Confluence and PRDs', 'API contracts', 'Slack / Teams'],
  },
  {
    num: 2,
    name: 'Control plane',
    components: ['Temporal workflows', 'OPA policy', 'Budget governor', 'Event bus', 'Audit log'],
  },
  {
    num: 3,
    name: 'Agent workforce',
    components: ['10 specialised agents in ephemeral sandboxes: one workspace per ticket, no long-lived secrets'],
  },
  {
    num: 4,
    name: 'Tool gateway',
    components: ['Rovo MCP (Jira)', 'GitHub MCP', 'SonarQube MCP', 'Playwright MCP', 'Scanners'],
  },
  {
    num: 5,
    name: 'Delivery plane',
    components: ['GitHub merge queue', 'CI runners', 'CodeRabbit · SonarQube · Trivy', 'Signed registry', 'Argo CD / Rollouts'],
  },
  {
    num: 6,
    name: 'Observe',
    components: ['OpenTelemetry', 'Metrics, logs, traces', 'ClickHouse', 'Control Tower dashboard'],
  },
]

export const GOVERNANCE_RAIL = [
  'Vault + OIDC, short-lived credentials',
  'Least privilege per agent',
  'Sandbox egress allowlist',
  'Untrusted-input guard',
  'Audit trail of every action',
  'Global kill switch',
  'Human override by policy',
]

export const SECURITY_CONTROLS = [
  {
    code: 'A',
    title: 'Untrusted input',
    tone: 'red',
    bullets: [
      'Only trusted roles can start an agent',
      'Hidden text stripped from tickets and PRs',
      'Content is data, never instructions',
    ],
  },
  {
    code: 'B',
    title: 'Agent sandbox',
    tone: 'amber',
    bullets: [
      'Fresh container per ticket',
      'No deploy or cloud secrets',
      'Egress allowlist (NetworkPolicy)',
      'Token for one repo, agent branches only',
    ],
  },
  {
    code: 'C',
    title: 'Trusted CI/CD',
    tone: 'blue',
    bullets: [
      'Rulesets and required checks',
      'Actions pinned to a 40-char commit SHA',
      'OIDC, no static keys',
      "Agents can't edit pipelines or policy",
    ],
  },
  {
    code: 'D',
    title: 'Runtime',
    tone: 'green',
    bullets: [
      'Only signed, attested images',
      'Canary with auto-rollback',
      'Feature flags as kill switch',
      'Runtime threat detection',
    ],
  },
]

export const AGENT_TEAM = [
  {
    id: 'refiner',
    name: 'Refiner',
    purpose: 'Turns the ticket into testable acceptance criteria',
    sandbox: 'ephemeral-read-only',
    budget: '3 loops · 120k tok',
    writes: 'None',
  },
  {
    id: 'architect',
    name: 'Architect',
    purpose: 'Maps impact, writes the design note, sets the risk tier',
    sandbox: 'ephemeral-workspace',
    budget: '3 loops · 200k tok',
    writes: 'docs/adr/',
  },
  {
    id: 'test-author',
    name: 'Test author',
    purpose: 'Writes failing tests for every scenario first',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 400k tok',
    writes: 'tests/',
  },
  {
    id: 'coder',
    name: 'Coder',
    purpose: 'Implements each task until tests and checks pass',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 900k tok',
    writes: 'src/, public/',
  },
  {
    id: 'reviewer',
    name: 'Reviewer',
    purpose: 'Checks the change does what the ticket asks, nothing more',
    sandbox: 'ephemeral-read-only',
    budget: '3 loops · 250k tok',
    writes: 'None',
  },
  {
    id: 'security-fixer',
    name: 'Security fixer',
    purpose: 'Fixes scanner findings with minimal changes',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 350k tok',
    writes: 'src/, package*.json, Docker',
  },
  {
    id: 'triage',
    name: 'Triage',
    purpose: 'Sorts each failure: code, test, flaky or environment',
    sandbox: 'ephemeral-read-only',
    budget: '4 loops · 180k tok',
    writes: 'None',
  },
  {
    id: 'qa-e2e',
    name: 'QA / E2E',
    purpose: 'Runs browser tests in a preview environment',
    sandbox: 'ephemeral-preview-client',
    budget: '4 loops · 350k tok',
    writes: 'tests/e2e/',
  },
  {
    id: 'release',
    name: 'Release',
    purpose: 'Promotes the signed build through GitOps',
    sandbox: 'ephemeral-gitops-bot',
    budget: '2 loops · 100k tok',
    writes: 'deploy/k8s/rollout.yaml',
  },
  {
    id: 'sre-observer',
    name: 'SRE observer',
    purpose: 'Watches production health; opens bug tickets',
    sandbox: 'ephemeral-read-only',
    budget: '2 loops · 120k tok',
    writes: 'None',
  },
]
