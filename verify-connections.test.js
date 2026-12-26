'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const verify = require('./verify-connections')
const env = {GEMINI_MODEL:'example', GEMINI_API_KEY:'fake-secret'}
for (const [name, body, expected] of [['valid', JSON.stringify({data:[{id:'example'}]}), 0], ['malformed', 'fake-secret {', 1], ['oversized', JSON.stringify({data:[{id:'example', padding:'x'.repeat(4194305)}]}), 1], ['missing model', JSON.stringify({data:[{id:'other'}]}), 1]]) {
    test('connection catalog: '+name, async () => {
        const logs = []
        const failures = await verify(env, async (url, options) => {assert.equal(options.redirect, 'error'); return new Response(body)}, line => logs.push(line))
        assert.equal(failures, expected)
        assert.equal(logs.join(' ').includes('fake-secret'), false)
    })
}