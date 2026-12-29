'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {Readable} = require('node:stream')
const W = require('./workforce')
const {makeAdapter} = require('./workforce-model')
const cfg = {url: 'https://example.test/chat/completions', model: 'fake-model', key: 'fake-key', provider: 'FAKE', timeout: 1000}
const input = {role: W.roles[0], brief: 'A test idea', dependencies: {}, correction: ''}
const fields = Object.fromEntries(W.roles[0].fields.map(key => [key, 'test output']))
const reply = content => ({ok: true, body: Readable.from([Buffer.from(JSON.stringify({choices: [{message: {content}}]}))])})
test('sends bounded structured request and returns model output', async () => { let sent; const ask = makeAdapter([cfg], {request: async (url, options) => {sent = {url, options}; return reply(JSON.stringify(fields))}}); assert.deepEqual(await ask(input), fields); assert.equal(sent.url, cfg.url); assert.equal(sent.options.redirect, 'error'); assert.ok(sent.options.signal); const body = JSON.parse(sent.options.body); assert.equal(body.model, cfg.model); assert.equal(body.response_format.type, 'json_object'); assert.equal(JSON.parse(body.messages[1].content).brief, input.brief); assert.ok(!sent.options.body.includes(cfg.key)); assert.match(body.messages[0].content, /untrusted data/)})
test('retries invalid model JSON via workforce validation', async () => { let calls = 0; const systems = []; const ask = makeAdapter([cfg], {request: async (url, options) => {systems.push(JSON.parse(options.body).messages[0].content); calls++; return reply(calls === 1 ? 'not JSON' : JSON.stringify(fields))}}); const run = W.create('A test idea'); await W.advance(run, ask); assert.equal(calls, 2); assert.deepEqual(run.outputs.ceo, fields); assert.match(systems[1], /Return exactly/)})
test('limits fallback attempts and keeps key out of errors', async () => { let calls = 0; const ask = makeAdapter([cfg, cfg], {maxCalls: 1, request: async () => {calls++; throw Error('network failure')}}); await assert.rejects(ask(input), error => !error.message.includes(cfg.key)); assert.equal(calls, 1)})
test('rejects oversized response and unknown role', async () => { let calls = 0; const ask = makeAdapter([cfg], {request: async () => {calls++; return {ok: true, body: Readable.from([Buffer.alloc(256001)])}}}); await assert.rejects(ask(input), /too large/); await assert.rejects(ask({...input, role: {id: 'unknown'}}), /Unknown role/); assert.equal(calls, 1)})
test('aborted signal makes no requests', async () => { const controller = new AbortController(); controller.abort(); let calls = 0; const ask = makeAdapter([cfg], {signal: controller.signal, request: async () => {calls++; return reply('{}')}}); await assert.rejects(ask(input)); assert.equal(calls, 0)})
test('market prompt includes exact source IDs and explicit schema', async () => {
  let sent
  const ask=makeAdapter([cfg],{request:async(_url,options)=>{sent=JSON.parse(options.body);return reply('{}')}})
  await ask({...input,role:W.roles[1],context:{sources:[{id:'S10001',text:'A source'},{id:'S10002',text:'Another source'}]}})
  const prompt=sent.messages[0].content
  assert.match(prompt,/Allowed source markers: \[S10001\], \[S10002\]/)
  assert.match(prompt,/In Evidence include at least one/)
  assert.match(prompt,/"Audience":"concise plain text"/)
  assert.doesNotMatch(prompt,/like \[S1\]/)
})

test('normalizes exact field case and existing source markers without manufacturing fields',()=>{
  const {normalizeRole,normalizeCitations}=require('./workforce-model')
  const role=W.roles[1]
  const raw={audience:'students',evidence:'S10001 is irrelevant',gaps:'unknown'}
  assert.deepEqual(W.check(role,normalizeCitations(normalizeRole(role,raw),[{id:'S10001'}])),{Audience:'students',Evidence:'[S10001] is irrelevant',Gaps:'unknown'})
  assert.equal(normalizeCitations({Evidence:'S9999'},[{id:'S10001'}]).Evidence,'S9999')
  assert.throws(()=>W.check(role,normalizeRole(role,{...raw,other:'no'})))
})

test('preserves list content and accepts separator drift without accepting extra fields',()=>{
  const {normalizeRole}=require('./workforce-model')
  const role=W.roles[8]
  const value={Threats:['XSS','Data leaks'],controls:{XSS:'Escape output'},open_risks:'Requires review'}
  assert.deepEqual(W.check(role,normalizeRole(role,value)),{Threats:'- XSS\n- Data leaks',Controls:'XSS: Escape output','Open risks':'Requires review'})
  assert.throws(()=>W.check(role,normalizeRole(role,{...value,unknown:'no'})))
  assert.throws(()=>W.check(role,normalizeRole(role,{...value,Threats:[42]})))
})

test('accepts exact wrapped role response but rejects extra fields and handles truncation without leaking text',async()=>{
 const {normalizeRole}=require('./workforce-model')
 assert.deepEqual(W.check(input.role,normalizeRole(input.role,{result:fields})),fields)
 assert.throws(()=>W.check(input.role,normalizeRole(input.role,{result:fields,other:'unexpected'})))
 const invalid=[]
 const ask=makeAdapter([cfg],{onInvalid:reason=>invalid.push(reason),request:async()=>({ok:true,status:200,body:Readable.from([Buffer.from(JSON.stringify({choices:[{finish_reason:'length',message:{content:'private incomplete content'}}]}))])})})
 assert.equal(await ask(input),null)
 assert.deepEqual(invalid,['Model output truncated'])
})
