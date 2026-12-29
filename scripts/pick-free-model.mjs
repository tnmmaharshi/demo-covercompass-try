import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

// Free models that support tools, best first. All are on https://openrouter.ai/collections/free-models
export const FREE_MODELS = [
  'z-ai/glm-5.3:free',
  'prime-intellect/intellect-4:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'recursive/flint-v1.1:free',
  'google/gemma-4-31b-it:free',
]

const API = 'https://openrouter.ai/api/v1'
const SECRET = 'the GitHub secret OPENROUTER_API_KEY'

async function readError(response) {
  const body = await response.json().catch(() => ({}))
  const { message = 'no details', metadata } = body.error ?? {}
  // Logs are public, so account ids are removed.
  return `${message} ${metadata?.raw ?? ''}`.replace(/\b(user|org)_\w+/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 300)
}

/**
 * Checks the key, then returns the first model that answers.
 * Throws an error that says what to fix.
 */
export async function pickFreeModel({ key, preferred, fetch = globalThis.fetch, log = () => {} }) {
  if (!key) throw new Error(`${SECRET} is missing. Create a key at https://openrouter.ai/settings/keys and add it.`)
  if (!/^sk-or-\S+$/.test(key)) {
    throw new Error(`${SECRET} is not an OpenRouter key. It must start with "sk-or-" and have no spaces or extra lines.`)
  }

  const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json' }
  const check = await fetch(`${API}/key`, { headers, signal: AbortSignal.timeout(20_000) })
  if (check.status === 401 || check.status === 403) {
    throw new Error(`OpenRouter rejected ${SECRET} (${await readError(check)}) Create a new key and update the secret.`)
  }

  const models = [...new Set([preferred, ...FREE_MODELS].filter(Boolean))]
  const problems = []
  for (const model of models) {
    let problem
    try {
      const response = await fetch(`${API}/messages`, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          model,
          max_tokens: 64,
          messages: [{ role: 'user', content: 'Reply with OK.' }],
          tools: [{ name: 'noop', description: 'Does nothing.', input_schema: { type: 'object', properties: {} } }],
        }),
      })
      if (response.ok) return model
      problem = `${response.status} ${await readError(response)}`
    } catch (error) {
      problem = error.name === 'TimeoutError' ? 'no answer within 45 seconds' : error.message
    }
    log(`${model}: ${problem}`)
    if (/free-models-per-day/i.test(problem)) {
      throw new Error(`Today's free OpenRouter requests are used up. Try again after midnight UTC. (${problem})`)
    }
    problems.push(`${model}: ${problem}`)
  }

  const hint = problems.some((problem) => /data policy|privacy/i.test(problem))
    ? 'Allow free models at https://openrouter.ai/settings/privacy.'
    : 'They may be busy. Try again later.'
  throw new Error(`No free model answered. ${hint} (${problems.join(' | ')})`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const model = await pickFreeModel({
      key: process.env.OPENROUTER_API_KEY,
      preferred: process.env.AI_MODEL,
      log: console.log,
    })
    console.log(`Using ${model}.`)
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `model=${model}\n`)
  } catch (error) {
    console.log(`::error title=AI coder cannot start::${error.message}`)
    process.exit(1)
  }
}
