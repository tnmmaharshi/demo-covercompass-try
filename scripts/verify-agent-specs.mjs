import fs from 'node:fs'
import path from 'node:path'

const AGENTS_DIR = path.resolve(process.cwd(), 'agents')
const EXPECTED_AGENTS = [
  'refiner',
  'architect',
  'test-author',
  'coder',
  'reviewer',
  'security-fixer',
  'triage',
  'qa-e2e',
  'release',
  'sre-observer',
]

const FORBIDDEN_WRITE_PREFIXES = [
  '.github',
  'policy',
  '.semgrep',
  '.gitleaks.toml',
  '.coderabbit.yaml',
  'sonar-project.properties',
  'deploy/k8s/admission-policy.yaml',
  'scripts/verify-',
]

const FORBIDDEN_SECRET_PATTERNS = [
  /AWS_SECRET/i,
  /CLOUD_ADMIN/i,
  /PROD_DEPLOY_KEY/i,
  /KUBECONFIG_ADMIN/i,
  /LONG_LIVED/i,
]

function parseSimpleYamlLists(content) {
  const sections = {}
  let currentKey = null

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '')
    if (!line.trim()) continue

    const keyMatch = line.match(/^([a-z_]+):\s*(.*)$/)
    if (keyMatch) {
      currentKey = keyMatch[1]
      const value = keyMatch[2].trim()
      if (value === '[]') {
        sections[currentKey] = []
      } else if (value) {
        sections[currentKey] = value.replace(/^['"]|['"]$/g, '')
      } else {
        sections[currentKey] = []
      }
      continue
    }

    const itemMatch = line.match(/^\s+-\s+(.+)$/)
    if (itemMatch && currentKey && Array.isArray(sections[currentKey])) {
      sections[currentKey].push(itemMatch[1].trim().replace(/^['"]|['"]$/g, ''))
    }
  }

  return sections
}

function main() {
  if (!fs.existsSync(AGENTS_DIR)) {
    console.error('Missing agents/ directory.')
    process.exit(1)
  }

  const violations = []
  const seen = new Set()

  for (const expectedId of EXPECTED_AGENTS) {
    const file = `${expectedId}.yaml`
    const fullPath = path.join(AGENTS_DIR, file)
    if (!fs.existsSync(fullPath)) {
      violations.push(`Missing required agent manifest: agents/${file}`)
      continue
    }

    seen.add(expectedId)
    const content = fs.readFileSync(fullPath, 'utf8')
    const spec = parseSimpleYamlLists(content)

    for (const field of ['id', 'name', 'purpose', 'sandbox_mode', 'loop_budget']) {
      if (!spec[field]) {
        violations.push(`agents/${file}: missing required field "${field}"`)
      }
    }

    if (spec.id !== expectedId) {
      violations.push(`agents/${file}: id "${spec.id}" does not match filename "${expectedId}"`)
    }

    if (!Array.isArray(spec.tool_allowlist) || spec.tool_allowlist.length === 0) {
      violations.push(`agents/${file}: must declare a non-empty tool_allowlist`)
    }

    if (spec.can_modify_checks !== 'false') {
      violations.push(`agents/${file}: can_modify_checks must be explicitly false`)
    }

    if (spec.can_accept_false_positives !== 'false') {
      violations.push(`agents/${file}: can_accept_false_positives must be explicitly false`)
    }

    if (Array.isArray(spec.write_paths)) {
      for (const writePath of spec.write_paths) {
        const normalized = writePath.replace(/^\.?\//, '')
        for (const forbidden of FORBIDDEN_WRITE_PREFIXES) {
          if (normalized.startsWith(forbidden) || normalized === '**' || normalized === '*') {
            violations.push(
              `agents/${file}: forbidden overly broad or protected write_path "${writePath}"`,
            )
          }
        }
      }
    }

    if (Array.isArray(spec.allowed_secrets)) {
      for (const secretName of spec.allowed_secrets) {
        for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
          if (pattern.test(secretName)) {
            violations.push(`agents/${file}: forbidden secret "${secretName}"`)
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error('Agent specification validation failed:')
    for (const v of violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }

  console.log(`OK: Verified all ${seen.size} specialized agent manifests satisfy least-privilege rules.`)
}

main()
