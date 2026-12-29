'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {handler}=require('./api/dispatch')
const {createHmac}=require('node:crypto')
const {roles}=require('./workforce')
const F=require('./engine')
const brief={idea:'Help students finish study sessions',audience:'Indian students',notes:'',price:149,cost:35,fixed:4000}
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-public',SUPABASE_SECRET_KEY:'test-private',NVIDIA_API_KEY:'test-model',NVIDIA_MODEL:'fixture',BETA_EMAILS:'founder@example.org,other@example.org'}
const ids=['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb']
async function call(route,body,session='',settings=env,origin='https://app.test',method=body?'POST':'GET',signature){
  const headers={}
  let data
  const res={setHeader:(k,v)=>{headers[k]=v},end:v=>{data=JSON.parse(v)}}
  await handler({url:'/api/dispatch?route='+route,headers:{host:'app.test',origin,'x-founder':'founder-v1',cookie:session,'x-yuktam-signature':signature},method,body:structuredClone(body)},res,settings)
  return {data,status:res.statusCode,headers}
}
function fixture(t){
  const prev=global.fetch
  t.after(()=>{global.fetch=prev})
  const store=new Map(),apps=new Map(),workspaces=new Map(),feedback=new Map()
  global.fetch=async(url,o)=>{
    const u=new URL(url),q=u.searchParams,b=o.body&&JSON.parse(o.body)
    if(u.pathname==='/auth/v1/token')return Response.json({user:{id:ids[0],email:b.email},access_token:b.email==='other@example.org'?'other':'access',expires_in:3600})
    if(u.pathname==='/auth/v1/user'){
      const other=o.headers.Authorization==='Bearer other'
      return Response.json({id:ids[+other],email:other?'other@example.org':'founder@example.org'})
    }
    if(u.pathname.endsWith('/yuktam_daily'))return Response.json([])
    if(u.pathname.endsWith('/yuktam_import')){
      if(!store.has(b.p_run.id))store.set(b.p_run.id,{owner:b.p_owner,body:b.p_run})
      return Response.json(true)
    }
    if(u.pathname.endsWith('/yuktam_next_work')){
      const r=[...store.values()].find(x=>x.body.background&&(x.body.status==='running'&&!(x.body.busyUntil>Date.now())||x.body.status==='complete'&&x.body.growthAuto&&!x.body.growthDraft&&(x.body.growthCycles||0)<2&&[...feedback.entries()].filter(([k,v])=>k.startsWith([...apps.values()].find(a=>a.run_id===x.body.id)?.id+'/')&&v.ai_consent&&Date.parse(v.updated_at)>(x.body.growthCursor||0)).length>=3))
      return Response.json(r?[{owner:r.owner,id:r.body.id,body:r.body}]:[])
    }
    if(u.pathname.endsWith('/yuktam_auto_publish')){
      const r=store.get(b.p_run)
      if(!r||r.owner!==b.p_owner||r.body.rev!==b.p_old||!r.body.publishPending||!r.body.autoPublish||!r.body.plan.approved||r.body.status!=='running')return Response.json(null)
      apps.set(b.p_id,{id:b.p_id,owner:b.p_owner,run_id:b.p_run,spec:b.p_spec,active:true,created_at:new Date().toISOString()})
      Object.assign(r.body,{status:'complete',publishPending:false,rev:b.p_new,autoPublication:'live',publicationId:b.p_id})
      return Response.json(r.body)
    }
    if(u.pathname.endsWith('/yuktam_growth_copy')){
      const r=store.get(b.p_run),p=[...apps.values()].find(x=>x.run_id===b.p_run&&x.owner===b.p_owner)
      if(!r||!p||r.body.rev!==b.p_old)return Response.json(null)
      const copy=b.p_undo?p.previous_copy:b.p_draft
      if(!copy)return Response.json(null)
      p.previous_copy=b.p_undo?null:{headline:p.spec.headline,description:p.spec.description}
      Object.assign(p.spec,copy);Object.assign(r.body.venture,copy);r.body.rev=b.p_new
      if(!b.p_undo){r.body.lastGrowthDraft=r.body.growthDraft;delete r.body.growthDraft}
      return Response.json(r.body)
    }
    if(u.pathname.endsWith('/yuktam_publish')){
      const existing=[...apps.values()].find(x=>x.owner===b.p_owner&&x.run_id===b.p_run)
      if(existing){existing.active=true;return Response.json(existing.id)}
      if(![...store.values()].some(x=>x.owner===b.p_owner&&x.body.id===b.p_run&&x.body.venture&&x.body.status==='complete'))return Response.json(null)
      apps.set(b.p_id,{id:b.p_id,owner:b.p_owner,run_id:b.p_run,spec:b.p_spec,active:true,created_at:new Date().toISOString()})
      return Response.json(b.p_id)
    }
    if(u.pathname.endsWith('/yuktam_products')){
      const matches=[...apps.values()].filter(x=>(!q.has('id')||q.get('id')==='eq.'+x.id)&&(!q.has('owner')||q.get('owner')==='eq.'+x.owner)&&(!q.has('run_id')||q.get('run_id')==='eq.'+x.run_id)&&(!q.has('active')||q.get('active')==='eq.'+x.active))
      if(o.method==='PATCH')matches.forEach(x=>Object.assign(x,b))
      return Response.json(matches)
    }
    if(u.pathname.endsWith('/yuktam_product_data')){
      const key=q.get('app_id')?.slice(3)+'/'+q.get('user_id')?.slice(3)
      const ws=workspaces.get(key)
      return Response.json(ws?[ws]:[])
    }
    if(u.pathname.endsWith('/yuktam_product_write')){
      const key=b.p_app+'/'+b.p_user
      if(!apps.get(b.p_app)?.active||(workspaces.get(key)?.rev||null)!==b.p_old)return Response.json(false)
      workspaces.set(key,{rev:b.p_new,records:b.p_records})
      return Response.json(true)
    }
    if(u.pathname.endsWith('/yuktam_share_feedback_v2')){
      if(!apps.get(b.p_app)?.active)return Response.json(false)
      feedback.set(b.p_app+'/'+b.p_user,{rating:b.p_rating,note:b.p_note,ai_consent:b.p_ai,updated_at:new Date().toISOString()})
      return Response.json(true)
    }
    if(u.pathname.endsWith('/yuktam_product_feedback')){
      const prefix=q.get('app_id')?.slice(3)+'/'
      return Response.json([...feedback.entries()].filter(([k])=>k.startsWith(prefix)&&(!q.has('user_id')||k===prefix+q.get('user_id').slice(3))).map(([,v])=>v).filter(v=>!q.has('ai_consent')||v.ai_consent&&Date.parse(v.updated_at)>Date.parse(q.get('updated_at').slice(3))))
    }
    if(u.pathname.endsWith('/yuktam_product_metrics')){
      const count=[...workspaces.keys()].filter(k=>k.startsWith(b.p_app+'/')).length
      return Response.json({workspaces:count,active7d:count})
    }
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
      const out=prompt.startsWith('You are the Yuktam custom product engineer')?require('./custom-code-fixture'):prompt.startsWith('You are the Yuktam growth specialist')?{headline:'Improved headline',description:'Clearer existing product description',insight:'Feedback suggests clearer onboarding.',email:'Draft invitation',social:'Draft social copy',experiment:'Test with willing customers.'}:prompt.startsWith('Generate a realistic')?require('./venture').sample({brief}):fields?Object.fromEntries(fields.map(x=>[x,'Fixture'])):require('./builder').sample({brief})
      return Response.json({choices:[{message:{content:JSON.stringify(out)}}]})
    }
    throw Error('Unexpected network request')
  }
  return {store,apps,feedback,workspaces}
}
test('Vercel builds public pages and excludes backend code, keys and databases',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yuktam-site-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  require('./build-web')(dir,'https://app.test')
  const files=fs.readdirSync(dir,{recursive:true})
  for(const name of ['index','studio','workforce','login','signup','dashboard','settings','founder','product-preview','product-studio','app','agents','how-it-works','templates','pricing','integrations','terms'])assert.ok(files.includes(name+'.html'))
  for(const file of files)assert.doesNotMatch(file,/\.env|\.sqlite|\.sql$|server\.js|cloud\.js|dispatch\.js|\.test\.js$/)
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8'),/dashboard|settings|signup|login|founder|product-studio/)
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

test('A hosted product has public-safe metadata, separate customer records, CAS, usage counts and pause',async t=>{
  fixture(t)
  const cfg={...env,NVIDIA_MODEL:undefined}
  const founder='__Host-yk=access',otherFounder='__Host-yk=other'
  const id=require('node:crypto').randomUUID()
  const spec=require('./venture').sample({brief})
  spec.launch.positioning='PRIVATE LAUNCH NOTES'
  const imported=await call('runs/import',{id,brief,venture:spec},founder,cfg)
  assert.equal(imported.status,201);assert.equal(imported.data.mode,'Hosted template')
  const base='runs/'+id
  assert.equal((await call(base+'/publish',{confirm:true},otherFounder,cfg)).status,404)
  assert.equal((await call(base+'/publish',{},founder,cfg)).status,400)
  const release=await call(base+'/publish',{confirm:true},founder,cfg)
  assert.equal(release.status,200)
  const product=release.data.publication.id,app='apps/'+product
  const publicPage=await call(app,null,'',cfg)
  assert.equal(publicPage.status,200);assert.doesNotMatch(JSON.stringify(publicPage.data),/PRIVATE LAUNCH NOTES|founder@example|aaaaaaaa/)
  assert.equal((await call(app+'/records',null,'',cfg)).status,401)
  const a=await call(app+'/auth/login',{email:'founder@example.org',password:'testing123'},'',cfg)
  const b=await call(app+'/auth/login',{email:'other@example.org',password:'testing123'},'',cfg)
  assert.match(a.headers['Set-Cookie'],/^__Host-ykp=/)
  const ca=a.headers['Set-Cookie'],cb=b.headers['Set-Cookie']
  const write={rev:null,collection:0,op:'add',values:['Physics',60,'2026-12-27','Planned']}
  assert.equal((await call(app+'/records',write,ca,cfg,'https://evil.test')).status,403)
  const saved=await call(app+'/records',write,ca,cfg)
  assert.equal(saved.status,200);assert.equal(saved.data.rows[0].length,1)
  assert.equal((await call(app+'/records',null,cb,cfg)).data.rows[0].length,0)
  assert.equal((await call(app+'/records',write,ca,cfg)).status,409)
  assert.equal((await call(app+'/records',{...write,rev:saved.data.rev,values:[]},ca,cfg)).status,400)
  const change={rev:saved.data.rev,collection:0,op:'edit',id:saved.data.rows[0][0].id,values:['Physics',90,'2026-12-27','Completed']}
  const edited=await call(app+'/records',change,ca,cfg)
  assert.equal(edited.data.rows[0][0].values[1],90)
  const batch=await call(app+'/records',{rev:edited.data.rev,collection:0,op:'import',values:[edited.data.rows[0][0].values,['Chemistry',20,'2026-12-27','Planned']]},ca,cfg)
  assert.equal(batch.status,200);assert.equal(batch.data.added,1);assert.equal(batch.data.skipped,1)
  assert.equal((await call(app+'/records',{rev:batch.data.rev,collection:0,op:'import',values:[['Invalid']]},ca,cfg)).status,400)
  assert.equal((await call(app+'/records',null,ca,cfg)).data.rev,batch.data.rev)
  assert.equal((await call(base+'/publication',null,founder,cfg)).data.publication.workspaces,1)
  assert.equal((await call(app+'/feedback',{rating:5,note:'Useful',consent:false},cb,cfg)).status,400)
  assert.equal((await call(app+'/feedback',{rating:5,note:'Useful',consent:true},cb,cfg)).status,200)
  assert.equal((await call(app+'/feedback',null,ca,cfg)).data.feedback,null)
  const feedback=await call(base+'/feedback',null,founder,cfg)
  assert.equal(feedback.data.feedback[0].note,'Useful')
  assert.equal((await call(base+'/feedback',null,otherFounder,cfg)).status,404)

  assert.equal((await call(base+'/pause',{},founder,cfg)).data.publication.active,false)
  assert.equal((await call(app,null,'',cfg)).status,404)
  assert.equal((await call(base,null,founder,cfg,'https://app.test','DELETE')).status,409)
  const again=await call(base+'/publish',{confirm:true},founder,cfg)
  assert.equal(again.data.publication.id,product)
  assert.equal((await call(app+'/records',null,ca,cfg)).data.rows[0][0].values[1],90)
})
test('Background worker advances opted-in projects without a browser and stops at approval',async t=>{
  fixture(t)
  const cfg={...env,WORKER_SECRET:'a'.repeat(64)},cookie='__Host-yk=access'
  const run=(await call('runs',{...brief,workforce:true,ventureAuto:true,background:true},cookie,cfg)).data
  assert.equal(run.background,true)
  assert.equal((await call('worker',{},'',cfg,'','POST','Bearer '+'b'.repeat(64))).status,403)
  const sign=b=>createHmac('sha256',cfg.WORKER_SECRET).update(b.id+':'+b.rev+':'+b.expires).digest('hex')
  const fetchBody=async()=>{const r=(await call('runs/'+run.id,null,cookie,cfg)).data;return {id:r.id,rev:r.rev,expires:Math.floor(Date.now()/1000)+120}}
  const dispatch=(b,signature=sign(b))=>call('worker',b,'',cfg,'','POST',signature)
  const tick=async()=>dispatch(await fetchBody())
  const first=await fetchBody()
  assert.equal((await dispatch(first,'0'.repeat(64))).status,403)
  assert.equal((await dispatch({...first,expires:Math.floor(Date.now()/1000)-1})).status,403)
  assert.equal((await dispatch({...first,expires:Math.floor(Date.now()/1000)+300})).status,403)
  assert.equal((await dispatch(first)).data.processed,true)
  assert.equal((await dispatch(first)).data.processed,false)
  for(let i=0;i<4;i++)assert.equal((await tick()).data.processed,true)
  assert.equal((await tick()).data.processed,false)
  let latest=(await call('runs/'+run.id,null,cookie,cfg)).data
  assert.equal(latest.status,'review');assert.equal(latest.steps.length,5)
  await call('runs/'+run.id+'/approve',{},cookie,cfg)
  for(let i=0;i<8;i++)assert.equal((await tick()).data.processed,true)
  latest=(await call('runs/'+run.id,null,cookie,cfg)).data
  assert.equal(latest.status,'complete');assert.ok(latest.venture)
  assert.equal(latest.usage.length,13);assert.equal((await tick()).data.processed,false)
})

test('Explicit scope approval enables atomic auto-publication and opt-in growth draft, copy apply and rollback',async t=>{
  const state=fixture(t),cfg={...env,WORKER_SECRET:'a'.repeat(64)},cookie='__Host-yk=access'
  const run=(await call('runs',{...brief,workforce:true,ventureAuto:true,background:true,autoPublish:true,growthAuto:true},cookie,cfg)).data
  const base='runs/'+run.id
  const get=async()=>(await call(base,null,cookie,cfg)).data
  const tick=async()=>{const r=await get(),b={id:r.id,rev:r.rev,expires:Math.floor(Date.now()/1000)+120};return call('worker',b,'',cfg,'','POST',createHmac('sha256',cfg.WORKER_SECRET).update(b.id+':'+b.rev+':'+b.expires).digest('hex'))}
  for(let i=0;i<5;i++)assert.equal((await tick()).data.processed,true)
  assert.equal((await get()).status,'review');assert.equal(state.apps.size,0)
  assert.equal((await tick()).data.processed,false)
  await call(base+'/approve',{publishApproved:true,growthApproved:true},cookie,cfg)
  for(let i=0;i<8;i++)assert.equal((await tick()).data.processed,true)
  assert.equal((await get()).publishPending,true);assert.equal(state.apps.size,0)
  assert.equal((await tick()).data.processed,true)
  let r=await get();assert.equal(r.autoPublication,'live');assert.equal(r.status,'complete')
  const product=r.publicationId,old=r.venture.headline
  assert.equal((await call(base+'/offer',{confirm:true,label:'₹499',link:'https://evil.test/checkout'},cookie,cfg)).status,400)
  assert.equal((await call(base+'/offer',{confirm:true,label:'₹499',link:'https://buy.stripe.com/test_example'},cookie,cfg)).status,200)
  assert.match((await call('apps/'+product,null,'',cfg)).data.offer.link,/buy.stripe.com/)
  for(let i=0;i<3;i++)state.feedback.set(product+'/fixture'+i,{rating:4,note:'Better onboarding',updated_at:new Date().toISOString(),ai_consent:i!==2})
  assert.equal((await tick()).data.processed,false)
  state.feedback.get(product+'/fixture2').ai_consent=true
  assert.equal((await tick()).data.processed,true);assert.equal((await get()).growthBuilding,true)
  assert.equal((await tick()).data.processed,true);r=await get();assert.equal(r.growthDraft.headline,'Improved headline')
  assert.equal(state.apps.get(product).spec.headline,old)
  assert.equal((await call(base+'/growth-apply',{confirm:true},cookie,cfg)).data.venture.headline,'Improved headline')
  assert.equal((await call(base+'/growth-undo',{confirm:true},cookie,cfg)).data.venture.headline,old)
  assert.equal((await tick()).data.processed,false)
})

test('Google sign-in uses a secure PKCE cookie, exact callback origin and allowlisted account',async t=>{
  const prev=global.fetch;t.after(()=>{global.fetch=prev})
  const settings={...env,GOOGLE_OAUTH_ORIGIN:'https://app.test'}
  const {createHash}=require('node:crypto');let enabled=false,exchange=0,allowed=true,expectedVerifier
  global.fetch=async(url,o)=>{
    const u=new URL(url)
    if(u.pathname==='/auth/v1/settings')return Response.json({external:{google:enabled}})
    if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='pkce'){
      exchange++;assert.deepEqual(JSON.parse(o.body),{auth_code:'test-code',code_verifier:expectedVerifier})
      return Response.json({user:{id:ids[0],email:allowed?'founder@example.org':'blocked@example.org'},access_token:'test-access',expires_in:3600})
    }
    throw Error('Unexpected request '+u.pathname)
  }
  assert.deepEqual((await call('auth/google/status',null,'',settings)).data,{enabled:false})
  assert.equal((await call('auth/google/start',{},'',settings)).status,503)
  enabled=true
  assert.deepEqual((await call('auth/google/status',null,'',settings)).data,{enabled:true})
  assert.equal((await call('auth/google/start',{},'',settings,'https://wrong.test')).status,403)
  assert.deepEqual((await call('auth/google/status',null,'',{...settings,GOOGLE_OAUTH_ORIGIN:'https://other.test'})).data,{enabled:false})
  const started=await call('auth/google/start',{},'',settings)
  assert.equal(started.status,200)
  const u=new URL(started.data.url)
  assert.equal(u.origin,'https://test.supabase.co')
  assert.equal(u.searchParams.get('redirect_to'),'https://app.test/api/auth/google/callback')
  assert.equal(u.searchParams.get('provider'),'google')
  assert.equal(u.searchParams.get('code_challenge_method'),'s256')
  assert.match(started.headers['Set-Cookie'],/Max-Age=600; Path=\/; HttpOnly; Secure; SameSite=Lax/)
  const pkce=started.headers['Set-Cookie'].split(';')[0]
  expectedVerifier=pkce.split('=')[1]
  assert.equal(u.searchParams.get('code_challenge'),createHash('sha256').update(expectedVerifier).digest('base64url'))
  assert.ok(!JSON.stringify(started.data).includes(expectedVerifier))
  async function callback(cookie,host='app.test'){
    const headers={}
    const res={setHeader:(k,v)=>{headers[k]=v},end:()=>{}}
    await handler({url:'/api/dispatch?route=auth/google/callback&code=test-code',method:'GET',headers:{host,cookie,'sec-fetch-site':'cross-site'}},res,settings)
    return {status:res.statusCode,headers}
  }
  assert.equal((await callback('')).headers.Location,'/login?auth=google_error')
  assert.equal((await callback(pkce,'wrong.test')).headers.Location,'/login?auth=google_error')
  assert.equal(exchange,0)
  let result=await callback(pkce)
  assert.equal(result.status,303);assert.equal(result.headers.Location,'/dashboard')
  assert.match(result.headers['Set-Cookie'][0],/Max-Age=0/)
  assert.match(result.headers['Set-Cookie'][1],/__Host-yk=test-access.*HttpOnly; Secure; SameSite=Strict/)
  allowed=false;result=await callback(pkce)
  assert.equal(result.headers.Location,'/login?auth=google_error')
  assert.equal(exchange,2)
})

