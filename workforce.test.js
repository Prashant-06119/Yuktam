'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const W = require('./workforce')
const valid = ({ role }) => Object.fromEntries(role.fields.map(key => [key, role.id + ': ' + key]))
test('catalog has twelve distinct roles in dependency order', () => { const ids = W.roles.map(role => role.id); assert.equal(ids.length, 12); assert.equal(new Set(ids).size, 12); W.roles.forEach((role, i) => { assert.ok(Object.isFrozen(role)); role.depends.forEach(id => assert.ok(ids.indexOf(id) >= 0 && ids.indexOf(id) < i)) }) })
test('runs dependencies and stops for approval', async () => {
    const run = W.create('A test plan')
    const calls = []
    const ask = async request => { assert.deepEqual(Object.keys(request.dependencies), request.role.depends); for (const id of request.role.depends) assert.deepEqual(request.dependencies[id], run.outputs[id]); calls.push(request.role.id); return valid(request) }
    for (let i = 0; i < 5; i++) await W.advance(run, ask)
    assert.equal(run.status, 'review')
    await W.advance(run, ask)
    assert.equal(calls.length, 5)
    W.approve(run)
    while (run.status === 'running') await W.advance(run, ask)
    assert.equal(run.status, 'complete')
    assert.deepEqual(calls, W.roles.map(role => role.id))
    assert.equal(Object.keys(run.outputs).length, 12)
})
test('invalid outputs get one retry and can be retried later', async () => {
    const run = W.create('Test')
    let attempts = 0
    const corrections = []
    await W.advance(run, async request => { corrections.push(request.correction); attempts++; return attempts === 1 ? {} : valid(request) })
    assert.equal(attempts, 2)
    assert.equal(corrections[0], '')
    assert.ok(corrections[1])
    assert.ok(run.outputs.ceo)
    await W.advance(run, async () => ({}))
    assert.equal(run.status, 'failed')
    assert.equal(run.error, 'Invalid role output')
    assert.equal(run.outputs.market, undefined)
    W.retry(run)
    await W.advance(run, async request => valid(request))
    assert.ok(run.outputs.market)
})
test('cancellation discards in-flight results and rejects overlap', async () => {
    const run = W.create('Test')
    let finish
    const pending = W.advance(run, request => new Promise(resolve => { finish = () => resolve(valid(request)) }))
    await assert.rejects(W.advance(run, async request => valid(request)), /already running/)
    W.cancel(run)
    finish()
    await pending
    assert.equal(run.status, 'cancelled')
    assert.deepEqual(run.outputs, {})

})
test('malformed output and impossible states fail closed', () => {
    const role = W.roles[0]
    const good = valid({ role })
    assert.throws(() => W.check(role, { ...good, extra: 'x' }), /Invalid role output/)
    assert.throws(() => W.check(role, { ...good, Objective: ' '.repeat(2001) }), /Invalid role output/)
    const missing = W.create('Test')
    missing.outputs.market = valid({ role: W.roles[1] })
    assert.throws(() => W.validate(missing), /Missing dependency/)
    const gated = W.create('Test')
    for (const item of W.roles.slice(0, 6)) gated.outputs[item.id] = valid({ role: item })
    assert.throws(() => W.validate(gated), /Approval required/)
    assert.throws(() => W.approve(W.create('Test')), /No review pending/)

})
test('model errors do not enter persisted state', async () => { const run = W.create('Test'); await W.advance(run, async () => { throw Error('fake-secret') }); assert.equal(run.status, 'failed'); assert.equal(run.error, 'Model request failed'); assert.ok(!JSON.stringify(run).includes('fake-secret')) })
test('dependency snapshots are detached', async () => { const run = W.create('Test'); await W.advance(run, async request => valid(request)); const before = structuredClone(run.outputs.ceo); await W.advance(run, async request => { request.dependencies.ceo.Objective = 'changed'; return valid(request) }); assert.deepEqual(run.outputs.ceo, before) })
