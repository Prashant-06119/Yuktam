const test=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const F=require('./engine')
const {createServer,config}=require('./server')
const brief={idea:'Help students finish study sessions',audience:'JEE students',notes:'Unrelated random note\nStudents need study time',price:149,cost:35,fixed:4000}
test('Offline brief produces a gated pilot and export',async()=>{
 const r=F.create(brief)
 while(r.status==='running')await F.advance(r)
 assert.equal(r.status,'review');await F.advance(r);assert.equal(r.steps.length,4)
 assert.match(r.steps[0].Assessment,/S2/)
 assert.match(r.steps[1]['First feature'],/timed focus/)
 assert.match(r.steps[2]['Break-even'],/^36 /)
 assert.match(r.steps[3].Pilot,/timed focus/)
 r.status='running';await F.advance(r);assert.equal(r.status,'complete')
 assert.match(F.report(r),/149/);assert.match(r.steps[4].Description,/students/)
})
test('Routing changes based on the audience',async()=>{
 const r=F.create({...brief,idea:'Handle overdue invoices for freelancers',audience:'Agencies',notes:''})
 await F.advance(r);await F.advance(r)
 assert.match(r.steps[1]['First feature'],/overdue/)
 assert.match(r.steps[0].Assessment,/No matching/)
})
test('Reject unknown references, missing citations and malformed agents',()=>{
 const refs=F.evidence(brief)
 assert.equal(refs.length,1)
 for(const a of ['[S9]','no source',''])assert.throws(()=>F.check(0,{'Assessment':a,'Missing evidence':'time'},refs))
 assert.throws(()=>F.check(1,{},refs))
})
test('Input and economics boundaries',()=>{
 assert.match(F.money({...brief,cost:150})['Break-even'],/No positive/)
 assert.match(F.money({...brief,fixed:0})['Break-even'],/^0 /)
 for(const price of [0,-1,NaN,Infinity,.001,'23'])assert.throws(()=>F.create({...brief,price}))
 assert.throws(()=>config({MODEL_BASE:'http://example.org'}))
})
const listen=server=>new Promise(ok=>server.listen(0,'127.0.0.1',()=>ok('http://127.0.0.1:'+server.address().port)))
async function fixture(t,how){
 const calls=[]
 const model=http.createServer(async(req,res)=>{
   let raw='';for await(const part of req)raw+=part
   const b=JSON.parse(raw),ctx=JSON.parse(b.messages[1].content),i=ctx.prior.length
   calls.push({i,ctx})
   if(how==='hang')return
   const payload=Object.fromEntries(F.fields[i].map(k=>[k,'test '+k+' [S2]']))
   if(how==='tools'&&!ctx.toolResult){
     if(i===0)return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({tool:'search_notes',query:'random'})}}]}))
     if(i===2)return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({tool:'compare_prices',prices:[135,235]})}}]}))
   }
   const content=how==='bad'&&calls.length===2?'{}':JSON.stringify(payload)
   res.end(JSON.stringify({choices:[{message:{content}}],usage:{prompt_tokens:100,completion_tokens:40}}))
 })
 const base=await listen(model)
 const app=createServer({MODEL_BASE:base,MODEL_NAME:'fixture',MODEL_KEY:'secret-for-test',INPUT_USD_PER_MILLION:'1',OUTPUT_USD_PER_MILLION:'5'},':memory:')
 const url=await listen(app)
 t.after(()=>{for(const s of [model,app]){s.closeAllConnections();s.close()}})
 const cfg=await(await fetch(url+'/api/config')).json()
 assert.ok(!JSON.stringify(cfg).includes('secret-for-test'))
 async function api(path='',method='GET',body){
   const r=await fetch(url+'/api/runs'+path,{method,headers:{'X-Founder':cfg.token},body:body&&JSON.stringify(body)})
   return {code:r.status,data:await r.json()}
 }
 async function wait(id){
   for(let i=0;i<100;i++){const r=(await api('/'+id)).data;if(r.status!=='running')return r;await new Promise(ok=>setTimeout(ok,10))}
   throw Error('timeout')
 }
 return {api,wait,calls,url}
}
test('Model flow transmits prior work, verifies gate, records costs and deletes',async t=>{
 const {api,wait,calls,url}=await fixture(t)
 assert.equal((await fetch(url+'/api/runs')).status,403)
 assert.equal((await fetch(url+'/api/config',{headers:{Origin:'https://example.org'}})).status,403)
 const {id}=(await api('','POST',brief)).data
 const r=await wait(id)
 assert.equal(r.status,'review');assert.equal(calls.length,4)
 assert.equal(calls[1].ctx.prior[0].Assessment,'test Assessment [S2]')
 assert.ok(!JSON.stringify(calls).includes('Unrelated random note'))
 assert.equal(r.usage[0].usd,.0003)
 await api('/'+id+'/approve','POST')
 assert.equal((await wait(id)).status,'complete');assert.equal(calls.length,5)
 assert.equal((await api('/'+id+'/approve','POST')).code,409)
 assert.equal((await api('/'+id,'DELETE')).code,200)
 assert.deepEqual((await api()).data,[])
})
test('Invalid output stops the chain. Retry preserves last good output',async t=>{
 const {api,wait,calls}=await fixture(t,'bad')
 const {id}=(await api('','POST',brief)).data
 const r=await wait(id);assert.equal(r.status,'failed');assert.equal(r.steps.length,1)
 await api('/'+id+'/retry','POST');assert.equal((await wait(id)).status,'review')
 assert.deepEqual(calls.map(c=>c.i),[0,1,1,2,3])
})
test('Cancellation and concurrency limit',async t=>{
 const {api}=await fixture(t,'hang')
 const {id}=(await api('','POST',brief)).data
 assert.equal((await api('','POST',brief)).code,409)
 assert.equal((await api('/'+id+'/cancel','POST')).data.status,'cancelled')
 assert.equal((await api('/'+id)).data.status,'cancelled')
})
test('Model selects scoped tools and sees the results before answering',async t=>{
 const {api,wait,calls}=await fixture(t,'tools')
 const {id}=(await api('','POST',brief)).data
 const r=await wait(id)
 assert.equal(r.status,'review')
 assert.deepEqual(calls.map(c=>c.i),[0,0,1,2,2,3])
 assert.deepEqual(calls[1].ctx.toolResult.found,['S1'])
 assert.match(r.steps[2]['Alternative price scenarios'],/40 paying/)
 assert.match(r.steps[2]['Alternative price scenarios'],/20 paying/)
 assert.equal(r.usage[0].tool,'search_notes')
})
test('Disallow cross-role tools, arbitrary actions and invalid prices',()=>{
 assert.throws(()=>F.tool(1,{tool:'search_notes',query:'random'},{matchedNotes:[]},brief))
 assert.throws(()=>F.tool(2,{tool:'compare_prices',prices:[-5]},{},brief))
 assert.throws(()=>F.tool(2,{tool:'send_email'},{},brief))
})