test('Product Studio persists private revisions, rejects stale/other-owner edits and AI-refines only the draft',async t=>{
  fixture(t)
  const founder='__Host-yk=access',other='__Host-yk=other',id=require('node:crypto').randomUUID()
  const spec=require('./venture').sample({brief})
  const imported=await call('runs/import',{id,brief,venture:spec},founder)
  assert.equal(imported.status,201);const base='runs/'+id
  const payload={rev:imported.data.rev,spec:{...spec,name:'Private draft'},memory:{notes:'Private learnings',customers:4,monthlyPrice:200,monthlyCosts:500,visitors:20,signups:4}}
  assert.equal((await call(base+'/studio-save',payload,other)).status,404)
  let saved=await call(base+'/studio-save',payload,founder)
  assert.equal(saved.status,200);assert.equal(saved.data.studio.spec.name,'Private draft')
  assert.equal(saved.data.venture.name,spec.name);assert.equal(saved.data.studio.history.length,1)
  assert.equal((await call(base+'/studio-save',payload,founder)).status,409)
  assert.equal((await call(base+'/studio-save',{...payload,rev:saved.data.rev,spec:{...spec,name:'<script>'}},founder)).status,400)
  const restored=await call(base+'/studio-restore',{rev:saved.data.rev,sequence:0},founder)
  assert.equal(restored.data.studio.spec.name,spec.name);assert.equal(restored.data.studio.memory.notes,'Private learnings')
  assert.equal((await call(base+'/studio-refine',{rev:restored.data.rev,instruction:'Improve onboarding'},founder)).status,400)
  const queue=await call(base+'/studio-refine',{rev:restored.data.rev,instruction:'Improve onboarding',confirm:true},founder)
  assert.equal(queue.status,200);assert.equal(queue.data.status,'running')
  const end=await call(base+'/advance',{rev:queue.data.rev},founder)
  assert.equal(end.status,200);assert.equal(end.data.status,'complete');assert.equal(end.data.usage.length,1);assert.equal(end.data.studio.pending,undefined)
  assert.equal(end.data.studio.memory.notes,'Private learnings');assert.deepEqual(end.data.venture,spec)
  const rel=await call(base+'/publish',{confirm:true},founder)
  assert.equal(rel.status,200)
  const publicProduct=await call('apps/'+rel.data.publication.id,null,'')
  assert.doesNotMatch(JSON.stringify(publicProduct.data),/Private learnings|Private draft/)
})

