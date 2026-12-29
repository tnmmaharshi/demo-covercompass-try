import fs from 'node:fs'
import { evaluateAgentBoundary } from '../src/lib/policyEvaluator.js'

// Usage: git diff --name-only --no-renames -z <base>...<head> | node scripts/verify-agent-boundary.mjs <branch>
const branch = process.argv[2]
const changedFiles = fs.readFileSync(0, 'utf8').split('\0').filter(Boolean)

if (!branch || changedFiles.length === 0) {
  console.error('Expected a branch name and a list of changed files.')
  process.exit(1)
}

const { allowed, violations } = evaluateAgentBoundary({
  actorType: 'agent',
  agentId: branch,
  changedFiles,
  // Branches made by the AI coder may only change the website.
  allowedPrefixes: branch.startsWith('agent/feat/') ? ['website/'] : undefined,
})

if (!allowed) {
  console.error('Agent boundary check failed:')
  for (const violation of violations) console.error(`  - ${violation}`)
  process.exit(1)
}
console.log(`OK: ${changedFiles.length} file(s) changed by ${branch}; all allowed.`)
