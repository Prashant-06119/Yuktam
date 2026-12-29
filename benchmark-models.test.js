'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),B=require('./benchmark-models'),P=require('./providers')
test('evaluation sends only exact free model with no billable fallback or add-ons',async()=>{
 const model='particle-ai/particle-1:free',fixture=require('./custom-project-fixture')
 const {report}=await B.evaluate(model,'synthetic-key',B.tasks[0],async(url,opts)=>{
  assert.equal(url,'https://openrouter.ai/api/v1/chat/completions')
  const body=JSON.parse(opts.body);assert.equal(body.model,model);assert.equal(body.models,undefined);assert.equal(body.plugins,undefined)
  assert.equal(body.provider.max_price.prompt,0);assert.equal(body.provider.allow_fallbacks,false)
  return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(fixture)}}],usage:{prompt_tokens:10,completion_tokens:20,cost:0}}))
 })
 assert.equal(report.valid,true);assert.equal(report.cost,0);assert.ok(report.latencyMs>=0);assert.ok(!JSON.stringify(report).includes('synthetic-key'))
})
test('truncation and HTTP failure do not manufacture successful benchmark results',async()=>{
 const model='nvidia/nemotron-3.5-lightning:free',body=B.requestBody(P.freeRoute(model,'x'),B.tasks[0])
 assert.equal(body.response_format,undefined)
 const truncated=await B.evaluate(model,'x',B.tasks[1],async()=>new Response(JSON.stringify({choices:[{finish_reason:'length'}]})))
 assert.equal(truncated.report.valid,false);assert.equal(truncated.report.error,'Truncated')
 const denied=await B.evaluate(model,'x',B.tasks[1],async()=>new Response('secret body',{status:429}))
 assert.equal(denied.report.status,429);assert.ok(!JSON.stringify(denied).includes('secret body'))
})
test('404 diagnostics classify without leaking upstream payload',async()=>{
 const r=await B.evaluate('particle-ai/particle-1:free','test-key',B.tasks[0],async()=>new Response(JSON.stringify({error:{message:'No endpoints found for model. Secret test value'}}),{status:404}))
 assert.equal(r.report.error,'No eligible provider endpoint')
 assert.ok(!JSON.stringify(r).includes('Secret test value'))
})
