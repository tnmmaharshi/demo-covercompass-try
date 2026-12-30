import assert from 'node:assert/strict'
import fs from 'node:fs'
import { describe, it } from 'node:test'

const SITE = new URL('../../website/', import.meta.url)
const pages = fs
  .readdirSync(SITE)
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({ file, html: fs.readFileSync(new URL(file, SITE), 'utf8') }))

describe('website', () => {
  it('has the home and not-found pages Netlify needs', () => {
    const files = pages.map((page) => page.file)
    assert.ok(files.includes('index.html'))
    assert.ok(files.includes('404.html'))
  })

  it('publishes only the website folder', () => {
    const config = fs.readFileSync(new URL('../netlify.toml', SITE), 'utf8')
    assert.match(config, /^ *publish = "website"$/m)
    assert.doesNotMatch(config, /^ *base =/m)
  })

  it('forwards the hidden developer address to the dashboard, and links to it nowhere', () => {
    const config = fs.readFileSync(new URL('../netlify.toml', SITE), 'utf8')
    const dashboard = config.match(/from = "\/developer"\n +to = "(https:\/\/[\w.-]+)\/"/)[1]
    assert.notEqual(new URL(dashboard).host, 'slow-puncture-cycles-demo.netlify.app', 'must be a separate site')
    assert.ok(config.includes(`frame-ancestors ${dashboard} `))
    for (const { file, html } of pages) assert.doesNotMatch(html, /\/developer|slow-puncture-cycles-dashboard/, file)
  })

  it('gives every page a language, title, description and one main heading', () => {
    for (const { file, html } of pages) {
      assert.match(html, /<html lang="\w+/, file)
      assert.match(html, /<title>[^<]+<\/title>/, file)
      assert.match(html, /<meta name="description" content="[^"]+"/, file)
      assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${file} needs exactly one h1`)
    }
  })

  it('links only to pages, sections and files that exist', () => {
    for (const { file, html } of pages) {
      for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
        if (/^(https?:|mailto:|tel:)/.test(link)) continue
        const url = new URL(link, `http://site/${file}`)
        const target = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
        assert.ok(fs.existsSync(new URL(target, SITE)), `${file} links to missing ${link}`)
        if (url.hash && target.endsWith('.html')) {
          const html = fs.readFileSync(new URL(target, SITE), 'utf8')
          assert.ok(html.includes(`id="${url.hash.slice(1)}"`), `${file} links to missing section ${link}`)
        }
      }
    }
  })

  it('shows the same navigation on every page', () => {
    const nav = (html) => html.match(/<nav[\s\S]*?<\/nav>/)?.[0].replace(' aria-current="page"', '')
    for (const { file, html } of pages) assert.equal(nav(html), nav(pages[0].html), file)
  })

  it('uses nothing that the security headers block', () => {
    for (const { file, html } of pages) {
      assert.doesNotMatch(html, /<script(?![^>]*\ssrc="\/)/, `${file}: scripts must be files in website/`)
      assert.doesNotMatch(html, /<style|\sstyle=|\son\w+=/, `${file}: no inline styles or event handlers`)
      assert.doesNotMatch(html, /<(?:script|img|link)[^>]*\s(?:src|href)="(?:https?:)?\/\//, `${file}: no files from other sites`)
    }
  })
})
