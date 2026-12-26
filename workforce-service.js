'use strict'
const W = require('./workforce')
const {makeAdapter} = require('./workforce-model')
function problem(message, status = 409) { const error = Error(message); error.publicMessage = message; error.status = status; throw error }
function createService({routes, active, askFactory = options => makeAdapter(routes, options)}) {
    const states = new Map()
    const get = owner => states.has(owner) ? structuredClone(states.get(owner)) : null
    function launch(owner, run) { const controller = new AbortController(); const job = {r: run, controller, workforce: true}; active.set(owner, job); void (async () => { try { const ask = askFactory({signal: controller.signal, maxCalls: 36 - run.calls, onCall: () => {run.calls++}}); while (run.status === 'running') await W.advance(run, ask) } catch { if (run.status === 'running') {run.status = 'failed'; run.error = 'Workflow failed'} } finally { if (active.get(owner) === job) active.delete(owner) } })() }
    function start(owner, brief) { if (!routes.length) problem('Configure a provider and model first', 400); if (active.has(owner) || active.size >= 8) problem('Another run is active'); if (typeof brief !== 'string' || !brief.trim() || brief.length > 8000) problem('Enter a brief under 8000 characters', 400); const run = W.create(brief); run.calls = 0; states.set(owner, run); launch(owner, run); return get(owner) }
    function act(owner, action) { const run = states.get(owner); if (!run) problem('No workforce run', 404); const job = active.get(owner); if (action === 'cancel') { if (run.status === 'complete') problem('Run already complete'); W.cancel(run); if (job?.workforce && job.r === run) job.controller.abort(); return get(owner) } if (job || active.size >= 8) problem('Another run is active'); if (run.calls >= 36) problem('Request budget reached'); if (action === 'approve' && run.status === 'review') W.approve(run); else if (action === 'retry' && run.status === 'failed') W.retry(run); else problem('Action unavailable'); launch(owner, run); return get(owner) }
    return {get, start, act}
}
module.exports = {createService}