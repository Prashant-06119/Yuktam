'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http')
const {DatabaseSync}=require('node:sqlite')
const {createServer}=require('./server')
const {billing}=require('./cloud')
const {roles}=require('./workforce')
const plan={idea:'Help a student prepare for exams',audience:'college students',price:149,cost:35,fixed:4000,notes:'',workforce:true,search:true}
const one='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',two='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const env={NODE_ENV:'production',PUBLIC_ORIGIN:'https://release.example',SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'private-fixture',SUPABASE_PUBLISHABLE_KEY:'public-fixture',GEMINI_MODEL:'fixture',GEMINI_API_KEY:'fake-model',TAVILY_API_KEY:'fake-search',ADMIN_USER_IDS:one}
function fixtures(t){
  const requests=[],store=new Map(),real=global.fetch
  t.after(()=>{global.fetch=real})
  global.fetch=async(url,opts)=>{
    const u=new URL(url),b=opts.body&&JSON.parse(opts.body)
    requests.push(u.hostname)
    if(u.pathname.startsWith('/auth/'))return Response.json({access_token:'test',user:{id:b.email.startsWith('a')?one:two,email:b.email}})
    if(u.pathname.endsWith('/yuktam_runs')){
      if(b){store.set(b.id,b);return new Response(null,{status:201})}
      const id=u.searchParams.get('id')?.slice(3)
      const owner=u.searchParams.get('owner').slice(3)
      if(id){assert.equal(store.get(id).owner,owner);store.delete(id);return new Response(null,{status:204})}
      return Response.json([...store.values()].filter(x=>x.owner===owner))
    }
    if(u.hostname==='api.tavily.com')return Response.json({results:[{url:'https://example.org/sample',title:'Source',content:'An example only'}]})
    if(u.hostname==='generativelanguage.googleapis.com'){
      const system=b.messages[0].content
      const role=roles.find(x=>system.startsWith('You are YUKTAM: '+x.name+'.'))
      let response
      if(role){
        const ctx=JSON.parse(b.messages[1].content)
        assert.deepEqual(Object.keys(ctx.dependencies),role.depends)
        response=Object.fromEntries(role.fields.map(x=>[x,role.id+' test'+(ctx.context.sources.length?' [S10001]':'')]))
      }else response=require('./builder').sample({brief:plan})
      return Response.json({choices:[{message:{content:JSON.stringify(response)}}],usage:{prompt_tokens:100,completion_tokens:45}})
    }
    throw Error('Unexpected endpoint')
  }
  return {store,requests}
}
async function hosted(t,settings=env,file=':memory:'){
  const app=createServer(settings,file)
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
  t.after(()=>{if(app.listening)app.close()})
  let token=''
  const call=(route,cookie='',body,method=body?'POST':'GET')=>new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port:app.address().port,path:route,method,headers:{host:'release.example',origin:settings.PUBLIC_ORIGIN,'X-Founder':token,cookie}},res=>{
      const parts=[]
      res.on('data',chunk=>parts.push(chunk))
      res.on('end',()=>{
        const raw=Buffer.concat(parts).toString('utf8')
        resolve({status:res.statusCode,body:raw.startsWith('{')||raw==='null'?JSON.parse(raw):raw,cookie:res.headers['set-cookie']?.[0].split(';')[0],headers:res.headers})
      })
    });req.on('error',reject);req.end(body?JSON.stringify(body):undefined)
  })
  token=(await call('/api/config')).body.token
  const login=async name=>(await call('/api/auth/login','',{email:name+'@test.com',password:'placeholder'})).cookie
  async function wait(route,cookie){
    for(let i=0;i<60;i++){
      const {body}=await call(route,cookie)
      if(body.status!=='running')return body
      await new Promise(resolve=>setTimeout(resolve,10))
    }
    assert.fail('Background job stalled')
  }
  return {call,login,wait,close:()=>new Promise(resolve=>app.close(resolve))}
}
test('Hosted planner enforces identity, approvals, source use, quotas, ownership, sync, build and deletion',async t=>{
  const {requests,store}=fixtures(t)
  const {call,login,wait}=await hosted(t)
  assert.equal((await call('/api/workforce')).status,401)
  assert.equal((await call('/ready')).status,200)
  const a=await login('a'),b=await login('b')
  const start=await call('/api/runs',a,plan)
  assert.equal(start.status,201)
  const route='/api/runs/'+start.body.id
  const review=await wait(route,a)
  assert.equal(review.status,'review')
  assert.equal(review.steps.length,5)
  assert.equal(review.sources[0].id,'S10001')
  assert.match(review.steps[3]['Break-even'],/36 /)
  assert.equal(review.sync,'synced')
  assert.equal((await call('/api/workforce',a)).body.calls,5)
  assert.equal((await call('/api/workforce',b)).body,null)
  assert.equal((await call(route,b)).status,404)
  assert.equal((await call(route+'/approve',b,{})).status,404)
  assert.equal((await call(route+'/approve',a,{})).status,200)
  const done=await wait(route,a)
  assert.equal(done.status,'complete')
  assert.equal(done.steps.length,12)
  assert.equal(done.usage[11].input,100)
  assert.equal(requests.filter(x=>x==='api.tavily.com').length,1)
  assert.equal((await call(route+'/build',a,{})).status,200)
  assert.equal((await wait(route,a)).app.name,'Study sessions')
  assert.equal((await call('/api/config',a)).body.billing.used,1)
  assert.equal((await call('/api/admin',b)).status,403)
  const metrics=(await call('/api/admin',a)).body
  assert.equal(metrics.events.started,1)
  assert.ok(!JSON.stringify(metrics).includes(plan.idea))
  const fresh=await hosted(t),next=await fresh.login('a')
  assert.equal((await fresh.call('/api/runs',next)).body.list[0].steps.length,12)
  assert.equal((await call(route,a,null,'DELETE')).status,200)
  assert.equal(store.size,0)
})
test('SQLite restart restores pending review without running research again',async t=>{
  const {requests}=fixtures(t)
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yk-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const db=path.join(dir,'resume.sqlite'),s=await hosted(t,env,db),a=await s.login('a')
  const {body}=await s.call('/api/runs',a,plan),url='/api/runs/'+body.id
  assert.equal((await s.wait(url,a)).status,'review')
  await s.close()
  const next=await hosted(t,env,db),auth=await next.login('a')
  assert.equal((await next.call(url,auth)).body.steps.length,5)
  await next.call(url+'/approve',auth,{})
  assert.equal((await next.wait(url,auth)).steps.length,12)
  assert.equal(requests.filter(x=>x==='api.tavily.com').length,1)
  await next.close()
})
test('Invitation filter and global allowance work across both planner endpoints',async t=>{
  fixtures(t)
  const {call,login,wait}=await hosted(t,{...env,BETA_EMAILS:'a@test.com',MAX_DAILY_RUNS:'1'})
  assert.equal(await login('b'),undefined)
  const a=await login('a')
  const started=await call('/api/workforce',a,{brief:plan.idea})
  assert.equal(started.status,201)
  const r=await wait('/api/runs/'+started.body.id,a)
  assert.equal(r.status,'review')
  assert.equal((await call('/api/runs',a,plan)).status,429)
  assert.equal((await call('/api/config',a)).body.billing.used,1)
})
test('Rejects invented evidence, empty and unverified market citations',()=>{
 const {validCitations}=require('./planner')
 const sources=[{id:'S7'}]
 assert.equal(validCitations({Evidence:'ok [S7]'},'market',sources),true)
 assert.equal(validCitations({Evidence:'[S8]'},'market',sources),false)
 assert.equal(validCitations({Evidence:'uncited'},'market',sources),false)
})
test('Live billing is opt-in, refuses mismatched plans and isolates test data',async t=>{
 const db=new DatabaseSync(':memory:')
 const previous=global.fetch
 t.after(()=>{db.close();global.fetch=previous})
 const settings={...env,BILLING_MODE:'live',RAZORPAY_KEY_ID:'rzp_live_fixture',RAZORPAY_KEY_SECRET:'fixture',RAZORPAY_PLAN_ID:'plan_test',RAZORPAY_WEBHOOK_SECRET:'fixture',MONTHLY_PRICE_PAISE:'10000',BILLING_TERMS_URL:'https://release.example/terms'}
 assert.throws(()=>billing(settings,db,true))
 const pay=billing({...settings,ENABLE_LIVE_BILLING:'yes'},db,true)
 let submits=0
 global.fetch=async(url,options)=>{
   if(options.method==='POST')submits++
   return Response.json({id:'plan_test',period:'monthly',interval:1,item:{currency:'INR',amount:999}})
 }
 await assert.rejects(pay.change(one,'subscribe'),/mismatch/)
 assert.equal(submits,0)
 assert.throws(()=>billing({...settings,BILLING_MODE:'test',RAZORPAY_KEY_ID:'rzp_test_fixture'},db,true))
})
test('Generated source includes an executable SQLite app and rejects stale updates',async t=>{
 const builder=require('./builder'),starter=require('./starter')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'starter-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const files=starter.files(builder.sample({brief:plan}),'demo','Landing','Report')
 for(const [name,text] of Object.entries(files))fs.writeFileSync(path.join(dir,name),text)
 const {spawnSync}=require('node:child_process')
 const result=spawnSync(process.execPath,['--test','app.test.js'],{cwd:dir,encoding:'utf8',timeout:8000})
 assert.equal(result.status,0,result.stdout)
 const zip=Buffer.from(await starter.archive(builder.sample({brief:plan}),'demo','Landing','Report').arrayBuffer())
 assert.equal(zip.readUInt32LE(0),0x04034b50)
 assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50)
 assert.equal(zip.readUInt16LE(zip.length-12),Object.keys(files).length)
})

