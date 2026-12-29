import fs from 'node:fs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { describe, it } from 'node:test'
import {
  evaluateAgentBoundary,
  evaluateAgentRun,
  evaluateFalsePositiveDecision,
} from '../../src/lib/policyEvaluator.js'

describe('OPA governance policy mirror', () => {
  it('denies agent runs when global kill switch is paused or budget exhausted', () => {
    const base = {
      globalAutonomyEnabled: true,
      trustedInitiatorRole: true,
      loopsUsed: 2,
      loopBudget: 5,
      tokensUsed: 100_000,
      tokenBudget: 500_000,
      riskTier: 'T1',
      humanApproved: false,
    }

    assert.equal(evaluateAgentRun(base).allowed, true)
    assert.equal(evaluateAgentRun({ ...base, globalAutonomyEnabled: false }).allowed, false)
    assert.equal(evaluateAgentRun({ ...base, loopsUsed: 5 }).allowed, false)
    assert.equal(evaluateAgentRun({ ...base, riskTier: 'T2' }).allowed, false)
    assert.equal(evaluateAgentRun({ ...base, riskTier: 'T2', humanApproved: true }).allowed, true)
  })

  it('allows only a human security owner with justification to accept false positives', () => {
    assert.equal(
      evaluateFalsePositiveDecision({
        type: 'agent',
        role: 'security_owner',
        justification: 'not exploitable',
      }).allowed,
      false,
    )
    assert.equal(
      evaluateFalsePositiveDecision({
        type: 'human',
        role: 'developer',
        justification: 'looks fine',
      }).allowed,
      false,
    )
    assert.equal(
      evaluateFalsePositiveDecision({
        type: 'human',
        role: 'security_owner',
        justification: 'Test fixture uses synthetic placeholder string only',
      }).allowed,
      true,
    )
  })

  it('blocks agents from pushing to main or modifying protected CI/policy paths', () => {
    const badPath = evaluateAgentBoundary({
      actorType: 'agent',
      agentId: 'coder',
      targetBranch: 'agent/feat/pay-431',
      changedFiles: ['src/App.jsx', '.github/workflows/pr-checks.yml'],
    })
    assert.equal(badPath.allowed, false)
    assert.equal(badPath.violations.length, 1)

    const badBranch = evaluateAgentBoundary({
      actorType: 'agent',
      agentId: 'coder',
      targetBranch: 'main',
      changedFiles: ['src/App.jsx'],
    })
    assert.equal(badBranch.allowed, false)

    const allowed = evaluateAgentBoundary({
      actorType: 'agent',
      agentId: 'coder',
      targetBranch: 'agent/feat/pay-431',
      changedFiles: ['src/App.jsx'],
    })
    assert.equal(allowed.allowed, true)
  })

  it('protects the same paths in the app and in the OPA policy', () => {
    const list = (file, pattern) =>
      [...fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').match(pattern)[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1])
    const app = list('src/lib/policyEvaluator.js', /PROTECTED_PREFIXES = \[([^\]]+)\]/)
    const opa = list('policy/agent_boundaries.rego', /protected_prefixes := \[([^\]]+)\]/)
    assert.deepEqual(app, opa)
    for (const file of ['CLAUDE.md', 'agents/coder.yaml', '.github/workflows/claude-coder.yml']) {
      const result = evaluateAgentBoundary({ actorType: 'agent', agentId: 'coder', changedFiles: [file] })
      assert.equal(result.allowed, false, file)
    }
  })

  it('keeps the AI coder inside the website folder', () => {
    const check = (branch, files) =>
      spawnSync(process.execPath, ['scripts/verify-agent-boundary.mjs', branch], { input: files.join('\0') }).status
    assert.equal(check('agent/feat/issue-1', ['website/index.html', 'website/styles.css']), 0)
    assert.equal(check('agent/feat/issue-1', ['website/index.html', 'src/App.jsx']), 1)
    assert.equal(check('agent/feat/issue-1', ['website-copy/index.html']), 1)
    assert.equal(check('agent/feat/issue-1', ['website/netlify.toml']), 1)
    assert.equal(check('agent/release/abc', ['deploy/k8s/rollout.yaml']), 0)
  })
})
