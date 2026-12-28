import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

const ROLLOUT = 'deploy/k8s/rollout.yaml'

/** Replaces the digest of exactly one image reference, leaving sidecar images alone. */
export function bumpDigest(manifest, imageName, digest) {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) throw new Error(`Invalid image digest: ${digest}`)
  const prefix = `image: ${imageName}@`
  const lines = manifest.split('\n')
  const matches = lines.filter((line) => line.trim().startsWith(prefix))
  if (matches.length !== 1) {
    throw new Error(`Expected one "${prefix}" line in ${ROLLOUT}, found ${matches.length}`)
  }
  return lines
    .map((line) => (line === matches[0] ? line.replace(/@.*$/, `@${digest}`) : line))
    .join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [imageName, digest] = process.argv.slice(2)
  fs.writeFileSync(ROLLOUT, bumpDigest(fs.readFileSync(ROLLOUT, 'utf8'), imageName, digest))
  console.log(`OK: ${ROLLOUT} now deploys ${imageName}@${digest}`)
}
