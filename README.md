# `my-demo`

This repository has two separate parts:

| Part | Where | Who changes it |
|---|---|---|
| **The website** | `website/`, live at <https://slow-puncture-cycles-demo.netlify.app> | You, or the AI coder through GitHub issues |
| **The AI agent code**: Control Tower dashboard, agents, policies, pipelines | Everything else | People only. A check rejects AI changes here |

## The Website

A demo site for an invented bike repair shop. It is plain HTML and CSS with no build step.

```bash
npm run website     # then open http://localhost:5174
```

`netlify.toml` tells Netlify to publish only `website/`. To publish by hand, run `netlify deploy --prod --no-build --dir website`.

**Publish automatically** (once): in the Netlify project, open Project configuration → Build & deploy → Link repository, and choose this repository and the `main` branch. Keep the settings it reads from `netlify.toml`. After that, every merge updates the live site, and every pull request gets its own preview link.

# Agentic SDLC Control Tower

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

## Quick Start

```bash
npm install
npm run dev     # then open http://localhost:5173
```

1. The board starts empty. Click **+ New issue**, write what you want done, and press **Create and start agents**.
2. The ticket opens and shows all 10 agents working one after another. It is released in about a minute.
3. Create an issue about a **database migration**. It is risky (T2), so it waits under **Needs attention** until you click **Approve (T2)**, once for the plan and once for the release.
4. **Pause all** stops every agent. **Clear board** starts again. On an empty board, **Load sample data** shows a busy team.

## The Real AI Coder on GitHub

`.github/workflows/claude-coder.yml` runs Claude Code on real issues, using a free model from OpenRouter. It may change only `website/`. The dashboard is still a simulation and does not show this work.

**Set up once** (repository admin):

1. Install the Claude GitHub App on this repository only: <https://github.com/apps/claude>.
2. In Settings → Secrets and variables → Actions, add the secret `OPENROUTER_API_KEY`: a key from <https://openrouter.ai/settings/keys>. No payment is needed.
3. In Settings → Rules → Rulesets, protect `main`: require a pull request and require the checks to pass.

**Use it:**

1. Issues → New issue → **AI task**. Describe the website change and submit.
2. Claude replies on the issue and ticks off its steps as it goes.
3. When it finishes, click **Create a PR** in its reply. **Files changed** shows the work, and the Netlify preview link shows the result.
4. To ask for changes, comment on the pull request starting with `@claude`.
5. Merge when you are happy. Claude cannot merge.

Only people with write access can start it. Each run stops after 40 turns or 30 minutes.

**Limits of the free setup:**

- A free OpenRouter account allows 50 requests a day and 20 a minute, and failed requests count. That is about one task a day.
- Free models are often busy. `scripts/pick-free-model.mjs` checks the key and uses the first free model that answers, which costs a few of the daily requests. To try another model first, set the repository variable `AI_MODEL`: <https://openrouter.ai/collections/free-models>.
- If a run fails, open it in the Actions tab. The error under **Annotations** says what to fix.
- OpenRouter only guarantees Claude Code with Anthropic's own models, so a free model may make more mistakes or stop early. Check its work before merging.
- The issue text and the code it reads go to OpenRouter and the model's provider. Do not put secrets in issues.

## Local Commands

```bash
npm run dev          # Start Control Tower dashboard locally
npm run gate:local   # Run Stage 1: lint, unit tests, SHA-pin verify, agent spec verify, secret check, build
npm run test         # Node 22 unit tests (controlTower, towerState, inputGuard, policyEvaluator)
```

## How the Dashboard Behaves

The data is simulated; no real agents, Jira, Slack or cluster are connected.

- **Live flow:** while autonomy is on, one ticket takes a step every 2 seconds (4 on the sample board), following the same rules as `policy/sdlc_governance.rego`. **Pause all** stops every step.
- **Tier 2 tickets** wait for a person twice: once to approve the plan and once to approve the release.
- **Gates cannot be skipped.** *Advance stage* is refused while a check is running or failed. A ticket that uses up its loop or token budget moves to Blocked until someone retries it.
- **Failed checks loop back:** some tickets fail one check once. The Coder or Security fixer fixes it and the check runs again.
- **Numbers are measured from your own issues.** Only the sample board uses made-up figures.
- **Canary:** deploys go 5% → 25% → 50% → 100% → done. *Fail canary analysis* rolls the ticket back and opens a bug ticket.
- **Audit log:** every operator action, including refused ones, is kept in this browser's local storage. *Clear board* clears it.

## Deploying

The cluster needs Argo CD, Argo Rollouts, Kyverno, and Prometheus with cAdvisor and kube-state-metrics. Prometheus must be at `prometheus.monitoring.svc.cluster.local:9090`, scrape pods with `prometheus.io/*` annotations, and keep the `pod` label.

1. In GitHub, open Settings → Actions → General and allow GitHub Actions to create pull requests.
2. Push to `main`. `release.yml` builds, scans and signs the image, then opens a pull request that sets the digest in `deploy/k8s/rollout.yaml`. GitHub does not start checks on pull requests opened by its own token; if checks are required, close and reopen it.
3. Merge that pull request before applying the Argo CD application for the first time. Until then the digest is a placeholder.
4. Run `kubectl apply -f deploy/k8s/argocd-application.yaml`. Each later merge starts a canary.

The canary uses 20 small replicas because, without a traffic router, 5% means one pod in 20. Each step sends its own test traffic, and missing metrics count as a failure.

## Security Notes
- Every external GitHub Action in `.github/workflows/*.yml` is pinned to a full **40-character commit SHA** (verified automatically by `npm run verify:actions`).
- Repo & CODEOWNERS configured for `https://github.com/tnmmaharshi/demo-covercompass-try` (`@tnmmaharshi`).
- For Stage 3 locally: `npx playwright install chromium`, then `npm run build && npx playwright test`.