test('Hosted preflight rejects offline settings, missing volume, no model and missing auth',t=>{
  const {preflight}=require('./maintenance')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yk-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const ready={...env,DB_PATH:path.join(dir,'pilot.sqlite')}
  assert.throws(()=>preflight({}),/production/)
  assert.throws(()=>preflight(env),/DB_PATH/)
  assert.throws(()=>preflight({...ready,GEMINI_MODEL:'',GEMINI_API_KEY:''}),/model/)
  assert.throws(()=>preflight({...ready,SUPABASE_SECRET_KEY:''}),/Supabase/)
  preflight(ready)
  assert.equal(fs.existsSync(ready.DB_PATH),false)
})
test('Backup can restore committed project data from an open WAL database',async t=>{
  const {snapshot}=require('./maintenance')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yk-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const src=path.join(dir,'pilot.sqlite')
  const db=new DatabaseSync(src)
  t.after(()=>db.close())
  db.exec("PRAGMA journal_mode=WAL;CREATE TABLE runs(id TEXT,owner TEXT,body TEXT); INSERT INTO runs VALUES('1','user','saved')")
  const file=await snapshot(src,path.join(dir,'backups'))
  db.exec('DELETE FROM runs')
  const restored=new DatabaseSync(file,{readOnly:true})
  t.after(()=>restored.close())
  assert.equal(restored.prepare('SELECT body FROM runs').get().body,'saved')
})
test('A slow sync cannot restore a deleted project',async t=>{
  fixtures(t)
  const s=await hosted(t),a=await s.login('a')
  const {body}=await s.call('/api/runs',a,plan),route='/api/runs/'+body.id
  await s.wait(route,a)
  const before=global.fetch
  let captured,release
  const paused=new Promise(ok=>{captured=ok})
  const resume=new Promise(ok=>{release=ok})
  global.fetch=async(url,opts)=>{
    const response=await before(url,opts)
    if(opts.method==='GET'&&url.includes('yuktam_runs')){captured();await resume}
    return response
  }
  const listing=s.call('/api/runs',a)
  await paused
  try{assert.equal((await s.call(route,a,null,'DELETE')).status,200)}finally{release()}
  assert.deepEqual((await listing).body.list,[])
  assert.equal((await s.call(route,a)).status,404)
})
