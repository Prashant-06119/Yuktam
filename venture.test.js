'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),{Script}=require('node:vm')
const V=require('./venture'),{queueVenture,buildVenture}=require('./venture-service')
const r={id:'test-build',brief:{idea:'Student study planner',audience:'Students',price:149},steps:[],status:'complete',ventureAuto:true}
test('Compiler creates domain-specific collections, responsive HTML and a complete ZIP',async()=>{
  for(const idea of ['student study planner','inventory shop','client pipeline','appointment booking']){
    const spec=V.sample({brief:{idea,audience:'Test users'}})
    assert.equal(spec.collections.length,2)
    const checks=V.qa(spec,'test')
    assert.equal(checks.length,5)
    const html=V.compile(spec,'test')
    new Script(html.split('<script>')[1].split('</script>')[0])
    assert.match(html,/Content-Security-Policy/)
    assert.match(html,/default-src 'none'/)
    const files=V.files(spec,'test','Report',checks)
    assert.equal(Object.keys(files).length,6)
    assert.match(files['launch-plan.md'],/Hypotheses/)
    const bytes=Buffer.from(await require('./starter').zip(files).arrayBuffer())
    assert.equal(bytes.readUInt32LE(0),0x04034b50)
    assert.ok(bytes.includes(Buffer.from('product.json')))
  }
})
test('Untrusted markup, field confusion and invalid dates are rejected',()=>{
  const spec=V.sample(r)
  assert.throws(()=>V.validate({...spec,name:'<script>alert(1)</script>'}))
  assert.throws(()=>V.validate({...spec,theme:'constructor'}))
  assert.throws(()=>V.validate({...spec,collections:[{...spec.collections[0],fields:[{label:'Name',type:'text'},{label:'name',type:'text'}]}]}))
  const c=spec.collections[0]
  assert.throws(()=>V.row(c,['Test',1,'2026-02-30','Planned']))
  assert.throws(()=>V.row(c,['Test',1,'2026-12-27','Wrong']))
  const rows=V.mutate(c,[],'add','unique',['Test',1,'2026-12-27','Planned'])
  assert.throws(()=>V.mutate(c,rows,'add','unique',['Test',1,'2026-12-27','Planned']))
})
test('Approved build retries a malformed model definition and publishes only checked output',async()=>{
  const run=structuredClone(r)
  assert.ok(queueVenture(run))
  let attempts=0
  await buildVenture(run,async(i,ctx)=>{assert.equal(i,7);if(attempts===1)assert.match(ctx.correction,/Choose a valid product theme/);return ++attempts===1?{}:V.sample(run)},new AbortController().signal)
  assert.equal(attempts,2)
  assert.equal(run.status,'complete')
  assert.ok(run.ventureChecks.length===6)
})
test('Invalid product never becomes a finished artifact',async()=>{
  const run=structuredClone(r)
  queueVenture(run)
  await assert.rejects(buildVenture(run,async()=>({}),new AbortController().signal))
  assert.equal(run.venture,undefined)
  assert.equal(run.ventureBuilding,true)
})

test('Declared automations are checked, apply atomically and never fire on unchanged status',()=>{
  const spec=V.validate({...V.sample(r),automations:[{source:0,field:3,equals:'Completed',target:1,values:[{copy:0},{copy:2},{value:'Ready'}]}]})
  assert.match(V.qa(spec,'test').join(' '),/Automation|automation/)
  const first=V.applyChange(spec,[[],[]],0,'add','session',['Physics',45,'2026-12-27','Completed'],()=> 'revision')
  assert.equal(first[1][0].values[0],'Physics')
  assert.equal(V.applyChange(spec,first,0,'edit','session',['Physics',60,'2026-12-27','Completed'],()=> 'second')[1].length,1)
  assert.throws(()=>V.validate({...spec,automations:[{source:0,field:3,equals:'Completed',target:1,values:[{copy:1},{copy:2},{value:'Ready'}]}]}))
})

test('native product schema requires the complete top-level shape',()=>{
  assert.deepEqual(V.schema.required,['name','headline','description','layout','theme','features','collections','launch'])
  assert.equal(V.schema.additionalProperties,false)
  assert.throws(()=>V.validate({...V.sample(r),features:[]}),/Exactly three/)
})

test('missing feature display cards are filled exclusively with runtime capabilities',()=>{
  const {normalizeFeatureCards}=require('./venture-service')
  const spec=V.sample(r)
  const reduced={...spec,features:spec.features.slice(0,1)}
  const normalized=V.validate(normalizeFeatureCards(reduced))
  assert.equal(normalized.features.length,3)
  assert.deepEqual(normalized.collections,spec.collections)
  assert.deepEqual(normalized.features[0],spec.features[0])
  assert.throws(()=>V.validate(normalizeFeatureCards({...reduced,collections:[]})))
})

