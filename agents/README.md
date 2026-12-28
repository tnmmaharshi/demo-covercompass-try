# Agent Team Specifications (Slide 6)

Each of the 10 specialized agents runs in a **fresh ephemeral sandbox** (one workspace per ticket) with:
- Its own instructions and strict `tool_allowlist`
- Single-repo, agent-branch-only short-lived token (no deploy or cloud secrets)
- `can_modify_checks: false` — agents cannot edit `.github/`, `policy/`, `.semgrep/`, `.gitleaks.toml`, `.coderabbit.yaml`, or `deploy/k8s/admission-policy.yaml`
- `can_accept_false_positives: false` — only a human security owner may accept scanner false positives

Validate all manifests locally with:

```bash
npm run verify:agents
```
