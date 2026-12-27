'use strict'
// This maintained test suite is shipped with every generated app. It executes only
// the trusted generic runtime, with a memory database and synthetic accounts.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const make=require('./server'),V=require('./venture')
test('Generated product: contract, authentication, records, isolation and backup migration',async t=>{
  const spec=V.validate(JSON.parse(fs.readFileSync(path.join(__dirname,'product.json'),'utf8')))
  assert.ok(V.qa(spec,'acceptance').length>=5)
  const app=make({file:':memory:',spec})
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
  t.after(()=>new Promise(resolve=>app.close(resolve)))
  const origin='http://127.0.0.1:'+app.address().port,base=origin+'/api/apps/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const get=async(route,cookie='')=>fetch(base+route,{headers:{Cookie:cookie}})
  const post=(route,body,cookie='')=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json','X-Founder':'founder-v1',Origin:origin,Cookie:cookie},body:JSON.stringify(body)})
  assert.equal((await fetch(origin+'/health')).status,200)
  assert.equal((await get('/records')).status,401)
  async function signup(email){const res=await post('/auth/signup',{email,password:'synthetic-test-1234'});assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0]}
  const a=await signup('acceptance-a@example.test'),b=await signup('acceptance-b@example.test')
  let state=await (await get('/records',a)).json()
  const seed=c=>c.fields.map(f=>f.type==='number'?2:f.type==='boolean'?false:f.type==='email'?'test@example.test':f.type==='date'?'2026-12-27':f.type==='choice'?f.options[0]:'Synthetic')
  async function change(body,status=200){
    const res=await post('/records',{rev:state.rev,...body},a)
    assert.equal(res.status,status)
    const result=await res.json()
    if(status===200)state=result
    return result
  }
  for(let i=0;i<spec.collections.length;i++){
    const c=spec.collections[i],values=seed(c)
    values[0]='Acceptance '+i
    const originalRev=state.rev
    await change({collection:i,op:'add',values})
    const record=state.rows[i].find(r=>r.values[0]===values[0])
    assert.deepEqual(record.values,V.row(c,values))
    assert.equal((await post('/records',{collection:i,op:'add',values,rev:originalRev},a)).status,409)
    await change({collection:i,op:'edit',id:record.id,values:['Edited '+i,...values.slice(1)]})
    assert.equal(state.rows[i].find(r=>r.id===record.id).values[0],'Edited '+i)
    await change({collection:i,op:'delete',id:record.id})
    assert.ok(!state.rows[i].some(r=>r.id===record.id))
    const before=state.rev
    await change({collection:i,op:'import',values:[values,[]]},400)
    assert.equal((await (await get('/records',a)).json()).rev,before)
    const result=await change({collection:i,op:'import',values:[values,values]})
    assert.equal(result.added,1);assert.equal(result.skipped,1)
  }
  assert.deepEqual((await (await get('/records',b)).json()).rows,spec.collections.map(()=>[]))
  assert.equal((await post('/auth/logout',{},a)).status,200)
  assert.equal((await get('/records',a)).status,401)
})
