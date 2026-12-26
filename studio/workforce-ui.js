'use strict'
const $ = id => document.getElementById(id)
const names = { ceo: 'AI CEO and Orchestrator', market: 'Market Research', competitor: 'Competitor Intelligence', strategy: 'Business Strategist', product: 'Product Manager', design: 'UI/UX Designer', developer: 'Software Developer', qa: 'QA Engineer', security: 'Security Engineer', devops: 'DevOps Engineer', marketing: 'Marketing Agent', growth: 'Growth Agent' }
let config = null, run = null, busy = false, epoch = 0, timer = null, notice = ''
async function api(path, body) {
    const options = { credentials: 'same-origin', headers: { 'x-founder': config.token } }
    if (body !== undefined) { options.method = 'POST'; options.headers['content-type'] = 'application/json'; options.body = JSON.stringify(body) }
    const response = await fetch(path, options)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || data.message || 'Request failed')
    return data
}
function render() {
    const available = !!config && !!config.model && (!config.cloud || !!config.profile)
    const status = run?.status
    $('start').disabled = !available || busy || status === 'running'
    $('approve').disabled = busy || status !== 'review'
    $('retry').disabled = busy || status !== 'failed' || run.calls >= 36
    $('cancel').disabled = busy || !['running', 'review', 'failed'].includes(status)
    if (!config) $('status').textContent = 'Connecting…'
    else if (config.cloud && !config.profile) $('status').textContent = 'Sign in through the Founder workspace to use planning.'
    else if (!config.model) $('status').textContent = 'Configure a provider and model first.'
    else if (!run) $('status').textContent = 'Ready to plan.'
    else $('status').textContent = `${status === 'review' ? 'Review product scope before continuing' : status} · ${Object.keys(run.outputs).length}/12 roles · ${run.calls || 0} model calls`
    $('error').textContent = notice || run?.error || ''
    $('error').hidden = !$('error').textContent
    $('outputs').replaceChildren()
    for (const [id, fields] of Object.entries(run?.outputs || {})) {
        const article = document.createElement('article'), heading = document.createElement('h3'), list = document.createElement('dl')
        heading.textContent = names[id] || id
        for (const [key, value] of Object.entries(fields)) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = key; dd.textContent = value; list.append(dt, dd) }
        article.append(heading, list); $('outputs').append(article)
    }
}
function schedule() { clearTimeout(timer); if (run?.status === 'running') timer = setTimeout(refresh, 1600) }
async function refresh() { const ticket = epoch; try { const next = await api('/api/workforce'); if (ticket !== epoch) return; run = next; notice = '' } catch (e) { if (ticket !== epoch) return; notice = e.message } render(); schedule() }
async function perform(path, body) { ++epoch; clearTimeout(timer); busy = true; notice = ''; render(); try { run = await api(path, body) } catch (e) { notice = e.message } finally { busy = false; render(); schedule() } }
$('brief-form').addEventListener('submit', e => { e.preventDefault(); if (run && !window.confirm('Replace the previous plan?')) return; perform('/api/workforce', { brief: $('brief').value }) })
for (const action of ['approve', 'retry', 'cancel']) $(action).addEventListener('click', () => perform('/api/workforce/' + action, {}))
async function init() { try { const response = await fetch('/api/config', { credentials: 'same-origin' }); if (!response.ok) throw new Error('Could not load configuration'); config = await response.json(); if (config.model && (!config.cloud || config.profile)) { run = await api('/api/workforce'); if (run?.brief) $('brief').value = run.brief } } catch (e) { notice = e.message } render(); schedule() }
render()
init()
