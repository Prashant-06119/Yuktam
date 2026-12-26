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