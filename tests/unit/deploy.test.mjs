import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'
import { bumpDigest } from '../../scripts/bump-image-digest.mjs'

const read = (file) => fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
const IMAGE = 'ghcr.io/tnmmaharshi/demo-covercompass-try'

describe('deployment config', () => {
  it('bumps only the app image and rejects bad input', () => {
    const manifest = read('deploy/k8s/rollout.yaml')
    const digest = `sha256:${'a'.repeat(64)}`
    const bumped = bumpDigest(manifest, IMAGE, digest)
    const changed = bumped.split('\n').filter((line, i) => line !== manifest.split('\n')[i])
    assert.deepEqual(changed, [`          image: ${IMAGE}@${digest}`])

    assert.throws(() => bumpDigest(manifest, IMAGE, 'latest'), /Invalid image digest/)
    assert.throws(() => bumpDigest(manifest, 'ghcr.io/other/app', digest), /found 0/)
  })

  it('runs the same smoke test in the canary as in the preview environment', () => {
    const embedded = read('deploy/k8s/smoke-script.yaml').split('  smoke.js: |\n')[1]
    assert.equal(embedded.replace(/^ {4}/gm, ''), read('perf/smoke.js'))
  })

  it('publishes the dashboard to the same Netlify site from GitHub as by hand', () => {
    const site = /--site ([\w-]+)/
    const workflow = read('.github/workflows/dashboard-deploy.yml')
    assert.equal(workflow.match(site)[1], read('package.json').match(site)[1])
    assert.doesNotMatch(workflow, /pull_request/)
  })

  it('logs requests in the format the metrics exporter parses', () => {
    const logged = read('nginx.conf').match(/log_format metrics '(.+)';/)[1]
    const parsed = read('deploy/k8s/metrics-config.yaml').match(/format: "(.+)"/)[1]
    assert.equal(parsed, logged)
  })
})
