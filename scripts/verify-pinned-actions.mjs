import fs from 'node:fs'
import path from 'node:path'

const WORKFLOWS_DIR = path.resolve(process.cwd(), '.github/workflows')
const SHA_PATTERN = /^[0-9a-f]{40}$/

function main() {
  if (!fs.existsSync(WORKFLOWS_DIR)) {
    console.error('Missing .github/workflows directory.')
    process.exit(1)
  }

  const files = fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((file) => file.endsWith('.yml') || file.endsWith('.yaml'))
    .sort()

  if (files.length === 0) {
    console.error('No workflow files found in .github/workflows.')
    process.exit(1)
  }

  const violations = []
  let checkedActions = 0

  for (const file of files) {
    const fullPath = path.join(WORKFLOWS_DIR, file)
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)

    lines.forEach((line, index) => {
      const trimmed = line.trim()
      if (trimmed.startsWith('#')) return

      if (/\bpull_request_target\b/.test(trimmed)) {
        violations.push(`${file}:${index + 1}: forbidden pull_request_target trigger`)
      }

      const usesMatch = trimmed.match(/^(?:-\s+)?uses:\s*([^\s#]+)/)
      if (!usesMatch) return

      const ref = usesMatch[1].replace(/^['"]|['"]$/g, '')
      // Local actions (./...) are allowed without a commit SHA
      if (ref.startsWith('./')) return

      checkedActions += 1
      const atIndex = ref.lastIndexOf('@')
      if (atIndex === -1) {
        violations.push(`${file}:${index + 1}: action "${ref}" is missing @<40-char-sha>`)
        return
      }

      const target = ref.slice(atIndex + 1)
      if (!SHA_PATTERN.test(target)) {
        violations.push(
          `${file}:${index + 1}: action "${ref}" is not pinned to a full 40-char commit SHA`,
        )
      }
    })
  }

  if (violations.length > 0) {
    console.error('Workflow security check failed:')
    for (const v of violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }

  console.log(
    `OK: Verified ${checkedActions} external action reference(s) across ${files.length} workflow file(s) are pinned to 40-char commit SHAs.`,
  )
}

main()
