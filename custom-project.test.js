'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const P=require('./custom-project'),C=require('./custom-code'),V=require('./venture')
const fixture=require('./custom-project-fixture'),legacy=require('./custom-code-fixture')
test('modular project compiles deterministically, preserves sources and tests, and never executes code',()=>{
 const got=P.compile(fixture)
 assert.equal(got.project.files.length,5)
 assert.deepEqual(got.project.tests,fixture.tests)
 assert.ok(got.files.css.includes('@media'))
 assert.ok(got.files.js.includes('Yuktam.change'))
 assert.deepEqual(P.compile(got.project),got)
 const unexecuted=structuredClone(fixture)
 unexecuted.files.at(-1).content+='\nthrow Error("not executed");'
 assert.doesNotThrow(()=>P.compile(unexecuted))
 assert.deepEqual(C.normalize(legacy).files,legacy)
})
test('modular schema rejects traversal, duplicate paths, arbitrary backend code and invalid tests',()=>{
 for(const source of [
  {...fixture,files:[...fixture.files,{path:'../server.js',content:'malicious'}]},
  {...fixture,files:[...fixture.files,fixture.files[0]]},
  {...fixture,files:[...fixture.files,{path:'api/server.js',content:'malicious'}]},
  {...fixture,tests:[{action:'evaluate',selector:'#add'},{action:'expectRecords',collection:0,count:1}]},
  {...fixture,tests:[{action:'click',selector:'#add'},{action:'expectVisible',selector:'#count'}]},
  {...fixture,tests:[{action:'click',selector:['#add']},{action:'expectRecords',collection:0,count:1}]},
  {...fixture,tests:[{action:'click',selector:'#add'},{action:'expectRecords',collection:9,count:1}]}
 ])assert.throws(()=>P.compile(source))
})
test('modular generation retries invalid project then retains old versions across changes',async()=>{
 const run={status:'complete',brief:{idea:'Study sessions'},venture:V.sample({brief:{idea:'Study planner',audience:'Students'}}),usage:[]}
 C.queue(run,'Build modular workspace')
 let attempts=0
 await C.build(run,async(i,ctx)=>{if(++attempts===1)return {...fixture,files:[]};assert.match(ctx.correction,/bounded multi-file/);return fixture},new AbortController().signal)
 assert.equal(attempts,2);assert.equal(run.custom.project.files.length,5);assert.equal(run.custom.revision,1)
 const original=structuredClone(run.custom)
 C.queue(run,'Adjust navigation')
 await C.build(run,async(i,ctx)=>{assert.deepEqual(ctx.previousProject,original.project);return {...fixture,files:fixture.files.map(f=>f.path==='styles/theme.css'?{...f,content:'main{color:blue}'}:f)}},new AbortController().signal)
 assert.equal(run.custom.revision,2);assert.deepEqual(run.custom.history[0].project,original.project)
 assert.match(run.custom.checks.join(' '),/not executed/)
})
