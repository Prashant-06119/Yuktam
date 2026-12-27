'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm')
const V=require('./venture')
test('Full-stack export starts from generated files; two real accounts, private persistence, automations and CAS',async t=>{
  const bundle=require('./product-pack')()
  const files=vm.runInNewContext(bundle+'ProductPack')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yk-generated-'))
  const spec=V.validate({...V.sample({brief:{idea:'Study planner',audience:'Students'}}),automations:[{source:0,field:3,equals:'Completed',target:1,values:[{copy:0},{copy:2},{value:'Ready'}]}]})
  for(const [name,body] of Object.entries({...files,'product.json':JSON.stringify(spec)}))fs.writeFileSync(path.join(dir,name),body)
  const app=require(path.join(dir,'server.js'))({file:':memory:'})
  await new Promise(ok=>app.listen(0,'127.0.0.1',ok))
  t.after(async()=>{await new Promise(ok=>app.close(ok));fs.rmSync(dir,{recursive:true,force:true})})
  const root='http://127.0.0.1:'+app.address().port,base=root+'/api/apps/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  assert.equal((await fetch(root)).status,200)
  assert.equal((await fetch(root+'/venture.js')).status,200)
  assert.equal((await fetch(base+'/records')).status,401)
  const post=(route,b,cookie='',origin=root)=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json','X-Founder':'founder-v1',Origin:origin,Cookie:cookie},body:JSON.stringify(b)})
  const login=async email=>{const res=await post('/auth/signup',{email,password:'test-password-123'});assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0]}
  const a=await login('a@example.test'),b=await login('b@example.test')
  const record={rev:null,collection:0,op:'add',values:['Math',30,'2026-12-27','Completed']}
  assert.equal((await post('/records',record,a,'https://different.test')).status,403)
  const saved=await (await post('/records',record,a)).json()
  assert.equal(saved.rows[0].length,1);assert.equal(saved.rows[1].length,1)
  assert.equal((await post('/records',record,a)).status,409)
  const other=await (await fetch(base+'/records',{headers:{Cookie:b}})).json()
  assert.deepEqual(other.rows,[[],[]])
  assert.equal((await post('/auth/logout',{},a)).status,200)
  assert.equal((await fetch(base+'/records',{headers:{Cookie:a}})).status,401)
})
