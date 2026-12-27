'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {handler}=require('./api/dispatch')
const {roles}=require('./workforce')
const F=require('./engine')
const brief={idea:'Help students finish study sessions',audience:'Indian students',notes:'',price:149,cost:35,fixed:4000}
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-public',SUPABASE_SECRET_KEY:'test-private',NVIDIA_API_KEY:'test-model',NVIDIA_MODEL:'fixture',BETA_EMAILS:'founder@example.org,other@example.org'}
const ids=['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb']
async function call(route,body,session='',settings=env,origin='https://app.test',method=body?'POST':'GET'){
  const headers={}
  let data
  const res={setHeader:(k,v)=>{headers[k]=v},end:v=>{data=JSON.parse(v)}}
  await handler({url:'/api/dispatch?route='+route,headers:{host:'app.test',origin,'x-founder':'founder-v1',cookie:session},method,body:structuredClone(body)},res,settings)
  return {data,status:res.statusCode,headers}
}
function fixture(t){
  const prev=global.fetch
  t.after(()=>{global.fetch=prev})
  const store=new Map()
  global.fetch=async(url,o)=>{
    const u=new URL(url),q=u.searchParams,b=o.body&&JSON.parse(o.body)
    if(u.pathname==='/auth/v1/token')return Response.json({user:{id:ids[0],email:b.email},access_token:'access',expires_in:3600})
    if(u.pathname==='/auth/v1/user'){
      const other=o.headers.Authorization==='Bearer other'
      return Response.json({id:ids[+other],email:other?'other@example.org':'founder@example.org'})
    }
    if(u.pathname.endsWith('/yuktam_daily'))return Response.json([])
    if(u.pathname.endsWith('/yuktam_start')){
      if(store.size>=3)return Response.json(false)
      store.set(b.p_run.id,{owner:b.p_owner,body:b.p_run})
      return Response.json(true)
    }
    if(u.pathname.endsWith('/yuktam_runs')){
      const matches=[...store.values()].filter(x=>q.get('owner')==='eq.'+x.owner&&(!q.get('id')||q.get('id')==='eq.'+x.body.id))
      if(o.method==='PATCH'){
        const row=matches[0]
        if(!row||'eq.'+row.body.rev!==q.get('body->>rev'))return Response.json([])
        row.body=b.body
      }
      if(o.method==='DELETE')for(const row of matches)store.delete(row.body.id)
      return Response.json(matches)
    }
    if(u.hostname==='integrate.api.nvidia.com'){
      const prompt=b.messages[0].content
      const role=roles.find(x=>prompt.startsWith('You are YUKTAM: '+x.name+'.'))
      const i=F.roles.findIndex(x=>prompt.startsWith('You are YUKTAM’s '+x[0]+'.'))
      const fields=role?.fields||F.fields[i]
      const out=prompt.startsWith('Generate a realistic')?require('./venture').sample({brief}):fields?Object.fromEntries(fields.map(x=>[x,'Fixture'])):require('./builder').sample({brief})
      return Response.json({choices:[{message:{content:JSON.stringify(out)}}]})
    }
    throw Error('Unexpected network request')
  }
}
test('Vercel builds public pages and excludes backend code, keys and databases',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yuktam-site-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  require('./build-web')(dir,'https://app.test')
  const files=fs.readdirSync(dir,{recursive:true})
  for(const name of ['index','studio','workforce','login','signup','dashboard','founder','product-preview'])assert.ok(files.includes(name+'.html'))
  for(const file of files)assert.doesNotMatch(file,/\.env|\.sqlite|\.sql$|server\.js|cloud\.js|dispatch\.js|\.test\.js$/)
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8'),/dashboard|signup|login|founder/)
  for(const r of require('./vercel.json').redirects)assert.ok(fs.existsSync(path.join(dir,decodeURI(r.destination)+'.html')))
})
test('Vercel guest mode hides credentials and fails closed on cross-origin writes',async()=>{
  const {data}=await call('config',null,'',{})
  assert.equal(data.cloud,false)
  assert.equal((await call('ready',null,'',{})).status,503)
  assert.equal((await call('runs',brief,'',env,'https://different.test')).status,403)
  assert.equal((await call('auth/signup',{email:'other@test.org',password:'testing123'})).status,403)
  assert.equal((await call('runs',brief)).status,401)
  assert.doesNotMatch(JSON.stringify((await call('config')).data),/test-private|test-model/)
})
for(const workforce of [false,true])test('Vercel end to end with simulated vendors, '+(workforce?12:5)+' roles',async t=>{
  fixture(t)
  const session=await call('auth/login',{email:'founder@example.org',password:'testing123'})
  const cookie=session.headers['Set-Cookie']
  assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/)
  const send=async(route,body)=>{const r=await call(route,body,cookie);assert.ok(r.status<300,JSON.stringify(r.data));return r.data}
  let run=await send('runs',{...brief,workforce})
  const base='runs/'+run.id
  assert.equal((await call(base,null,'__Host-yk=other')).status,404)
  assert.equal((await call(base+'/approve',{},cookie)).status,409)
  const advance=rev=>send(base+'/advance',{rev})
  const first=run.rev
  run=await advance(first)
  assert.equal(run.steps.length,1)
  assert.equal((await advance(first)).steps.length,1)
  for(let i=0;i<5&&run.status==='running';i++)run=await advance(run.rev)
  assert.equal(run.status,'review')
  assert.equal(run.steps.length,workforce?5:4)
  run=await send(base+'/approve',{})
  for(let i=0;i<8&&run.status==='running';i++)run=await advance(run.rev)
  assert.equal(run.status,'complete')
  assert.equal(run.steps.length,workforce?12:5)
  run=await send(base+'/build',{})
  assert.ok((await advance(run.rev)).app)
  assert.equal((await send('runs')).list.length,1)
  for(let i=0;i<2;i++)await send('runs',brief)
  assert.equal((await call('runs',brief,cookie)).status,429)
  assert.equal((await call(base,null,cookie,env,'https://app.test','DELETE')).status,200)
  assert.equal((await call(base,null,cookie)).status,404)
})
test('Vercel guest project history uses browser data when accounts are disabled',async()=>{
  const source=fs.readFileSync('ui.js','utf8')
  const body=source.slice(source.indexOf("$('history').onclick"),source.indexOf('// Animated projection'))
  const button={},container={append(){}}
  let popupTitle=''
  const context={$:id=>id==='history'?button:container,invoke:f=>f(),popup:title=>{popupTitle=title},cache:[],el:()=>({}),location:{protocol:'https:'},config:(await call('config',null,'',{})).data,api:()=>assert.fail('Guests must not request cloud history')}
  require('node:vm').runInNewContext(body,context)
  await button.onclick()
  assert.equal(popupTitle,'Projects')
})
test('Vercel test checkout blocks live keys and refreshes provider status on signed events',async t=>{
  const sandbox=require('./sandbox-billing')
  const keys={...env,BILLING_MODE:'test',RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'fixture',RAZORPAY_WEBHOOK_SECRET:'fixture',RAZORPAY_PLAN_ID:'plan_fixture'}
  let row
  const rest=async(path,method,data)=>{
    if(method==='POST')row=data
    if(method==='PATCH'){assert.ok(path.endsWith(row.rev));row={...row,...data}}
    return row?[structuredClone(row)]:[]
  }
  assert.equal(sandbox({...keys,RAZORPAY_KEY_ID:'rzp_live_fixture'},rest).enabled,false)
  assert.equal(sandbox({...keys,BETA_EMAILS:''},rest).enabled,false)
  const checkout=sandbox(keys,rest)
  const previous=global.fetch
  t.after(()=>{global.fetch=previous})
  const sub={id:'sub_fixture',plan_id:'plan_fixture',status:'created',short_url:'https://rzp.io/sample'}
  global.fetch=async(url,o)=>{
    if(url.endsWith('/cancel'))sub.status='cancelled'
    return Response.json(sub)
  }
  await checkout.change(ids[0],'subscribe')
  assert.equal((await checkout.account(ids[0],1)).limit,3)
  Object.assign(sub,{status:'active',current_end:Math.floor(Date.now()/1000)+1800,paid_count:1})
  const raw=Buffer.from(JSON.stringify({payload:{subscription:{entity:sub}}}))
  const sig=require('node:crypto').createHmac('sha256','fixture').update(raw).digest('hex')
  function event(signature){
    const stream=require('node:stream').Readable.from([raw])
    stream.headers={'x-razorpay-signature':signature}
    return stream
  }
  await assert.rejects(checkout.webhook(event('wrong')),/signature/)
  await checkout.webhook(event(sig))
  await checkout.webhook(event(sig))
  assert.equal((await checkout.account(ids[0],1)).limit,30)
  await checkout.change(ids[0],'cancel')
  assert.equal((await checkout.account(ids[0],1)).limit,3)
})
test('Exported pilots adapt to different customer workflows',()=>{
  const builder=require('./builder')
  for(const [idea,item] of [['Manage appointment bookings','Customer'],['Follow up client proposals','Client'],['Count retail stock','Product'],['Daily meal pickup','Order']]){
    const spec=builder.sample({brief:{idea,audience:'Teams'}})
    assert.equal(spec.item,item)
    assert.equal(builder.qa(spec,'pilot').length,4)
  }
})

test('Approved full workforce automatically builds a checked product in one additional resumable step',async t=>{
  fixture(t)
  const cookie=(await call('auth/login',{email:'founder@example.org',password:'testing123'})).headers['Set-Cookie']
  const send=async(route,body)=>{const r=await call(route,body,cookie);assert.ok(r.status<300,JSON.stringify(r.data));return r.data}
  let run=await send('runs',{...brief,workforce:true,ventureAuto:true})
  const base='runs/'+run.id
  for(let i=0;i<5;i++)run=await send(base+'/advance',{rev:run.rev})
  assert.equal(run.status,'review');assert.equal(run.venture,undefined)
  run=await send(base+'/approve',{})
  for(let i=0;i<7;i++)run=await send(base+'/advance',{rev:run.rev})
  assert.equal(run.status,'running');assert.equal(run.ventureBuilding,true);assert.equal(run.steps.length,12)
  run=await send(base+'/advance',{rev:run.rev})
  assert.equal(run.status,'complete');assert.equal(run.ventureBuilding,false);assert.ok(run.venture.collections.length>1)
  assert.ok(run.ventureChecks.includes('Compiled JavaScript syntax'))
  assert.equal(run.usage.length,13)
  assert.deepEqual((await send(base)).venture,run.venture)
})
