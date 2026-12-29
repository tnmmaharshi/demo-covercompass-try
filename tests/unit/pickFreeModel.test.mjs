import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { FREE_MODELS, pickFreeModel } from '../../scripts/pick-free-model.mjs'

const key = 'sk-or-test'
const reply = (status, message) => new Response(JSON.stringify(message ? { error: { message } } : {}), { status })
// answers: status and message for each model in turn; the key check always passes unless keyStatus is set.
const fakeFetch = (answers, keyStatus = 200) => {
  const queue = [...answers]
  return async (url) => (url.endsWith('/key') ? reply(keyStatus, keyStatus === 200 ? '' : 'User not found.') : reply(...queue.shift()))
}

describe('free model picker', () => {
  it('uses only free models', () => {
    for (const model of FREE_MODELS) assert.match(model, /:free$/)
  })

  it('takes the first model that answers', async () => {
    assert.equal(await pickFreeModel({ key, fetch: fakeFetch([[429, 'busy'], [200]]) }), FREE_MODELS[1])
  })

  it('tries the preferred model first', async () => {
    assert.equal(await pickFreeModel({ key, preferred: 'a/b:free', fetch: fakeFetch([[200]]) }), 'a/b:free')
  })

  it('explains a missing, malformed or rejected key without showing it', async () => {
    await assert.rejects(pickFreeModel({ key: '' }), /is missing/)
    await assert.rejects(pickFreeModel({ key: 'wrong-value' }), (e) => /not an OpenRouter key/.test(e.message) && !e.message.includes('wrong-value'))
    await assert.rejects(pickFreeModel({ key: `${key}\n` }), /extra lines/)
    await assert.rejects(pickFreeModel({ key, fetch: fakeFetch([], 401) }), /rejected.*User not found/)
  })

  it('explains the daily limit, privacy settings and busy models', async () => {
    const all = (status, message) => fakeFetch(FREE_MODELS.map(() => [status, message]))
    await assert.rejects(pickFreeModel({ key, fetch: fakeFetch([[429, 'Rate limit exceeded: free-models-per-day']]) }), /used up/)
    await assert.rejects(pickFreeModel({ key, fetch: all(404, 'No endpoints found matching your data policy') }), /settings\/privacy/)
    await assert.rejects(pickFreeModel({ key, fetch: all(429, 'busy for user_abc123') }), (e) => /Try again later/.test(e.message) && !e.message.includes('abc123'))
  })
})
