import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'playwright-report', 'test-results'])
const SKIP_FILES = new Set(['package-lock.json'])
const ALLOWLIST_PATHS = [path.normalize('tests/unit/inputGuard.test.mjs')]

// Lightweight local fallback for Stage 1 when the gitleaks binary is not installed.
// Matches high-signal credential prefixes without printing any matched value.
const RULES = [
  { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b/ },
  { name: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  {
    name: 'Hardcoded Bearer Literal',
    regex: /authorization\s*[:=]\s*["']bearer\s+[a-z0-9._-]{20,}["']/i,
  },
]

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(fullPath, results)
    } else if (entry.isFile() && !SKIP_FILES.has(entry.name)) {
      results.push(fullPath)
    }
  }
  return results
}

function main() {
  const files = walk(ROOT)
  const findings = []

  for (const file of files) {
    const rel = path.relative(ROOT, file)
    if (ALLOWLIST_PATHS.some((allowed) => rel === allowed)) continue
    if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(rel)) continue

    const content = fs.readFileSync(file, 'utf8')
    const lines = content.split(/\r?\n/)

    lines.forEach((line, idx) => {
      for (const rule of RULES) {
        if (rule.regex.test(line)) {
          findings.push(`${rel}:${idx + 1}: potential secret (${rule.name})`)
        }
      }
    })
  }

  if (findings.length > 0) {
    console.error('Local secret check failed:')
    for (const f of findings) {
      console.error(`  - ${f}`)
    }
    process.exit(1)
  }

  console.log(`OK: Scanned ${files.length} file(s); no obvious hardcoded secrets found.`)
}

main()
