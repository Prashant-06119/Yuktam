'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const S=require('./studio/js/studio-core'),V=require('./venture'),{refine}=require('./studio-refinement')
const original=()=>{const r={id:'test',brief:{idea:'Inventory shop',audience:'Store owners'},status:'complete',usage:[]};r.venture=V.sample(r);return r}
test('Checked versions are bounded, restorable, preserve original and keep business calculations honest',()=>{
 const r=original(),spec=r.venture
 for(let i=1;i<=6;i++)r.studio=S.save(r,{spec:{...spec,name:'Version '+i},memory:{notes:'Learnings',customers:4,monthlyPrice:250,monthlyCosts:700,visitors:50,signups:10}})
 assert.equal(r.studio.history.length,4);assert.equal(r.studio.sequence,6);assert.equal(r.venture.name,spec.name)
 assert.equal(S.restore(r,5).spec.name,'Version 5')
 assert.deepEqual(S.economics(r.studio.memory),{mrr:1000,net:300,conversion:20,breakEven:3})
 assert.throws(()=>S.memory({visitors:1,signups:2}));assert.throws(()=>S.memory({notes:'<script>'}))
 assert.throws(()=>S.save(r,{spec:{...spec,name:'<script>'},memory:{}}))
})
test('AI revision retries invalid output, then commits checked spec only; repeated failure retains prior revision',async()=>{
 const r=original();r.studio={...S.draft(r),pending:'Add a better title'};r.status='running';let calls=0
 await refine(r,async(i,ctx)=>{assert.equal(i,7);assert.equal(ctx.requestedRevision,'Add a better title');return ++calls===1?{}:{...r.venture,name:'Improved'}},new AbortController().signal)
 assert.equal(calls,2);assert.equal(r.studio.spec.name,'Improved');assert.equal(r.status,'complete');assert.notEqual(r.venture.name,'Improved')
 r.studio.pending='Change again';r.status='running'
 await refine(r,async()=>({}),new AbortController().signal)
 assert.equal(r.studio.spec.name,'Improved');assert.equal(r.status,'complete');assert.equal(r.studio.pending,undefined)
})
test('Generated runtime includes functional board, filtering and spreadsheet formula-safe CSV export',()=>{
 const html=V.compile(original().venture,'test')
 for(const id of ['csv','filter-choice','board-toggle','record-board','record-table'])assert.match(html,new RegExp('id="'+id+'"'))
 assert.match(html,/Move /);assert.match(html,/replaceAll\('"','""'\)/)
 new (require('node:vm').Script)(html.split('<script>')[1].split('</script>')[0])
})
test('Founder launch checklist and experiment log are validated and technical checks reset after a product revision',()=>{
 const r=original(),memory={gates:{workflow:true,mobile:true,interviews:true},experiments:[{date:'2026-12-27',hypothesis:'Users want a board',metric:'3 of 5 users request access',status:'validated',result:'4 of 5 users requested access'}]}
 r.studio=S.save(r,{spec:r.venture,memory})
 assert.equal(r.studio.memory.gates.workflow,true)
 assert.equal(r.studio.memory.experiments.length,1)
 r.studio=S.save(r,{spec:{...r.venture,name:'Revised'},memory:r.studio.memory})
 assert.equal(r.studio.memory.gates.workflow,false);assert.equal(r.studio.memory.gates.interviews,true)
 assert.throws(()=>S.memory({experiments:[{...memory.experiments[0],date:'2026-02-30'}]}))
 assert.throws(()=>S.memory({experiments:[{...memory.experiments[0],result:''}]}))
})
