'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { generate } = require('./server')

test('records only safe HTTP status on provider failure', async t => {
      t.mock.method(globalThis, 'fetch', async () => new Response('private provider details', { status: 429 }))
        const run = { usage: [], brief: { notes: '' } }
        const cfg = { url: 'https://example.invalid/v1/chat/completions', model: 'fixture', provider: 'GEMINI', key: 'fake-secret', timeout: 1000 }
        await assert.rejects(generate(0, {}, run, cfg, new AbortController().signal), /Provider HTTP 429/)
        assert.equal(run.usage[0].httpStatus, 429)
        assert.doesNotMatch(JSON.stringify(run.usage), /fake-secret|private provider details/)
})
