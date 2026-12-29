'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {research}=require('./providers')
const brief={idea:'Test',audience:'founders'}
const signal=new AbortController().signal
test('research bounds and validates response bodies',async()=>{
    const original=global.fetch
    try{
        global.fetch=async()=>new Response(JSON.stringify({results:[{url:'https://example.com',title:'Example',content:'Text'}]}))
        assert.equal((await research(brief,'test-key',signal)).length,1)
        global.fetch=async()=>new Response(JSON.stringify({results:'bad'}))
        await assert.rejects(research(brief,'test-key',signal),/Invalid research response/)
        global.fetch=async()=>new Response('x'.repeat(256001))
        await assert.rejects(research(brief,'test-key',signal),/Research response too large/)
    }finally{global.fetch=original}
})
test('Nemotron structured mode, fenced JSON and safe provider diagnostics',()=>{
    const P=require('./providers')
    assert.deepEqual(P.completionOptions({provider:'NVIDIA',model:'nvidia/nemotron-3.5-lightning-30b-a3b'}),{chat_template_kwargs:{enable_thinking:false}})
    assert.deepEqual(P.completionOptions({provider:'GROQ',model:'fake'}),{})
    assert.deepEqual(P.parseCompletion('```json\n{"ok":true}\n```'),{ok:true})
    assert.throws(()=>P.parseCompletion('prefix {"ok":true}'))
    assert.match(P.describeFailure(410),/retired/)
    assert.match(P.describeFailure(429),/quota/)
    assert.equal(P.describeFailure(200),null)
})
test('free-only routing is gated, price-capped and model-specific',()=>{
 const P=require('./providers'),glm='z-ai/glm-5.3-20260816:free',ultra='nvidia/nemotron-3-ultra-550b-a55b:free'
 const env={OPENROUTER_API_KEY:'test',OPENROUTER_MODEL:'paid',OPENROUTER_FREE_MODELS:glm+','+ultra,NVIDIA_MODEL:'existing',NVIDIA_API_KEY:'existing'}
 assert.deepEqual(P.routes(env).map(p=>p.model),['existing'])
 const enabled={...env,OPENROUTER_FREE_APPROVED:'yes',ROUTE_DEVELOPER:'OPENROUTER:'+ultra+',OPENROUTER:'+glm+',NVIDIA'}
 const routes=P.order(P.routes(enabled),9,enabled)
 assert.deepEqual(routes.map(p=>p.model),[ultra,glm])
 assert.deepEqual(P.responseFormat(routes[0],{type:'json_object'}),{})
 assert.deepEqual(P.responseFormat(routes[1],{type:'json_object'}),{response_format:{type:'json_object'}})
 assert.deepEqual(P.completionOptions(routes[0]).provider,{allow_fallbacks:false,require_parameters:true,max_price:{prompt:0,completion:0,request:0,image:0},data_collection:'deny',zdr:true})
 assert.equal(P.routes({...enabled,OPENROUTER_FREE_MODELS:glm+',paid'}).length,0)
 assert.throws(()=>P.freeRoute('openrouter/auto','key'))
})
