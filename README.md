# Agentic SDLC Control Tower (`my-demo`)

A React + Vite **Agentic SDLC Control Tower** dashboard paired with the complete in-repo governance, security, CI/CD, GitOps, and agent-team blueprint.

## What's Inside

| Layer / Stage | Files |
|---|---|
| **Control Tower UI** | `src/App.jsx`, `src/components/*`, `src/lib/*`, `src/data/*` (interactive Live Flow Board, KPIs, Spend by Agent, Gate Analytics, Audited Controls, Pipeline & Gates view, Agents & Security view + live Untrusted Input Guard tester) |
| **Stage 1 — Local / Pre-PR** | `eslint.config.js`, `.editorconfig`, `.gitleaks.toml`, `.semgrep/rules.yml`, `tests/unit/*.test.mjs`, `scripts/verify-*.mjs`, `scripts/check-secrets-local.mjs` |
| **Stage 2 — Trusted PR Gates** | `.github/workflows/pr-checks.yml`, `.github/workflows/policy-check.yml`, `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `sonar-project.properties`, `.coderabbit.yaml` |
| **Stage 3 — Preview Env** | `.github/workflows/preview-checks.yml`, `playwright.config.js`, `tests/e2e/control-tower.spec.js`, `perf/smoke.js` |
| **Stage 4 — Build Once & Sign** | `Dockerfile` (non-root unprivileged nginx), `nginx.conf`, `.github/workflows/release.yml` (Trivy image scan, SPDX SBOM, Cosign keyless OIDC signing, SLSA provenance) |
| **Stage 5 — GitOps & Canary** | `deploy/k8s/rollout.yaml` (`5% → 25% → 50% → 100%`), `analysis-template.yaml`, `service.yaml`, `admission-policy.yaml` (Kyverno), `argocd-application.yaml`, `deploy/sandbox/egress-policy.yaml` |
| **Layer 2 & 3 — Policy & Agents** | `policy/sdlc_governance.rego`, `policy/agent_boundaries.rego`, `agents/*.yaml` (all 10 specialized agents with least-privilege allowlists) |
| **Layer 6 — Observability** | `observability/otel-collector-config.yaml` (OTLP → Prometheus + ClickHouse) |

## Local Commands

```bash
npm run dev          # Start Control Tower dashboard locally
npm run gate:local   # Run Stage 1: lint, unit tests, SHA-pin verify, agent spec verify, secret check, build
npm run test         # Node 22 unit tests (controlTower, inputGuard, policyEvaluator)
```

## Security Notes
- Every external GitHub Action in `.github/workflows/*.yml` is pinned to a full **40-character commit SHA** (verified automatically by `npm run verify:actions`).
- Repo & CODEOWNERS configured for `https://github.com/tnmmaharshi/demo-covercompass-try` (`@tnmmaharshi`). Replace `REPLACE_WITH_SIGNED_IMAGE_DIGEST` in `deploy/k8s/rollout.yaml` after the first `release.yml` run publishes a signed GHCR image.
- For Stage 3 locally, install Playwright and axe-core first: `npm install -D @playwright/test @axe-core/playwright && npx playwright install chromium && npx playwright test`.
