package sdlc.governance

import rego.v1

# Deny autonomous execution when global kill switch is paused.
default allow_agent_run := false

allow_agent_run if {
  input.global_autonomy_enabled == true
  input.trusted_initiator_role == true
  input.loops_used < input.loop_budget
  input.tokens_used < input.token_budget
  not requires_human_approval
}

# Risk tiers (Slide 1 & 5): T0/T1 can proceed autonomously once checks pass;
# T2 (e.g., DB migration, auth, payment logic, multi-service impact) requires human approval.
requires_human_approval if {
  input.risk_tier == "T2"
  not input.human_approved
}

# False positives (Slide 4): Agents may PROPOSE; only a human security owner can ACCEPT.
default allow_accept_false_positive := false

allow_accept_false_positive if {
  input.actor_type == "human"
  input.actor_role == "security_owner"
  input.justification != ""
}

# Escalate to Blocked/Needs Attention when loop or token budget is exhausted or approaching limit.
escalate_ticket contains reason if {
  input.loops_used >= input.loop_budget
  reason := "loop_budget_exhausted"
}

escalate_ticket contains reason if {
  input.tokens_used >= input.token_budget
  reason := "token_budget_exhausted"
}

escalate_ticket contains reason if {
  input.risk_tier == "T2"
  not input.human_approved
  reason := "tier2_human_approval_required"
}
