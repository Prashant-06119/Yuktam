'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),C=require('./model-catalog')
test('catalog only exposes exact free IDs with explicit zero costs',()=>{
 const data={data:[{id:'z-ai/glm-5.3:free',pricing:{prompt:'0',completion:'0',request:'0'},supported_parameters:['response_format']},{id:'qwen/qwen:free',pricing:{prompt:'0',completion:'0',request:'0.01'}},{id:'qwen/paid',pricing:{prompt:'0',completion:'0'}},{id:'qwen/unknown:free',pricing:{completion:'0'}},{id:'qwen/qwen-coder:free',pricing:{prompt:'0',completion:'0'}}]}
 const x=C.inspect(data);assert.equal(x.requested[0].listed,true);assert.equal(x.requested[1].listed,false)
 assert.deepEqual(x.candidates.map(m=>m.id),['z-ai/glm-5.3:free','qwen/qwen-coder:free'])
 assert.equal(C.zeroPrice({prompt:'',completion:'0'}),false)
})
test('public catalog request sends no secret or inference',async()=>{
 const x=await C.readCatalog(async(url,opts)=>{assert.equal(url,'https://openrouter.ai/api/v1/models');assert.equal(opts.headers,undefined);return new Response('{"data":[]}')})
 assert.equal(x.requested.filter(m=>m.listed).length,0)
})
test('availability filters unavailable status and verifies structured capability',async()=>{
 const model='nvidia/nemotron-3-ultra-550b-a55b:free'
 const data={data:[{id:model,pricing:{prompt:'0',completion:'0'}}]}
 const a=await C.availability(async url=>new Response(JSON.stringify(url.endsWith('/endpoints')?{data:{endpoints:[{pricing:{prompt:'0',completion:'0'},status:-5,uptime_last_30m:0}]}}:data)))
 assert.equal(a.requested.find(m=>m.id===model).ready,false)
})
