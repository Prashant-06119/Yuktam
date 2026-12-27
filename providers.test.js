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
