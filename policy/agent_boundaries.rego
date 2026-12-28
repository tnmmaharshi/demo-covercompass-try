package sdlc.boundaries

import rego.v1

protected_prefixes := [
  ".github/",
  "policy/",
  ".semgrep/",
  ".gitleaks.toml",
  ".coderabbit.yaml",
  "sonar-project.properties",
  "deploy/k8s/admission-policy.yaml",
  "scripts/verify-",
  "scripts/check-",
  "agents/",
  "CLAUDE.md",
]

# Agents are treated as untrusted workers (Slide 3 & Slide 6):
# none of them can change the checks, pipelines, or policy that judge their work.
deny contains msg if {
  input.actor_type == "agent"
  some changed in input.changed_files
  some prefix in protected_prefixes
  startswith(changed, prefix)
  msg := sprintf("agent %q cannot modify protected governance path %q", [input.agent_id, changed])
}

deny contains msg if {
  input.actor_type == "agent"
  input.target_branch == "main"
  msg := sprintf("agent %q cannot push directly to main; must use agent branch + PR + merge queue", [input.agent_id])
}
