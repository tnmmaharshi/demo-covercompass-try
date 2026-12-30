// Free models, best first. All are on https://openrouter.ai/collections/free-models
export const FREE_MODELS = [
  'z-ai/glm-5.3:free',
  'prime-intellect/intellect-4:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'recursive/flint-v1.1:free',
]

// Busy models usually answer again within minutes. Pauses before the second and third round.
const PAUSES = [60_000, 180_000]

const SECRET = 'the GitHub secret OPENROUTER_API_KEY'
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Comments and logs are public, so account ids are removed.
const describeError = (error = {}) =>
  `${error.message ?? 'no details'} ${error.metadata?.raw ?? ''}`
    .replace(/\b(user|org)_\w+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 250)

/**
 * Sends the conversation to the first free model that answers. Models that are only busy are tried
 * again after a pause. Throws an error that says what to fix.
 */
export async function askFreeModel({ key, preferred, messages, fetch = globalThis.fetch, pause = wait, log = () => {} }) {
  if (!key) throw new Error(`${SECRET} is missing. Create a key at https://openrouter.ai/settings/keys and add it.`)
  if (!/^sk-or-\S+$/.test(key)) {
    throw new Error(`${SECRET} is not an OpenRouter key. It must start with "sk-or-" and have no spaces or extra lines.`)
  }

  const models = [...new Set([preferred, ...FREE_MODELS].filter(Boolean))]
  const problems = new Map()
  let waiting = models
  for (let round = 0; round <= PAUSES.length && waiting.length > 0; round++) {
    if (round > 0) await pause(PAUSES[round - 1])
    const busy = []
    for (const model of waiting) {
      let status
      let problem
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          signal: AbortSignal.timeout(240_000),
          body: JSON.stringify({ model, messages, max_tokens: 32_000, reasoning: { effort: 'high' } }),
        })
        const body = await response.json().catch(() => ({}))
        const choice = body.choices?.[0]
        const error = body.error ?? choice?.error
        status = response.ok ? error?.code : response.status
        if (response.ok && !error && choice?.finish_reason === 'length') problem = 'the answer was too long'
        else if (response.ok && !error && choice?.message?.content) return { model, text: choice.message.content }
        else problem = response.ok && !error ? 'empty answer' : `${status} ${describeError(error)}`
      } catch (error) {
        problem = error.name === 'TimeoutError' ? 'no answer in time' : error.message
      }
      log(`${model}: ${problem}`)
      if (status === 401) throw new Error(`OpenRouter rejected ${SECRET} (${problem}). Create a new key and update the secret.`)
      if (/free-models-per-day/i.test(problem)) {
        throw new Error("Today's free OpenRouter requests are used up. Try again after midnight UTC.")
      }
      problems.set(model, `${model}: ${problem}`)
      if (status === 429 || status >= 500) busy.push(model)
    }
    waiting = busy
    // A privacy setting blocks every model until a person changes it, so another round is wasted.
    if ([...problems.values()].every((problem) => /data policy|privacy/i.test(problem))) {
      throw new Error('OpenRouter blocks free models for this account. Allow them at https://openrouter.ai/settings/privacy.')
    }
  }
  throw new Error(`No free model answered; they may be busy. Try again later. (${[...problems.values()].join(' | ')})`)
}