test('Explicit private autonomy finishes all twelve roles and product QA without a review click or publication',async t=>{
  fixture(t)
  const cookie=(await call('auth/login',{email:'founder@example.org',password:'testing123'})).headers['Set-Cookie']
  const send=async(route,body)=>{const r=await call(route,body,cookie);assert.ok(r.status<300,JSON.stringify(r.data));return r.data}
  let run=await send('runs',{...brief,workforce:true,ventureAuto:true,privateAuto:true,autoPublish:true,growthAuto:true})
  const base='runs/'+run.id
  assert.equal(run.autoPublish,false);assert.equal(run.growthAuto,false)
  for(let i=0;i<13;i++){
    assert.equal(run.status,'running')
    run=await send(base+'/advance',{rev:run.rev})
  }
  assert.equal(run.status,'complete');assert.equal(run.scopeApproval,'preauthorized-private')
  assert.equal(run.steps.length,12);assert.equal(run.usage.length,13)
  assert.equal(run.publishPending,undefined);assert.ok(run.venture)
  assert.match(run.ventureChecks.join(' '),/Atomic import/)
})

test('Custom code queue, revision, tenant isolation, stale edits and cancellation use durable run state',async t=>{
 fixture(t)
 const cookie=(await call('auth/login',{email:'founder@example.org',password:'testing123'})).headers['Set-Cookie']
 const other=(await call('auth/login',{email:'other@example.org',password:'testing123'},'',{...env,BETA_EMAILS:''})).headers['Set-Cookie']
 const imported=await call('runs/import',{id:require('node:crypto').randomUUID(),brief,venture:require('./venture').sample({brief})},cookie)
 assert.equal(imported.status,201)
 const base='runs/'+imported.data.id,rev=imported.data.rev
 assert.equal((await call(base+'/custom-build',{rev,instruction:'Build custom app',confirm:false},cookie)).status,400)
 assert.equal((await call(base+'/custom-build',{rev,instruction:'Build custom app',confirm:true},other,{...env,BETA_EMAILS:''})).status,404)
 const q=await call(base+'/custom-build',{rev,instruction:'Build custom app',confirm:true},cookie)
 assert.equal(q.status,200);assert.equal(q.data.status,'running')
 const done=await call(base+'/advance',{rev:q.data.rev},cookie)
 assert.equal(done.status,200);assert.equal(done.data.status,'complete');assert.equal(done.data.custom.revision,1);assert.equal(done.data.usage.length,1)
 assert.equal((await call(base+'/custom-save',{rev,files:done.data.custom.files},cookie)).status,409)
 const saved=await call(base+'/custom-save',{rev:done.data.rev,files:{...done.data.custom.files,css:'main{color:blue}'}},cookie)
 assert.equal(saved.status,200);assert.equal(saved.data.custom.revision,2)
 const restored=await call(base+'/custom-restore',{rev:saved.data.rev,revision:1},cookie)
 assert.equal(restored.status,200);assert.deepEqual(restored.data.custom.files,done.data.custom.files)
 const project=require('./custom-project-fixture')
 const modular=await call(base+'/custom-save',{rev:restored.data.rev,project},cookie)
 assert.equal(modular.status,200);assert.deepEqual(modular.data.custom.project.files,project.files.map(f=>({...f,content:f.content.trim()})))
 const invalid=await call(base+'/custom-save',{rev:modular.data.rev,project:{...project,files:[...project.files,{path:'../server.js',content:'forbidden'}]}},cookie)
 assert.equal(invalid.status,400)
 const legacyRestore=await call(base+'/custom-restore',{rev:modular.data.rev,revision:restored.data.custom.revision},cookie)
 assert.equal(legacyRestore.status,200);assert.equal(legacyRestore.data.custom.project,undefined)
 const next=await call(base+'/custom-build',{rev:legacyRestore.data.rev,instruction:'Make it responsive',confirm:true},cookie)
 const cancel=await call(base+'/cancel',{},cookie)
 assert.equal(next.data.status,'running');assert.equal(cancel.data.status,'complete');assert.deepEqual(cancel.data.custom.files,restored.data.custom.files)
})

