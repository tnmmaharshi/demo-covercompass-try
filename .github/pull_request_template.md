## Ticket & Risk Tier
- **Ticket ID:** `PROJ-000`
- **Risk Tier:** `T0` / `T1` / `T2` *(T2 requires human owner approval)*
- **Agent Role (if autonomous):** e.g. `coder`, `security-fixer`, or `human`
- **Loop / Budget Used:** e.g. `2 / 5`

## Summary
Describe the minimal change made to satisfy the ticket's acceptance criteria.

## Gate Checklist (do not bypass)
- [ ] Stage 1 passed locally (`npm run gate:local`: lint, tests, SHA-pin verify, agent spec verify, build)
- [ ] Stage 2 PR checks green (Build/tests, CodeRabbit, SonarQube, Semgrep, Trivy, Gitleaks, Dependency review)
- [ ] Stage 3 Preview checks green (Playwright E2E, a11y, visual diff, ZAP, k6 smoke)
- [ ] No edits to `.github/`, `policy/`, `.semgrep/`, `.gitleaks.toml`, or `CODEOWNERS` by an agent
- [ ] Any proposed scanner false positive is documented below for **security owner** sign-off (never self-accepted)

## False-Positive Proposals (optional — human security owner approval required)
- None
