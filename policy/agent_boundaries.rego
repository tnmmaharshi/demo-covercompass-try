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
  "netlify.toml",
  "website/netlify.toml",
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

# When allowed_prefixes is given, the agent may only change files under those paths.
deny contains msg if {
  input.actor_type == "agent"
  some changed in input.changed_files
  not in_allowed_area(changed)
  msg := sprintf("agent %q may not change %q: outside its allowed paths", [input.agent_id, changed])
}

in_allowed_area(_) if not input.allowed_prefixes

in_allowed_area(changed) if {
  some prefix in input.allowed_prefixes
  startswith(changed, prefix)
}

deny contains msg if {
  input.actor_type == "agent"
  input.target_branch == "main"
  msg := sprintf("agent %q cannot push directly to main; must use agent branch + PR + merge queue", [input.agent_id])
}