test('Opt-in private custom build follows the twelve roles and checked product without automatic publishing',async t=>{
 fixture(t)
 const cookie=(await call('auth/login',{email:'founder@example.org',password:'testing123'})).headers['Set-Cookie']
 const send=async(route,body)=>{const r=await call(route,body,cookie);assert.ok(r.status<300,JSON.stringify(r.data));return r.data}
 let run=await send('runs',{...brief,workforce:true,ventureAuto:true,privateAuto:true,customAuto:true,autoPublish:true,growthAuto:true})
 for(let i=0;i<14;i++){
   assert.equal(run.status,'running')
   run=await send('runs/'+run.id+'/advance',{rev:run.rev})
 }
 assert.equal(run.status,'complete');assert.equal(run.usage.length,14);assert.equal(run.custom.revision,1);assert.equal(run.autoPublish,false);assert.equal(run.publishPending,undefined)
})

test('Prompt-first project builds and revises directly, retains private state and checks ownership',async t=>{
 fixture(t)
 const cookie=(await call('auth/login',{email:'founder@example.org',password:'testing123'})).headers['Set-Cookie']
 const send=async(route,body)=>{const r=await call(route,body,cookie);assert.ok(r.status<300,JSON.stringify(r.data));return r.data}
 let run=await send('runs',{idea:'Build a study planner with private records',directBuild:true,workforce:true,autoPublish:true,growthAuto:true})
 assert.equal(run.plan,undefined);assert.equal(run.directBuild,true);assert.equal(run.autoPublish,false);assert.equal(run.growthAuto,false)
 assert.equal(run.conversation[0].state,'queued')
 assert.match(run.brief.audience,/unconfirmed/)
 const base='runs/'+run.id
 run=await send(base+'/advance',{rev:run.rev})
 assert.ok(run.venture);assert.equal(run.status,'running');assert.equal(run.customPending,run.brief.idea)
 run=await send(base+'/advance',{rev:run.rev})
 assert.equal(run.status,'complete');assert.equal(run.custom.revision,1);assert.equal(run.usage.length,2);assert.equal(run.conversation[0].state,'saved')
 assert.equal(run.publicationId,undefined)
 const old=run.rev
 run=await send(base+'/custom-build',{rev:old,instruction:'Make navigation responsive',confirm:true})
 assert.equal(run.conversation.at(-1).state,'queued')
 assert.equal((await call(base+'/custom-build',{rev:old,instruction:'Overwrite stale revision',confirm:true},cookie)).status,409)
 run=await send(base+'/advance',{rev:run.rev})
 assert.equal(run.custom.revision,2);assert.equal(run.custom.history[0].revision,1);assert.deepEqual(run.conversation.map(t=>t.state),['saved','saved'])
 const reload=await send(base)
 assert.deepEqual(reload.conversation,run.conversation)
 assert.equal((await call(base,undefined,'__Host-yk=other',{...env,BETA_EMAILS:''})).status,404)
 assert.equal((await call('runs',{directBuild:true,idea:'short'},cookie)).status,400)
})
