'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const C=require('./custom-code'),V=require('./venture'),A=require('./agency-specialists'),W=require('./workforce'),fixture=require('./custom-code-fixture')
const run=()=>({status:'complete',brief:{idea:'Study sessions',audience:'Students'},venture:V.sample({brief:{idea:'Study planner',audience:'Students'}}),usage:[]})
test('Every existing role gets bounded Agency guidance and pinned attribution',()=>{
 for(const role of W.roles){assert.ok(A.forRole(role.id).length>60);assert.ok(require('./third-party/agency-agents-sources.json')[role.id]?.sha)}
 assert.equal(W.roles.length,12)
})
test('Custom files are bounded, syntax checked and never evaluated on the server',()=>{
 assert.deepEqual(C.validate(fixture),fixture)
 for(const raw of [{...fixture,html:'<script>alert(1)</script>'},{...fixture,css:'@import "external";'},{...fixture,js:'let = ;'},{...fixture,js:'console.log("no data")'},{...fixture,js:'a'.repeat(8001)}])assert.throws(()=>C.validate(raw))
 assert.doesNotThrow(()=>C.validate({...fixture,js:'throw Error("not executed"); Yuktam.records()'}))
})
test('Custom generation retries invalid code, persists revision and retains prior build after failures',async()=>{
 const r=run(),s=new AbortController().signal
 C.queue(r,'Build custom');let calls=0
 await C.build(r,async(i,ctx)=>{assert.equal(i,9);if(++calls===1)return {...fixture,js:'let = ;'};assert.match(ctx.correction,/syntax/i);return fixture},s)
 assert.equal(calls,2);assert.equal(r.status,'complete');assert.equal(r.custom.revision,1);assert.ok(!r.customPending)
 C.queue(r,'Improve typography');await C.build(r,async(i,ctx)=>{assert.deepEqual(ctx.previousFiles,fixture);return {...fixture,css:'body{color:red}'}},s)
 assert.equal(r.custom.revision,2);assert.equal(r.custom.history[0].revision,1)
 C.queue(r,'Try again');const saved=structuredClone(r.custom);await C.build(r,async()=>({bad:true}),s)
 assert.deepEqual(r.custom,saved);assert.match(r.customNotice,/Previous revision retained/)
})
