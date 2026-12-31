# `my-demo`

This repository has two separate parts:

| Part | Where | Who changes it |
|---|---|---|
| **The website** | `website/`, live at <https://slow-puncture-cycles-demo.netlify.app> | You, or the AI coder through GitHub issues |
| **The AI agent code**: Control Tower dashboard, agents, policies, pipelines | Everything else | People only. A check rejects AI changes here |

## The Website

A demo site for CoverCompass, an invented insurance company. Its policies and prices are examples. It is plain HTML and CSS with no build step.

```bash
npm run website     # then open http://localhost:5174
```

`netlify.toml` tells Netlify to publish only `website/`. To publish by hand, run `netlify deploy --prod --no-build --dir website`.

**Publish automatically** (once): `.github/workflows/website-deploy.yml` uploads every merge to the live site, and every pull request to its own preview, `https://pr-<number>--slow-puncture-cycles-demo.netlify.app`. It needs the repository secret `NETLIFY_AUTH_TOKEN`: a token from <https://app.netlify.com/user/applications#personal-access-tokens>. The token can change every site in the Netlify account, so give it an expiry date. Netlify's own builds are off, because its free plan refuses the AI's commits in a private repository.

## If the Repository Is Private

Everything works with a private or a public repository. While it is private:

- The live website, its previews and the dashboard page are still public web pages. The dashboard shows nothing about the project without a GitHub token.
- GitHub's free plan does not enforce rules on `main` for private repositories. The dashboard refuses to publish until the required checks pass; the merge button on GitHub does not.
- Dependency Review and the container release (`release.yml`) are skipped, because they need a public repository. Trivy still checks the dependencies.
- GitHub Actions minutes are limited for private repositories. See Settings → Billing for what is left.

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

1. Open the **Demo** tab. Nothing in it is real. The board starts empty. Click **+ New issue**, write what you want done, and press **Create and start agents**.
2. The ticket opens and shows all 10 agents working one after another. It is released in about a minute.
3. Create an issue about a **database migration**. It is risky (T2), so it waits under **Needs attention** until you click **Approve (T2)**, once for the plan and once for the release.
4. **Pause all** stops every agent. **Clear board** starts again. On an empty board, **Load sample data** shows a busy team.

## The Real AI Coder on GitHub

Write what you want in a GitHub issue, and a free OpenRouter model changes the website. The code is in `scripts/ai-coder/` and runs from `.github/workflows/ai-coder.yml`. You can do all of this from the dashboard's **Website** tab; see below.

**Set up once** (repository admin):

1. In Settings → Secrets and variables → Actions, add the secret `OPENROUTER_API_KEY`: a key from <https://openrouter.ai/settings/keys>. No payment is needed.
2. Add the secret `NETLIFY_AUTH_TOKEN`, as described under The Website.

**Use it on GitHub:**

1. Issues → New issue → **AI task**. Keep `/ai` as the first line and write the website change below it.
2. The AI replies on the issue. When it is done, click **Create the pull request** in the reply.
3. **Files changed** shows the work, and the Netlify preview link shows the result.
4. To ask for changes, comment on the issue or pull request, starting with `/ai`.
5. Merge when you are happy. The AI cannot merge.

**How it stays safe:** only people with write access can start it. The model has no tools; it receives the website files and returns new versions of them. Anything outside `website/` is refused, and lint and unit tests must pass before the branch is pushed.

**Limits of the free setup:**

- A free OpenRouter account allows 50 requests a day and 20 a minute, and failed requests count. A task usually needs 1 to 3.
- Free models are often busy, so it tries several, and tries the busy ones again after one and three more minutes. The list is in `scripts/ai-coder/openrouter.mjs`. To try another one first, set the repository variable `AI_MODEL`: <https://openrouter.ai/collections/free-models>.
- Free models make mistakes. Check the preview before merging.
- The issue text and the website files go to OpenRouter and the model's provider. Do not put secrets in issues.

## Control the Website From the Dashboard

Developers open <https://slow-puncture-cycles-demo.netlify.app/developer>, or run `npm run dev` and open <http://localhost:5173>. No page links to the address, but do not rely on it being secret. What protects the website is the GitHub token: without one, the dashboard shows only the live website.

The address forwards to a separate Netlify site, so that code on the website can never read the token. `.github/workflows/dashboard-deploy.yml` publishes the dashboard after every merge that changes it. To publish by hand, run `npm run dashboard:publish`.

The **Website** tab works with the real repository:

1. Select **Connect GitHub** once and follow the steps to create a token for this repository only. It stays in your browser.
2. **New website task** starts the AI. The list shows its progress and refreshes every 20 seconds.
3. **Create preview** opens the pull request and starts the checks and the Netlify preview.
4. Look at the preview, the checks and the changed files. **Ask the AI for a change** if needed.
5. **Publish to website** merges it. This is possible only when every required check passed on the exact version shown and it is up to date with `main`. **Discard** closes it.

The **Live board** tab shows each task as a strip with its progress, the ones that need you first, and below them the newest result of every workflow and recent activity. All of it comes from GitHub.

The **History** tab keeps every finished task: what was asked, what the AI did, the changed files, and whether it was published. It is read from GitHub, so it is the same on every computer and stays after a merge.

**Update** and **Run checks and preview** appear when a change is behind `main` or its newest version has not been checked.

## Local Commands

```bash
npm run dev          # Start Control Tower dashboard locally
npm run gate:local   # Run Stage 1: lint, unit tests, SHA-pin verify, agent spec verify, secret check, build
npm run test         # Node 22 unit tests (controlTower, towerState, inputGuard, policyEvaluator)
```

## How the Dashboard Behaves

This is about the **Demo** tab. Its data is made up; no real agents, Jira, Slack or cluster are connected.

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
