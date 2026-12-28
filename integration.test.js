'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {createServer}=require('./server'),{billing}=require('./cloud')
const P=require('./providers'),B=require('./builder'),Lab=require('./lab'),F=require('./engine')
const {createHmac}=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const {Script}=require('node:vm'),fs=require('node:fs')
const env={SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-pub',SUPABASE_SECRET_KEY:'backend-test',GEMINI_API_KEY:'model-fixture',GEMINI_MODEL:'fixture',TAVILY_API_KEY:'search-fixture'}
const billingEnv={RAZORPAY_KEY_ID:'rzp_test_fixture',RAZORPAY_KEY_SECRET:'test-secret',RAZORPAY_WEBHOOK_SECRET:'hook-fixture',RAZORPAY_PLAN_ID:'plan_123'}
const draft={idea:'Help students organize schoolwork',audience:'college students',notes:'',price:100,cost:15,fixed:1000,search:true}
const userA='aaaaaaaa-0000-0000-0000-000000000001',userB='bbbbbbbb-0000-0000-0000-000000000002'
const native=fetch
const response=data=>Response.json(data)
function mock(t,fn){global.fetch=fn;t.after(()=>global.fetch=native)}
async function server(t,e,askFactory){
  const app=createServer(e,':memory:',askFactory)
  const host=await new Promise(resolve=>app.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+app.address().port)))
  t.after(()=>{app.closeAllConnections();app.close()})
  const cfg=await(await native(host+'/api/config')).json()
  const call=async(path,method='GET',body,cookie='')=>{
    const r=await native(host+'/api/'+path,{method,headers:{'X-Founder':cfg.token,cookie},body:body?JSON.stringify(body):undefined})
    return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()}
  }
  return {host,cfg,call}
}
test('3D entry links to workspace, scripts parse, no env files served',async t=>{
 const {host}=await server(t,{})
 assert.match(await(await native(host)).text(),/href="\/workforce"/)
 assert.match(await(await native(host+'/founder')).text(),/builder.js/)
 for(const p of ['/.env','/server.js','/founder.sqlite','/supabase/schema.sql'])assert.notEqual((await native(host+p)).status,200)
 for(const p of ['studio/script.js','builder.js','ui.js','engine.js'])new Script(fs.readFileSync(p,'utf8'))
 for(const m of fs.readFileSync('YUKTAM-Founder.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1])
})
test('Hosted mode, partial config and non-test payment keys fail closed',()=>{
 assert.throws(()=>createServer({NODE_ENV:'production'},':memory:'))
 assert.throws(()=>createServer({PUBLIC_ORIGIN:'https://foo.example'},':memory:'))
 assert.throws(()=>createServer({SUPABASE_URL:env.SUPABASE_URL},':memory:'))
 assert.throws(()=>billing({...billingEnv,RAZORPAY_KEY_ID:'rzp_live_example'},null,true))
})
test('Auth, search, role calls, cloud ownership, restore, approval, app generation, deletion and signout',async t=>{
 const cloud=new Map(),queries=[]
 mock(t,async(url,opts)=>{
   const u=new URL(url),data=opts.body?JSON.parse(opts.body):{}
   if(u.pathname==='/auth/v1/signup')return response({id:userA})
   if(u.pathname==='/auth/v1/logout')return new Response(null,{status:204})
   if(u.pathname==='/auth/v1/token')return response({user:{id:data.email.startsWith('a')?userA:userB,email:data.email},access_token:'private-access',expires_in:3600})
   if(u.pathname==='/rest/v1/yuktam_runs'){
     assert.equal(opts.headers.apikey,'backend-test')
     if(opts.method==='POST'){cloud.set(data.id,data);return new Response(null,{status:201})}
     const owner=u.searchParams.get('owner').slice(3)
     if(opts.method==='DELETE'){const id=u.searchParams.get('id').slice(3);assert.equal(cloud.get(id).owner,owner);cloud.delete(id);return new Response(null,{status:204})}
     return response([...cloud.values()].filter(x=>x.owner===owner))
   }
   if(u.host==='api.tavily.com'){
     queries.push(data.query)
     return response({results:[{title:'Research',url:'https://example.org/pilot',content:'example excerpt'},{url:'javascript:void(0)'}]})
   }
   if(u.host==='generativelanguage.googleapis.com'){
     const ctx=JSON.parse(data.messages[1].content)
     const reply=ctx.prior?Object.fromEntries(F.fields[ctx.prior.length].map(x=>[x,'Fixture [S10001]'])):B.sample({brief:draft})
     return response({choices:[{message:{content:JSON.stringify(reply)}}],usage:{prompt_tokens:120,completion_tokens:25}})
   }
   throw Error('unknown fixture request')
 })
 const {cfg,call}=await server(t,env)
 assert.doesNotMatch(JSON.stringify(cfg),/backend-test|model-fixture|search-fixture/)
 assert.equal((await call('runs')).status,401)
 const auth=async(fn,name='a')=>fn('auth/login','POST',{email:name+'@test.com',password:'fixture123'})
 assert.ok((await call('auth/signup','POST',{email:'a@test.com',password:'fixture123'})).data.confirm)
 const a=await auth(call),b=await auth(call,'b')
 assert.ok(a.cookie);assert.notEqual(a.cookie,b.cookie)
 const run=await call('runs','POST',draft,a.cookie)
 assert.equal(run.status,201)
 const path='runs/'+run.data.id
 const wait=async()=>{
   for(let i=0;i<120;i++){
     const {data}=await call(path,'GET',null,a.cookie)
     if(data.status!=='running'&&data.sync==='synced')return data
     await new Promise(ok=>setTimeout(ok,10))
   }
   throw Error('sync stalled')
 }
 const first=await wait()
 assert.equal(first.status,'review');assert.equal(queries.length,1)
 assert.equal(first.web.length,1);assert.match(first.steps[0]['[S10001]'],/example.org/)
 assert.equal((await call(path,'GET',null,b.cookie)).status,404)
 assert.equal((await call(path,'DELETE',null,b.cookie)).status,404)
 assert.deepEqual((await call('runs','GET',null,b.cookie)).data.list,[])
 await call(path+'/approve','POST',null,a.cookie);assert.equal((await wait()).status,'complete')
 await call(path+'/build','POST',null,a.cookie)
 const final=await wait()
 assert.equal(final.app.name,'Study sessions')
 assert.equal(final.checks.length,5)
 const second=await server(t,env),relogin=await auth(second.call)
 assert.equal((await second.call('runs','GET',null,relogin.cookie)).data.list[0].app.name,'Study sessions')
 await call(path,'DELETE',null,a.cookie);assert.equal(cloud.size,0)
 await call('auth/logout','POST',null,a.cookie)
 assert.equal((await call('runs','GET',null,a.cookie)).status,401)
})
test('Billing verifies raw signature, refetches plan, deduplicates events, limits usage and cancels',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close())
 const payment=billing(billingEnv,db,true)
 const sub={id:'sub_fixture',plan_id:'plan_123',status:'created',short_url:'https://rzp.io/i/fixture',current_end:Math.floor(Date.now()/1000)+50000}
 let creates=0
 mock(t,async(url,o)=>{
   if(url.endsWith('subscriptions')&&o.method==='POST')creates++
   if(url.endsWith('/cancel'))sub.status='cancelled'
   return response(sub)
 })
 for(let i=0;i<3;i++)payment.reserve(userA)
 assert.throws(()=>payment.reserve(userA))
 assert.ok((await payment.change(userA,'subscribe')).link)
 await payment.change(userA,'subscribe');assert.equal(creates,1)
 const raw=Buffer.from(JSON.stringify({payload:{subscription:{entity:sub}}}))
 const headers={'x-razorpay-event-id':'fixture-id','x-razorpay-signature':createHmac('sha256',billingEnv.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex')}
 await assert.rejects(payment.webhook(Buffer.concat([raw,Buffer.from(' ')]),headers))
 sub.status='active';sub.paid_count=1
 await payment.webhook(raw,headers)
 assert.equal(payment.account(userA).limit,30);assert.equal(payment.account(userB).limit,3)
 assert.ok((await payment.webhook(raw,headers)).duplicate)
 await payment.change(userA,'cancel');assert.equal(payment.account(userA).limit,3)
})
test('Prototype source contains fixed logic only and valid syntax',()=>{
 const s=B.sample({brief:draft})
 assert.throws(()=>B.validate({...s,item:'</script>'}))
 assert.throws(()=>B.validate({...s,stages:['one','one','one']}))
 assert.equal(B.qa(s,'abc').length,4)
 new Script(B.compile(s,'abc').split('<script>')[1].split('</script>')[0])
})
test('Model chooses a programming feature. Repair only after a failed check',async()=>{
 const code={description:'double',source:'function compute(input) { return 2*input }',tests:[0,1,2].map(input=>({input,expected:2*input}))}
 new Script(Lab.harness)
 assert.throws(()=>Lab.validate({...code,tests:[]}))
 let n=0
 const result=await Lab.build(async()=>code,{},new AbortController().signal,async()=>++n===1?[false,true,true]:[true,true,true])
 assert.equal(result.attempts,2)
})
test('Role priority and deterministic alternatives',()=>{
 assert.deepEqual(P.order([{provider:'A'},{provider:'B'}],0,{ROUTE_RESEARCH:'B,A'}).map(x=>x.provider),['B','A'])
})
test('Trusted fixed harness fixture reports a deliberately incorrect case',()=>{
 const input={source:'function compute(input) { return 3*input }',tests:[{input:2,expected:6},{input:0,expected:0},{input:3,expected:1}]}
 const result=require('node:child_process').spawnSync(process.execPath,['-e',Lab.harness],{input:JSON.stringify(input),encoding:'utf8',timeout:4000})
 assert.deepEqual(JSON.parse(result.stdout),[true,true,false])
})

test('All pages, deep links and bundled media resolve without network dependencies',async t=>{
 const {host}=await server(t,{})
 const pages=['/founder','/workforce',...fs.readdirSync('studio',{recursive:true}).filter(p=>p.endsWith('.html')&&!/^(projects|journal)[\\/]/.test(p)&&p!=='workforce.html').map(p=>p==='index.html'?'/studio':p==='home.html'?'/':'/'+p.slice(0,-5).replaceAll('\\','/'))]
 const assets=new Set()
 assert.equal(pages.length,24)
 for(const path of pages){
   const r=await native(host+path)
   assert.equal(r.status,200,path)
   assert.match(r.headers.get('content-type'),/text\/html/)
   const html=await r.text()
   assert.match(html,/<title>[^<]+<\/title>/)
   for(const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g))assets.add(decodeURIComponent(m[1]))
 }
 for(const f of fs.readdirSync('studio',{recursive:true}).filter(p=>/\.(?:css|m?js|html)$/.test(p))){
   for(const m of fs.readFileSync('studio/'+f,'utf8').matchAll(/\/(?:media|js)\/[\w.-]+\.(?:js|mjs|jpg|png|mp4|woff2)/g))assets.add(m[0])
 }
 for(const path of assets){
   if(pages.includes(path))continue
   const h=await native(host+path,{method:'HEAD'})
   assert.equal(h.status,200,path)
   assert.notEqual(h.headers.get('content-type'),null,path)
 }
 for(const [a,b] of Object.entries(require('./studio/aliases.json'))){
   const r=await native(host+a,{redirect:'manual'})
   assert.equal(r.status,308,a)
   assert.equal(decodeURI(r.headers.get('location')),b)
   assert.ok(pages.includes(b))
 }
})
test('Video playback supports byte ranges, suffixes and invalid ranges',async t=>{
 const {host}=await server(t,{})
 const url=host+'/media/journey.mp4',file=fs.readFileSync('studio/media/journey.mp4')
 for(const [range,expected] of [['bytes=0-63',file.subarray(0,64)],['bytes=-15',file.subarray(-15)]]){
   const r=await native(url,{headers:{range}})
   assert.equal(r.status,206)
   assert.equal(r.headers.get('content-type'),'video/mp4')
   assert.equal(+r.headers.get('content-length'),expected.length)
   assert.deepEqual(Buffer.from(await r.arrayBuffer()),expected)
 }
 assert.equal((await native(url,{headers:{range:'bytes='+file.length+'-'}})).status,416)
})
test('Public assets use CSP, compression and cache validation, workspace is excluded from indexing',async t=>{
 const {host}=await server(t,{})
 const r=await native(host+'/studio/style.css',{headers:{'accept-encoding':'gzip'}})
 assert.equal(r.headers.get('content-encoding'),'gzip')
 assert.match(r.headers.get('content-security-policy'),/script-src 'self'/)
 assert.match(await r.text(),/#blueprint/)
 assert.equal((await native(host+'/studio/style.css',{headers:{'if-none-match':r.headers.get('etag')}})).status,304)
 assert.equal((await native(host+'/api/config',{headers:{origin:'https://other.example'}})).status,403)
 const map=await(await native(host+'/sitemap.xml')).text()
 assert.equal(map.match(/<loc>/g).length,12)
 assert.ok(!map.includes('/founder'))
 assert.ok(!map.includes('/workforce'))
 assert.ok(!map.includes('/code-studio'))
 assert.ok(!map.includes('/sandbox-preview'))
 assert.match(await(await native(host+'/robots.txt')).text(),/Disallow: \//)
 for(const path of ['/js/../server.js','/studio/aliases.json','/.env.example','/cloud.js','/not-found'])assert.equal((await native(host+path)).status,404)
})
test('Idea handoff is single-use and never puts the user brief in a URL',()=>{
 const store=new Map(),dom={idea:{},audience:{},handoff:{hidden:true}}
 const sessionStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)}
 const brief={idea:'Help cafés accept pickup orders during the morning rush.',audience:'Mumbai café owners'}
 let target
 const src=fs.readFileSync('studio/script.js','utf8')
 const fn=src.slice(src.indexOf('function openBrief('),src.indexOf("document.addEventListener('DOMContentLoaded',()=>",src.indexOf('function openBrief(')))
 new Script(fn+'\nopenBrief(brief)').runInNewContext({brief,sessionStorage,location:{assign(v){target=v}}})
 assert.equal(target,'/founder')
 const ui=fs.readFileSync('ui.js','utf8')
 new Script(ui.slice(ui.lastIndexOf('try{\n  const draft='))).runInNewContext({sessionStorage,$:id=>dom[id]})
 assert.equal(dom.idea.value,brief.idea)
 assert.equal(dom.audience.value,brief.audience)
 assert.equal(dom.handoff.hidden,false)
 assert.equal(store.size,0)
})

test('Connection checker restricts requests to read-only endpoints and redacts credentials',async()=>{
 const verify=require('./verify-connections'),log=[],urls=[]
 const request=async(url,opts)=>{
  assert.equal(opts.redirect,'error')
  assert.equal(opts.body,undefined)
  assert.ok(!opts.method||opts.method==='GET')
  urls.push(url)
  if(url.includes('/rest/')){assert.match(url,/limit=0$/);return response([])}
  if(url.includes('models'))return response({data:[{id:'fixture'}]})
  return response({external:{email:true}})
 }
 assert.equal(await verify(env,request,x=>log.push(x)),0)
 assert.equal(urls.length,3)
 assert.equal(await verify(env,async()=>{throw Error('backend-test')},x=>log.push(x)),3)
 assert.doesNotMatch(log.join(' '),/backend-test|model-fixture|test-pub/)
})
test('workforce HTTP wiring and approval',async t=>{const askFactory=options=>async({role})=>{options.onCall();return Object.fromEntries(role.fields.map(f=>[f,'fixture']))};const {call}=await server(t,{OLLAMA_MODEL:'mock'},askFactory);const started=await call('workforce','POST',{brief:'Sample planner'});assert.equal(started.status,201,JSON.stringify(started.data));const poll=async status=>{for(let i=0;i<100;i++){const r=await call('workforce');if(r.data.status===status)return r.data;await new Promise(resolve=>setTimeout(resolve,20))}assert.fail('Timed out: '+status)};const review=await poll('review');assert.equal(Object.keys(review.outputs).length,5);const approved=await call('workforce/approve','POST',{});assert.equal(approved.status,200);const done=await poll('complete');assert.equal(Object.keys(done.outputs).length,12);assert.equal(done.calls,12)})