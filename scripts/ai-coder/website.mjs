import fs from 'node:fs'
import path from 'node:path'

const TEXT_FILE = /\.(html|css|js|svg)$/
// Plain names only: no "..", no hidden files, and no Netlify settings such as _redirects or netlify.toml.
const SAFE_PATH = /^website\/(?:[a-z0-9][\w-]*\/)*[a-z0-9][\w.-]*\.(?:html|css|js|svg)$/i
const MAX_BYTES = 200_000

export function readWebsite(root = '.') {
  return fs
    .readdirSync(path.join(root, 'website'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && TEXT_FILE.test(entry.name))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort()
    .map((file) => ({ file, content: fs.readFileSync(path.join(root, file), 'utf8') }))
}

export const formatFiles = (files) =>
  files.map(({ file, content }) => `<file path="${file}">\n${content.trimEnd()}\n</file>`).join('\n\n')

/** Reads the model's answer. Throws an error the model can act on when the answer is unusable. */
export function parseAnswer(text) {
  const block = /<file path="([^"]*)">\r?\n?([\s\S]*?)<\/file>/g
  // Pages may contain <summary> too, so it is only looked for outside the files.
  const outside = text.replace(block, '')
  const question = outside.match(/<question>([\s\S]*?)<\/question>/)?.[1].trim()
  const files = [...text.matchAll(block)].map(([, file, content]) => ({
    file,
    content: `${content.trimEnd()}\n`,
  }))
  if (files.length === 0) {
    if (question) return { question, files }
    throw new Error('The answer has no <file path="website/..."> block.')
  }
  for (const { file, content } of files) {
    if (!SAFE_PATH.test(file)) throw new Error(`"${file}" is not allowed. Only .html, .css, .js and .svg files in website/ can change.`)
    if (content.length < 2 || content.length > MAX_BYTES) throw new Error(`${file} is empty or too large.`)
  }
  return { files, summary: outside.match(/<summary>([\s\S]*?)<\/summary>/)?.[1].trim() || 'Website updated.' }
}

export function writeFiles(files, root = '.') {
  for (const { file, content } of files) {
    const target = path.join(root, file)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
}
