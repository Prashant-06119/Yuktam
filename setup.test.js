'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { Readable } = require('node:stream')
const { models } = require('./setup')

test('model list uses bounded mocked responses without logging keys', async () => {
    const logs = []; let seen
    const request = async (url, options) => {
        seen = { url, options }
        return { ok: true, body: Readable.from([Buffer.from(JSON.stringify({ data: [{ id: 'vendor/model-1' }, { id: 'bad id' }, { id: 42 }] }))]) }
    }
    await models({ environment: { FAKE_API_KEY: 'fake-secret' }, providers: [['FAKE', 'https://example.invalid']], request, log: (...args) => logs.push(args.join(' ')) })
    assert.equal(seen.url, 'https://example.invalid/models')
    assert.equal(seen.options.redirect, 'error')
    assert.ok(seen.options.signal instanceof AbortSignal)
    assert.equal(seen.options.headers.Authorization, 'Bearer fake-secret')
    assert.match(logs.join(' '), /vendor\/model-1/)
    assert.doesNotMatch(logs.join(' '), /bad id|fake-secret/)

})

test('malformed and oversized catalogs fall back without logging keys', async () => {
    const bodies = [Buffer.from('{'), Buffer.from(JSON.stringify({ data: [{ id: 'should-not-log' }], pad: 'x'.repeat(4194304) }))]
    for (const body of bodies) {
        const logs = []
        await models({ environment: { FAKE_API_KEY: 'fake-secret' }, providers: [['FAKE', 'https://example.invalid']], request: async () => ({ ok: true, body: Readable.from([body]) }), log: (...args) => logs.push(args.join(' ')) })
        assert.match(logs.join(' '), /Check the provider dashboard/)
        assert.doesNotMatch(logs.join(' '), /fake-secret|should-not-log/)
    }

})

test('unconfigured providers are skipped and HTTP errors are reported', async () => {
    const logs = []; let calls = 0
    const request = async () => { calls++; return { ok: false, status: 401 } }
    await models({ environment: {}, providers: [['FAKE', 'https://example.invalid']], request, log: (...args) => logs.push(args.join(' ')) })
    assert.equal(calls, 0)
    assert.match(logs.join(' '), /Fill a provider API key/)
    logs.length = 0
    await models({ environment: { FAKE_API_KEY: 'fake-secret' }, providers: [['FAKE', 'https://example.invalid']], request, log: (...args) => logs.push(args.join(' ')) })
    assert.equal(calls, 1)
    assert.match(logs.join(' '), /HTTP 401/)
    assert.doesNotMatch(logs.join(' '), /fake-secret/)
})