test('moves an existing text field first without changing field content or indexed automation',()=>{
  const {normalizeCollections}=require('./venture-service')
  const spec=V.sample(r),c=spec.collections[0]
  const reordered={...c,fields:[c.fields[1],c.fields[0],...c.fields.slice(2)]}
  const raw={...spec,collections:[reordered,...spec.collections.slice(1)]}
  assert.deepEqual(V.validate(normalizeCollections(raw)).collections[0],c)
  assert.equal(normalizeCollections({...raw,automations:[{}]}).collections[0].fields[0].type,c.fields[1].type)
})

test('Rich generated fields validate on both server and client, and enable calendar/analytics views',()=>{
 const spec=V.sample(r)
 spec.collections[0].fields.push({label:'Notes',type:'longtext'},{label:'Contact',type:'email'},{label:'Confirmed',type:'boolean'})
 const checked=V.validate(spec),c=checked.collections[0],row=['Physics',30,'2026-12-27','Planned','Detailed notes','student@example.test',false]
 assert.deepEqual(V.row(c,row),row)
 assert.throws(()=>V.row(c,[...row.slice(0,-1),'false']))
 assert.throws(()=>V.row(c,[...row.slice(0,5),'not an email',true]))
 assert.throws(()=>V.row(c,[...row.slice(0,4),'a'.repeat(801),...row.slice(5)]))
 assert.equal(V.qa(checked,'test').length,5)
 const html=V.compile(checked,'test')
 for(const k of ['calendar-toggle','analytics-toggle','record-calendar','record-analytics'])assert.match(html,new RegExp('id="'+k+'"'))
 new Script(html.split('<script>')[1].split('</script>')[0])
})

test('Calculated fields are canonical on writes and reject unsupported references or overflow',()=>{
 const spec=V.sample(r)
 spec.collections=[{name:'Invoices',singular:'Invoice',fields:[{label:'Name',type:'text'},{label:'Units',type:'number'},{label:'Price',type:'number'},{label:'Total',type:'number',formula:{op:'multiply',left:1,right:2}}]}]
 const checked=V.validate(spec),c=checked.collections[0]
 assert.deepEqual(V.row(c,['Demo',3,15,999]),['Demo',3,15,45])
 assert.throws(()=>V.row(c,['Demo',1e12,10,0]),/Calculated value exceeds/)
 assert.throws(()=>V.validate({...spec,collections:[{...c,fields:[...c.fields.slice(0,3),{...c.fields[3],formula:{op:'multiply',left:3,right:2}}]}]}),/Formula requires/)
 assert.match(V.qa(checked,'test').join(' '),/Calculated fields/)
 assert.match(V.compile(checked,'test'),/aria-readonly/)
})
test('Import validates every row, skips duplicate canonical records, and never triggers automations',()=>{
 const spec=V.validate({...V.sample(r),automations:[{source:0,field:3,equals:'Completed',target:1,values:[{copy:0},{copy:2},{value:'Ready'}]}]})
 const rows=[[],[]],v=['Demo',30,'2026-12-27','Completed']
 let ids=0;const id=()=>String(++ids)
 const result=V.importRows(spec,rows,0,[v,v],id)
 assert.deepEqual([result.added,result.skipped,result.rows[1].length],[1,1,0])
 assert.deepEqual(rows,[[],[]])
 assert.throws(()=>V.importRows(spec,rows,0,[v,[]],id))
 assert.equal(ids,1,'No ID reserved before validation finishes')
 assert.throws(()=>V.importRows(spec,rows,0,[v,['Other',20,'2026-12-27','Planned']],id,1))
 assert.equal(V.importRows(spec,result.rows,0,[v],id).skipped,1)
})
test('Product layouts are validated and compile with a shared interactive runtime',()=>{
 const base=V.sample(r)
 const legacy={...base};delete legacy.layout
 assert.equal(V.direction(V.validate(legacy)),'folio')
 for(const layout of ['orbit','folio','mosaic']){
   const spec=V.validate({...base,layout})
   assert.equal(spec.layout,layout)
   const html=V.compile(spec,'preview')
   assert.ok(html.includes('class="product '+layout+'"'))
   new Script(html.split('<script>')[1].split('</script>')[0])
   assert.equal(V.qa(spec,'preview').length,5)
 }
 assert.throws(()=>V.validate({...base,layout:'other'}),/layout/)
})
test('Cloud builder and Studio require connected runs and skip offline generation',()=>{
 const read=path=>require('node:fs').readFileSync(require('node:path').join(__dirname,path),'utf8')
 const builder=read('ui.js'),studio=read('studio/product-studio.js')
 assert.doesNotMatch(builder+studio,/Venture\.sample\(|demo-studio|localStorage|Forge\.simulate\(/)
 assert.match(builder,/if\(!useModel\)return/)
 assert.match(studio,/Venture\.preview\(/)
 assert.match(read('studio/product-studio.html'),/id="source-file"/)
})
