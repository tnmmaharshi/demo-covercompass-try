const PROTECTED_PREFIXES = [
  '.github/',
  'policy/',
  '.semgrep/',
  '.gitleaks.toml',
  '.coderabbit.yaml',
  'sonar-project.properties',
  'deploy/k8s/admission-policy.yaml',
  'scripts/verify-',
  'scripts/check-',
  'agents/',
  'CLAUDE.md',
  'netlify.toml',
  'website/netlify.toml',
]

/**
 * Client-side mirror of policy/sdlc_governance.rego so UI actions respect the exact
 * same rules as the OPA control plane.
 */
export function evaluateAgentRun(input) {
  const reasons = []

  if (!input.globalAutonomyEnabled) reasons.push('global_kill_switch_paused')
  if (!input.trustedInitiatorRole) reasons.push('untrusted_initiator_role')
  if (input.loopsUsed >= input.loopBudget) reasons.push('loop_budget_exhausted')
  if (input.tokensUsed >= input.tokenBudget) reasons.push('token_budget_exhausted')
  if (input.riskTier === 'T2' && !input.humanApproved) {
    reasons.push('tier2_human_approval_required')
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  }
}

export function evaluateFalsePositiveDecision(actor) {
  const allowed =
    actor?.type === 'human' &&
    actor?.role === 'security_owner' &&
    Boolean(actor?.justification?.trim())

  return {
    allowed,
    reason: allowed
      ? 'accepted_by_security_owner'
      : 'only_human_security_owner_with_justification_may_accept',
  }
}

/**
 * Client-side mirror of policy/agent_boundaries.rego.
 * With `allowedPrefixes`, the agent may only change files under those paths.
 */
export function evaluateAgentBoundary({ actorType, agentId, targetBranch, changedFiles = [], allowedPrefixes }) {
  const violations = []

  if (actorType !== 'agent') {
    return { allowed: true, violations }
  }

  if (targetBranch === 'main') {
    violations.push(`agent "${agentId}" cannot push directly to main`)
  }

  for (const file of changedFiles) {
    const normalized = file.replace(/^\.?\//, '')
    if (PROTECTED_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
      violations.push(`agent "${agentId}" cannot modify protected path "${normalized}"`)
    } else if (allowedPrefixes && !allowedPrefixes.some((prefix) => normalized.startsWith(prefix))) {
      violations.push(`agent "${agentId}" may only change ${allowedPrefixes.join(', ')}, not "${normalized}"`)
    }
  }

  return {
    allowed: violations.length === 0,
    violations,
  }
}
