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
    icon: 'M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.6.5-.9 1.200-.9 2H9.400c0-.8-.3-1.500-.9-2Z',
    name: 'Refiner',
    purpose: 'Turns the ticket into testable acceptance criteria',
    sandbox: 'ephemeral-read-only',
    budget: '3 loops · 120k tok',
    writes: 'None',
  },
  {
    id: 'architect',
    icon: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    name: 'Architect',
    purpose: 'Maps impact, writes the design note, sets the risk tier',
    sandbox: 'ephemeral-workspace',
    budget: '3 loops · 200k tok',
    writes: 'docs/adr/',
  },
  {
    id: 'test-author',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6',
    name: 'Test author',
    purpose: 'Writes failing tests for every scenario first',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 400k tok',
    writes: 'tests/',
  },
  {
    id: 'coder',
    icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    name: 'Coder',
    purpose: 'Implements each task until tests and checks pass',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 900k tok',
    writes: 'src/, public/',
  },
  {
    id: 'reviewer',
    icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l5 5',
    name: 'Reviewer',
    purpose: 'Checks the change does what the ticket asks, nothing more',
    sandbox: 'ephemeral-read-only',
    budget: '3 loops · 250k tok',
    writes: 'None',
  },
  {
    id: 'security-fixer',
    icon: 'M5 11h14v9H5ZM8 11V8a4 4 0 0 1 8 0v3M12 14v3',
    name: 'Security fixer',
    purpose: 'Fixes scanner findings with minimal changes',
    sandbox: 'ephemeral-workspace',
    budget: '5 loops · 350k tok',
    writes: 'src/, package*.json, Docker',
  },
  {
    id: 'triage',
    icon: 'M4 5h16l-6 8v6l-4-2v-4Z',
    name: 'Triage',
    purpose: 'Sorts each failure: code, test, flaky or environment',
    sandbox: 'ephemeral-read-only',
    budget: '4 loops · 180k tok',
    writes: 'None',
  },
  {
    id: 'qa-e2e',
    icon: 'M7 4l12 8-12 8Z',
    name: 'QA / E2E',
    purpose: 'Runs browser tests in a preview environment',
    sandbox: 'ephemeral-preview-client',
    budget: '4 loops · 350k tok',
    writes: 'tests/e2e/',
  },
  {
    id: 'release',
    icon: 'M21 3L3 10l7 4 4 7ZM10 14L21 3',
    name: 'Release',
    purpose: 'Promotes the signed build through GitOps',
    sandbox: 'ephemeral-gitops-bot',
    budget: '2 loops · 100k tok',
    writes: 'deploy/k8s/rollout.yaml',
  },
  {
    id: 'sre-observer',
    icon: 'M4 4h16v16H4ZM7 14l3-4 3 3 4-5',
    name: 'SRE observer',
    purpose: 'Watches production health; opens bug tickets',
    sandbox: 'ephemeral-read-only',
    budget: '2 loops · 120k tok',
    writes: 'None',
  },
]

export const SECURITY_RATIONALE = [
  {
    title: 'Why it matters: prompt injection',
    body: 'In 2026, researchers showed crafted issues and PR comments steering coding agents in CI into leaking secrets. Our agents hold none to leak.',
  },
  {
    title: 'Why it matters: tool supply chain',
    body: 'In March 2026, 76 of 77 trivy-action tags were repointed to credential-stealing code. Pinning every action to a commit SHA blocks this.',
  },
]
