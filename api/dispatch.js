'use strict'
// A request completes at most one role. PostgreSQL owns the durable state.
const {randomUUID,randomBytes,createHash,createHmac,timingSafeEqual}=require('node:crypto')
const {request,fail,safeId,supabase}=require('../cloud')
const F=require('../engine'), P=require('../providers'), W=require('../workforce')
const planner=require('../planner'), B=require('../builder')
const {generate}=require('../server')
const {buildVenture,queueVenture,releaseChecks}=require('../venture-service')
const {service:products,snapshot:publicSnapshot}=require('../hosted-products')
const Venture=require('../venture'),Growth=require('../growth')
const Custom=require('../custom-code'),Workspace=require('../workspace-flow')
const Studio=require('../studio/js/studio-core'),{refine}=require('../studio-refinement')
const list=s=>(s||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)
const token='founder-v1'
const cookie='__Host-yk',productCookie='__Host-ykp'
const workerEnabled=env=>typeof env.WORKER_SECRET==='string'&&/^[a-f0-9]{64}$/.test(env.WORKER_SECRET)
// A signed dispatch authorizes exactly one job revision for a short interval.
function authorizedWorker(req,env,b){
  const value=req.headers['x-yuktam-signature'],now=Math.floor(Date.now()/1000)
  if(!workerEnabled(env)||typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)||
    typeof b.id!=='string'||typeof b.rev!=='string'||!safeId(b.id)||!safeId(b.rev)||
    !Number.isSafeInteger(b.expires)||b.expires<now||b.expires>now+180)return false
  const expected=createHmac('sha256',env.WORKER_SECRET).update(b.id+':'+b.rev+':'+b.expires).digest()
  return timingSafeEqual(Buffer.from(value,'hex'),expected)
}
const day=()=>new Date().toISOString().slice(0,10)
function settings(env){
  const routes=P.routes(env).filter(p=>p.provider!=='OLLAMA')
  const cloud=!!(env.SUPABASE_URL&&env.SUPABASE_PUBLISHABLE_KEY&&env.SUPABASE_SECRET_KEY)
  if(cloud)supabase(env) // validate host before sending any key
  const root=env.SUPABASE_URL?.replace(/\/$/,'')
  const key=env.SUPABASE_SECRET_KEY
  const rest=(path,method='GET',data)=>request(root+'/rest/v1/'+path,method,{
    apikey:key,...(key?.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),Prefer:'return=representation'
  },data)
  const auth=(action,access,body)=>request(root+'/auth/v1/'+action,['user','settings'].includes(action)?'GET':'POST',
    {apikey:env.SUPABASE_PUBLISHABLE_KEY,...(access?{Authorization:'Bearer '+access}:{})},body)
  const allow=list(env.BETA_EMAILS)
  const permitted=email=>!allow.length||allow.includes(email.toLowerCase())
  const cap=Number(env.MAX_DAILY_RUNS||100)
  if(!Number.isSafeInteger(cap)||cap<1)throw Error('Invalid capacity')
  return {routes,cloud,rest,auth,cap,permitted}
}
async function getBody(req,max=36000){
  let data=req.body
  if(data===undefined){
    const chunks=[];let size=0
    for await(const part of req){size+=part.length;if(size>max)fail('Request too large.',413);chunks.push(part)}
    data=Buffer.concat(chunks)
  }
  if(Buffer.isBuffer(data))data=data.toString()
  if(Buffer.byteLength(typeof data==='string'?data:JSON.stringify(data))>max)fail('Request too large.',413)
  if(typeof data==='string')data=JSON.parse(data||'{}')
  if(!data||typeof data!=='object'||Array.isArray(data))fail('Invalid request.')
  return data
}
async function step(r,env,routes,growthMaterial){
  const signal=AbortSignal.timeout(120000)
  async function ask(i,ctx){
    return P.fallback(P.order(routes,i,env),async cfg=>{
      if(r.usage.length>=planner.limit(r))throw Error('Budget exhausted.')
      return generate(i,ctx,r,cfg,signal)
    },signal)
  }
  if(r.customPending){await Custom.build(r,ask,signal);return}
  if(r.studio?.pending){await refine(r,ask,signal);return}
  if(r.growthBuilding){
    const raw=await ask(8,{product:{name:r.venture.name,headline:r.venture.headline,description:r.venture.description,features:r.venture.features},feedback:growthMaterial.map(x=>({rating:x.rating,note:x.note}))})
    r.growthDraft=Growth.validate(raw,r.venture);r.growthBuilding=false;r.growthCursor=Math.max(...growthMaterial.map(x=>Date.parse(x.updated_at)));r.status='complete';return
  }
  if(r.ventureBuilding){
    await buildVenture(r,ask,signal)
    if(r.status==='complete'&&r.customAuto===true){
      if(r.usage.length<planner.limit(r))Custom.queue(r,r.directBuild?r.brief.idea:'Build the approved startup as a distinctive custom application with working record workflows.');else {r.customNotice='No remaining AI calls for custom generation.';Workspace.finish(r,'failed')}
      return
    }
    if(r.status==='complete'&&r.autoPublish===true&&r.plan?.approved===true){r.publishPending=true;r.status='running'}
    return
  }
  if(r.building){
    const spec=await ask(5,{idea:r.brief.idea,audience:r.brief.audience,feature:r.steps[r.plan?4:1]})
    const validated=B.validate(spec)
    const checks=B.qa(validated,r.id)
    B.compile(validated,r.id)
    r.checks=checks;r.app=validated;r.building=false;r.status='complete'
    return
  }
  if(r.search&&!r.researchAttempted&&env.TAVILY_API_KEY){
    r.researchAttempted=true
    try{
      r.web=await P.research(r.brief,env.TAVILY_API_KEY,signal)
      r.researchStatus='Search returned '+r.web.length+' excerpts. Check original sources.'
    }catch{r.researchStatus='Search unavailable. Using supplied notes.'}
  }
  if(r.plan){await planner.execute(r,{signal,routes,env,single:true,checkpoint:()=>{}});queueVenture(r)}
  else await F.advance(r,async(i,ctx)=>{
    const first=await ask(i,ctx)
    if(!first?.tool)return first
    ctx.toolResult=F.tool(i,first,ctx,r.brief)
    return ask(i,ctx)
  })
}
// Both the live client and the durable scheduler use the same compare-and-swap lease.
async function advanceOnce(r,env,routes,patch,loadGrowth){
  if(r.status!=='running'||r.busyUntil>Date.now())return false
  if(r.busyUntil){
    if(r.customPending){Custom.stop(r,'Custom build interrupted. Previous revision retained.');delete r.busyUntil;return true}
    if(r.studio?.pending){delete r.studio.pending;r.studio.notice='AI refinement interrupted. Previous draft retained.';r.status='complete';delete r.busyUntil;return true}
    r.status='failed';Workspace.finish(r,'failed');r.error='Interrupted. Check usage before retrying.';delete r.busyUntil
    return true
  }
  if(r.usage.length>=planner.limit(r)){if(r.customPending){Custom.stop(r,'Project budget reached. Previous revision retained.');return true}if(r.studio?.pending){delete r.studio.pending;r.studio.notice='AI budget reached. Previous draft retained.';r.status='complete';return true}r.status='failed';Workspace.finish(r,'failed');r.error='Project call budget reached.';return true}
  r.busyUntil=Date.now()+175000
  const start=r.usage.length,reserved=Math.min(2*routes.length,planner.limit(r)-start)
  for(let i=0;i<reserved;i++)r.usage.push({role:r.steps.length,provider:'Interrupted',model:'unknown',input:null,output:null,usd:null})
  if(!await patch())return false
  r.usage.length=start
  try{
    const material=r.growthBuilding?await loadGrowth():null
    if(r.growthBuilding&&material.length<3){r.growthBuilding=false;r.status='complete'}
    else await step(r,env,routes,material)
  }catch{r.status='failed';Workspace.finish(r,'failed');r.error=P.describeFailure(r.usage.at(-1)?.httpStatus)||(r.ventureBuilding&&r.usage.at(-1)?.validation?'Product build paused: '+r.usage.at(-1).validation:'Unable to finish this step. Check model access and JSON support.')}
  delete r.busyUntil
  if(r.status==='running'&&!r.publishPending&&r.usage.length>=planner.limit(r)){r.status='failed';Workspace.finish(r,'failed');r.error='Project call budget reached.'}
  return true
}
function patcher(rest,path,r){
  return async()=>{
    const previous=r.rev;r.rev=randomUUID()
    return (await rest(path+'&body->>rev=eq.'+previous+'&select=id','PATCH',{body:r})).length===1
  }
}
async function finishPublication(rest,owner,r){
  if(r.privateAuto===true||r.autoPublish!==true||r.plan?.approved!==true)return null
  try{releaseChecks(r.venture,r.id)}catch{fail('Product failed release validation. Keep it private until repaired.',409)}
  return rest('rpc/yuktam_auto_publish','POST',{p_owner:owner,p_run:r.id,p_old:r.rev,p_new:randomUUID(),p_id:randomUUID(),p_spec:publicSnapshot(r.venture)})
}
async function runWorker(rest,routes,env,expected){
  const job=(await rest('rpc/yuktam_next_work','POST',{}))[0]
  if(!job||!safeId(job.owner)||!safeId(job.id)||!safeId(job.body?.rev)||job.body.background!==true||job.id!==expected.id||job.body.rev!==expected.rev)return {processed:false}
  const r=job.body,path='yuktam_runs?owner=eq.'+job.owner+'&id=eq.'+job.id,patch=patcher(rest,path,r)
  if(r.publishPending===true)return {processed:!!await finishPublication(rest,job.owner,r)}
  if(r.status==='complete'&&r.growthAuto===true&&routes.length){
    const material=await products(rest).growthMaterial(job.owner,r.id,r.growthCursor||0)
    if(material.length<3||r.growthDraft||r.usage.length>=34||(r.growthCycles||0)>=2)return {processed:false}
    r.growthCycles=(r.growthCycles||0)+1;r.growthBuilding=true;r.status='running'
    return {processed:await patch()}
  }
  if(!routes.length||!await advanceOnce(r,env,routes,patch,()=>products(rest).growthMaterial(job.owner,r.id,r.growthCursor||0)))return {processed:false}
  return {processed:await patch()}
}
async function handler(req,res,env){
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json; charset=utf-8')
  const send=(value,status=200)=>{res.statusCode=status;res.end(JSON.stringify(value))}
  try{
    const url=new URL(req.url,'https://local.invalid')
    const route=String(req.query?.route||url.searchParams.get('route')||url.pathname.replace(/^\/api\//,'')).replace(/^\//,'')
    const get=req.method==='GET',post=req.method==='POST'
    if(get&&route==='health')return send({ok:true,service:'Yuktam',version:'0.7.0'})
    if(!get&&!post&&req.method!=='DELETE')fail('Method refused.',405)
    const origin='https://'+req.headers.host
    const oauthCallback=get&&route==='auth/google/callback'
    if(!oauthCallback&&(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'))fail('Origin refused.',403)
    if(!get&&!['billing/webhook','worker'].includes(route)&&(req.headers.origin!==origin||req.headers['x-founder']!==token))fail('Reload and retry.',403)
    const {routes,rest,auth,cloud,cap,permitted}=settings(env)
    const billing=require('../sandbox-billing')(env,rest)
    const hosted=products(rest)
    if(route==='worker'){
      if(!post)fail('Access denied.',403)
      const b=await getBody(req,1024)
      if(!authorizedWorker(req,env,b))fail('Access denied.',403)
      if(!cloud)return send({processed:false})
      return send(await runWorker(rest,routes,env,b))
    }
    // A customer's login uses a separate session cookie from the Founder account.
    const getCookie=name=>req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1)
    const setCookie=(name,value,seconds)=>res.setHeader('Set-Cookie',name+'='+value+'; Max-Age='+seconds+'; Path=/; HttpOnly; Secure; SameSite=Strict')
    const am=route.match(/^apps\/([\da-f-]+)(?:\/(records|feedback|auth\/(?:login|signup|logout)))?$/)
    if(am){
      if(!cloud)fail('Hosted products are unavailable.',503)
      const [,id,action]=am
      const product=await hosted.product(id),access=getCookie(productCookie)
      if(!action&&get)return send(product)
      if(action?.startsWith('auth/')&&post){
        const verb=action.split('/')[1]
        if(verb==='logout'){
          setCookie(productCookie,'',0)
          if(access)await auth('logout?scope=local',access).catch(()=>{})
          return send({ok:true})
        }
        const {email,password}=await getBody(req,2048)
        if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||password.length>200)fail('Check your email and password.')
        const result=await auth(verb==='signup'?'signup':'token?grant_type=password',null,{email,password}).catch(e=>fail(e.status===429?'Too many attempts. Please wait.':'Check credentials or email confirmation.',e.status===429?429:401))
        if(verb==='signup'&&!result.access_token)return send({confirm:true})
        if(!safeId(result.user?.id)||!result.access_token)fail('Sign in failed.',401)
        setCookie(productCookie,result.access_token,Math.min(3600,Number(result.expires_in)||3600))
        return send({ok:true})
      }
      if(!['records','feedback'].includes(action)||!get&&!post)fail('Invalid request.',405)
      let user
      if(access)try{user=await auth('user',access)}catch(e){if(![400,401,403].includes(e.status))throw e}
      if(!safeId(user?.id)){setCookie(productCookie,'',0);fail('Sign in to your product workspace.',401)}
      if(action==='feedback')return send(get?{feedback:await hosted.feedback(product,user.id)}:{feedback:await hosted.share(product,user.id,await getBody(req,2048))})
      if(get)return send(await hosted.read(product,user.id))
      return send(await hosted.change(product,user.id,await getBody(req,36000)))
    }
    if(post&&route==='billing/webhook'&&cloud)return send(await billing.webhook(req))
    if(get&&route==='ready'){
      let database=false
      if(cloud)try{await rest('yuktam_daily?select=used&limit=0');await rest('yuktam_runs?select=id&limit=0');await rest('yuktam_products?select=id&limit=0');database=true}catch{}
      const ok=database&&routes.length>0
      return send({ok,accounts:cloud,database,modelConfigured:routes.length>0},ok?200:503)
    }
    const access=req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
    const setSession=(value,seconds)=>res.setHeader('Set-Cookie',cookie+'='+value+'; Max-Age='+seconds+'; Path=/; HttpOnly; Secure; SameSite=Strict')
    // Google OAuth uses Supabase PKCE. No provider credential or session token enters browser JS.
    const oauthOrigin=env.GOOGLE_OAUTH_ORIGIN||env.PUBLIC_ORIGIN||'https://yuktam-zeta.vercel.app'
    const oauthHere=cloud&&/^https:\/\/[a-zA-Z0-9.-]+$/.test(oauthOrigin)&&origin===oauthOrigin
    const verifierCookie='__Host-yk-pkce'
    const pkceCookie=(v,age)=>verifierCookie+'='+v+'; Max-Age='+age+'; Path=/; HttpOnly; Secure; SameSite=Lax'
    const googleEnabled=async()=>oauthHere&&(await auth('settings').catch(()=>null))?.external?.google===true
    const redirectLogin=success=>{
      res.setHeader('Location',success?'/dashboard':'/login?auth=google_error')
      res.setHeader('Referrer-Policy','no-referrer')
      res.statusCode=303;res.end('');return
    }
    if(get&&route==='auth/google/status')return send({enabled:!!await googleEnabled()})
    if(post&&route==='auth/google/start'){
      if(!await googleEnabled())fail('Google sign-in is not configured. Use email sign-in.',503)
      const verifier=randomBytes(48).toString('base64url')
      const challenge=createHash('sha256').update(verifier).digest('base64url')
      const authorize=new URL(env.SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/authorize')
      authorize.search=new URLSearchParams({provider:'google',redirect_to:oauthOrigin+'/api/auth/google/callback',code_challenge:challenge,code_challenge_method:'s256'}).toString()
      res.setHeader('Set-Cookie',pkceCookie(verifier,600))
      return send({url:authorize.href})
    }
    if(oauthCallback){
      res.setHeader('Set-Cookie',pkceCookie('',0))
      const verifier=getCookie(verifierCookie)
      const code=url.searchParams.get('code')||req.query?.code
      if(!oauthHere||!verifier||!/^[A-Za-z0-9_-]{64}$/.test(verifier)||typeof code!=='string'||!code||code.length>2048)return redirectLogin(false)
      try{
        const result=await auth('token?grant_type=pkce',null,{auth_code:code,code_verifier:verifier})
        if(!safeId(result.user?.id)||typeof result.user.email!=='string'||!permitted(result.user.email)||typeof result.access_token!=='string'||!/^[A-Za-z0-9._~-]+$/.test(result.access_token))return redirectLogin(false)
        res.setHeader('Set-Cookie',[pkceCookie('',0),cookie+'='+result.access_token+'; Max-Age='+Math.min(3600,Math.max(1,Number(result.expires_in)||3600))+'; Path=/; HttpOnly; Secure; SameSite=Strict'])
        return redirectLogin(true)
      }catch{return redirectLogin(false)}
    }
    if(post&&route.startsWith('auth/')){
      if(!cloud)fail('Account access unavailable.',503)
      if(route==='auth/logout'){
        setSession('',0)
        if(access)await auth('logout?scope=local',access).catch(()=>{})
        return send({ok:true})
      }
      const {email,password}=await getBody(req,2048)
      if(!['auth/login','auth/signup'].includes(route)||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||password.length>200)fail('Check your email and password.')
      if(!permitted(email))fail('Account access is invitation only.',403)
      const signup=route==='auth/signup'
      const result=await auth(signup?'signup':'token?grant_type=password',null,{email,password}).catch(e=>fail(e.status===429?'Too many attempts. Please wait.':'Check your credentials and email confirmation.',e.status===429?429:401))
      if(signup&&!result.access_token)return send({confirm:true})
      if(!safeId(result.user?.id)||!result.access_token||!permitted(result.user.email))fail('Sign in failed.',401)
      setSession(result.access_token,Math.min(3600,Number(result.expires_in)||3600))
      return send({ok:true})
    }
    let user
    if(access&&cloud){
      try{user=await auth('user',access)}catch(e){if(![400,401,403].includes(e.status))throw e}
      if(!safeId(user?.id)||!user.email||!permitted(user.email)){setSession('',0);user=null}
    }
    const owner=user?.id,scope='owner=eq.'+owner
    const admin=!!owner&&list(env.ADMIN_USER_IDS).includes(owner)
    if(get&&route==='config'){
      let used=0,available=cloud&&routes.length>0
      if(owner)try{used=(await rest('yuktam_daily?'+scope+'&day=eq.'+day()+'&select=used'))[0]?.used||0}catch{available=false}
      return send({token,cloud,serverless:true,admin,profile:owner,email:user?.email,model:available?'Role router':null,
        provider:available?routes.map(p=>p.provider).join(' / '):'',background:available&&workerEnabled(env),autolaunch:available,hosted:cloud,search:available&&!!env.TAVILY_API_KEY,lab:false,
        billing:owner?await billing.account(owner,used):null})
    }
    if(!owner)fail('Please sign in.',401)
    if(post&&/^billing\/(subscribe|refresh|cancel)$/.test(route)){
      await billing.change(owner,route.split('/')[1])
      const used=(await rest('yuktam_daily?'+scope+'&day=eq.'+day()+'&select=used'))[0]?.used||0
      return send(await billing.account(owner,used))
    }
    if(route==='admin'&&get){
      if(!admin)fail('Access denied.',403)
      const rows=await rest('yuktam_daily?day=eq.'+day()+'&select=used')
      return send({day:day(),users:rows.length,dailyLimit:cap,events:{started:rows.reduce((a,r)=>a+r.used,0)}})
    }
    if(route==='runs'&&get){
      const items=await rest('yuktam_runs?'+scope+'&select=body&order=created_at.desc&limit=30')
      return send({list:items.map(x=>x.body),warning:false})
    }
    if(route==='runs/import'&&post){
      const b=await getBody(req)
      if(!safeId(b.id))fail('Invalid project ID.')
      let r
      try{
        r=F.create(b.brief,'Hosted template')
        r.id=b.id;r.venture=Venture.validate(b.venture);r.ventureChecks=releaseChecks(r.venture,r.id)
      }catch{fail('Check the product and project brief.')}
      Object.assign(r,{status:'complete',rev:randomUUID(),sync:'synced'})
      if(await rest('rpc/yuktam_import','POST',{p_owner:owner,p_run:r})!==true)fail('At most five template imports per account.',429)
      return send((await rest('yuktam_runs?'+scope+'&id=eq.'+r.id+'&select=body'))[0]?.body||r,201)
    }
    if(route==='runs'&&post){
      if(!routes.length)fail('AI is unavailable.',503)
      const b=await getBody(req)
      let run
      try{run=b.directBuild===true?Workspace.create(b):F.create(b,'Cloud AI')}catch{fail('Check the brief, audience and costs.')}
      if(!run.directBuild&&b.workforce===true)planner.attach(run)
      if(run.directBuild)Object.assign(run,{background:b.background===true&&workerEnabled(env),search:false,rev:randomUUID(),sync:'synced'})
      else Object.assign(run,{customAuto:b.customAuto===true&&b.ventureAuto===true&&!!run.plan,privateAuto:b.privateAuto===true&&b.ventureAuto===true&&!!run.plan,ventureAuto:b.ventureAuto===true&&!!run.plan,autoPublish:b.customAuto!==true&&b.privateAuto!==true&&b.autoPublish===true&&b.ventureAuto===true&&!!run.plan,growthAuto:b.customAuto!==true&&b.privateAuto!==true&&b.growthAuto===true&&b.background===true&&workerEnabled(env)&&!!run.plan,background:b.background===true&&workerEnabled(env),search:!!env.TAVILY_API_KEY&&b.search===true,rev:randomUUID(),sync:'synced'})
      if(await rest('rpc/yuktam_start','POST',{p_owner:owner,p_run:run,p_max:cap,p_sandbox:billing.enabled})!==true)fail('Daily AI run limit reached. Resets at midnight UTC.',429)
      return send(run,201)
    }
    const match=route.match(/^runs\/([\da-f-]+)(?:\/(advance|cancel|approve|build|venture|retry|publication|publish|pause|feedback|offer|growth-apply|growth-discard|growth-undo|growth-stop|studio-save|studio-restore|studio-refine|custom-build|custom-restore|custom-save))?$/)
    if(!match||!safeId(match[1]))fail('Unknown route.',404)
    const [,id,action]=match
    const path='yuktam_runs?'+scope+'&id=eq.'+id
    if(req.method==='DELETE'&&!action){
      if(await hosted.own(owner,id))fail('This project has hosted customer workspaces. Pause publishing rather than deleting it.',409)
      await rest(path,'DELETE');return send({deleted:true})
    }
    const r=(await rest(path+'&select=body'))[0]?.body
    if(!r)fail('Project unavailable.',404)
    if(['custom-build','custom-restore','custom-save'].includes(action)&&post){
      const b=await getBody(req,110000)
      if(r.status!=='complete'||!r.venture||b.rev!==r.rev)fail('Finish the current step and reload the project.',409)
      if(action==='custom-build'){
        if(!routes.length||r.usage.length>=planner.limit(r))fail('No AI calls remain for this project.',409)
        if(b.confirm!==true)fail('Confirm the AI build.')
        try{Custom.queue(r,b.instruction)}catch{fail('Enter a product instruction of 3–750 characters.')}
      }else if(action==='custom-save'){
        if(!r.custom)fail('Generate a custom application first.',409)
        if(r.custom.project&&!b.project)fail('Reload Code Studio to edit the modular source project.',409)
        let source
        try{source=Custom.normalize(b.project||b.files)}catch{fail('Source checks failed. Check paths, test steps, file sizes, HTML restrictions, CSS and JavaScript syntax.')}
        r.custom={...source,spec:r.custom.spec,revision:r.custom.revision+1,updated:Date.now(),checks:Custom.checks(source.project),history:[Custom.snapshot(r.custom),...(r.custom.history||[])].slice(0,2)}
        r.customNotice='Custom source saved. Preview and test before export.'
      }else{
        const prior=r.custom?.history?.find(x=>x.revision===b.revision)
        if(!prior)fail('Revision unavailable.',404)
        const source=Custom.normalize(prior.project||prior.files)
        r.custom={...source,spec:Venture.validate(prior.spec),revision:r.custom.revision+1,updated:Date.now(),checks:Custom.checks(source.project),history:[Custom.snapshot(r.custom),...r.custom.history.filter(x=>x!==prior)].slice(0,2)}
        r.customNotice='Previous custom source restored.'
      }
      if(!await patcher(rest,path,r)())fail('Project changed. Reload.',409)
      return send(r)
    }
    if(['studio-save','studio-restore','studio-refine'].includes(action)&&post){
      if(r.status!=='complete'||!r.venture||!safeId(r.rev))fail('Finish the project before editing its draft.',409)
      const b=await getBody(req)
      if(b.rev!==r.rev)fail('Project changed. Reload the studio before saving.',409)
      try{
        if(action==='studio-restore')r.studio=Studio.restore(r,b.sequence)
        else if(action==='studio-save')r.studio=Studio.save(r,b)
        else{
          if(!routes.length||r.usage.length>=planner.limit(r))fail('No AI calls remain for this project.',409)
          if(b.confirm!==true)fail('Confirm the AI refinement request.')
          const instruction=Studio.plain(b.instruction,750)
          r.studio={...Studio.draft(r),pending:instruction,notice:'AI refinement queued.'}
          r.status='running';r.error=''
        }
      }catch(e){if(e.publicMessage)throw e;fail('Draft did not pass validation. Check fields, memory and limits.')}
      if(!await patcher(rest,path,r)())fail('Project changed. Reload the studio before saving.',409)
      return send(r)
    }
    if(action==='feedback'&&get)return send({feedback:await hosted.founderFeedback(owner,id)})
    if(action==='publication'&&get)return send({publication:await hosted.status(owner,id)})
    if(action==='publish'&&post){
      if((await getBody(req)).confirm!==true)fail('Confirm publishing the reviewed product.',400)
      return send({publication:await hosted.publish(owner,r)})
    }
    if(action==='offer'&&post){const b=await getBody(req,2048);if(b.confirm!==true)fail('Confirm the payment link.');return send({publication:await hosted.offer(owner,id,b)})}
    if(['growth-apply','growth-undo'].includes(action)&&post){
      if((await getBody(req,1024)).confirm!==true)fail('Confirm the copy change.')
      const undo=action==='growth-undo'
      if(!undo&&!r.growthDraft)fail('No improvement draft.',409)
      if(!undo)Venture.validate({...r.venture,headline:r.growthDraft.headline,description:r.growthDraft.description})
      const updated=await rest('rpc/yuktam_growth_copy','POST',{p_owner:owner,p_run:id,p_old:r.rev,p_new:randomUUID(),p_draft:undo?{}:{headline:r.growthDraft.headline,description:r.growthDraft.description},p_undo:undo})
      if(!updated)fail('No compatible copy update or rollback available.',409)
      return send(updated)
    }
    if(['growth-discard','growth-stop'].includes(action)&&post){
      if(r.status!=='complete')fail('Wait until the current step finishes or cancel the run.',409)
      if(action==='growth-discard')delete r.growthDraft;else r.growthAuto=false
      if(!await patcher(rest,path,r)())fail('Project changed. Refresh.',409)
      return send(r)
    }
    if(action==='pause'&&post)return send({publication:await hosted.pause(owner,id)})
    if(get)return send(r)
    if(!post||!action)fail('Invalid action.',405)
    if(!safeId(r.rev))fail('Open the original server to continue this legacy project.',409)
    const patch=patcher(rest,path,r)
    if(action==='cancel'&&['running','review'].includes(r.status)){
      if(r.customPending){Custom.stop(r,'Custom build cancelled. Previous revision retained.','cancelled');delete r.busyUntil;if(!await patch())fail('Project changed.',409);return send(r)}
      if(r.studio?.pending){delete r.studio.pending;r.studio.notice='AI refinement cancelled. Previous draft retained.';r.status='complete';delete r.busyUntil;if(!await patch())fail('Project changed.',409);return send(r)}
      r.status='cancelled';Workspace.finish(r,'cancelled');delete r.busyUntil
      if(r.plan)r.plan.status='cancelled'
    }else{
      if(action==='advance'&&r.status==='running'&&r.publishPending===true){
        const input=await getBody(req)
        if(input.rev!==r.rev)return send(r)
        const finished=await finishPublication(rest,owner,r)
        return send(finished||(await rest(path+'&select=body'))[0]?.body||r)
      }
      if(!routes.length)fail('AI is unavailable.',503)
      if(action!=='advance'&&r.usage.length>=planner.limit(r)&&!r.busyUntil)fail('Project budget reached.',409)
      if(action==='advance'&&r.status==='running'){
        const input=await getBody(req)
        if(input.rev!==r.rev||r.busyUntil>Date.now())return send(r)
        if(!await advanceOnce(r,env,routes,patch,()=>hosted.growthMaterial(owner,r.id,r.growthCursor||0))){
          const latest=(await rest(path+'&select=body'))[0]?.body
          if(latest)return send(latest)
          fail('Project unavailable.',404)
        }
      }else if(action==='approve'&&r.status==='review'){
        if(r.autoPublish===true||r.growthAuto===true){const input=await getBody(req,1024);if(input.publishApproved!==true)r.autoPublish=false;if(input.growthApproved!==true)r.growthAuto=false}
        if(r.plan)W.approve(r.plan)
        r.status='running'
      }else if(action==='venture'&&r.status==='complete'&&!r.venture){
        r.ventureBuilding=true;r.status='running'
      }else if(action==='build'&&r.status==='complete'&&!r.app){
        r.building=true;r.status='running'
      }else if(action==='retry'&&['failed','cancelled'].includes(r.status)){
        r.status='running';r.error='';if(r.directBuild&&!r.venture)Workspace.queue(r,r.brief.idea)
      }else fail('Check the latest project status.',409)
    }
    if(!await patch()){
      const latest=(await rest(path+'&select=body'))[0]?.body
      if(latest)return send(latest)
      fail('Project unavailable.',404)
    }
    return send(r)
  }catch(e){
    return send({error:e.publicMessage||(e instanceof SyntaxError?'Invalid request.':'Service unavailable. Please retry shortly.')},e.publicMessage?e.status:e instanceof SyntaxError?400:503)
  }
}
module.exports=(req,res)=>handler(req,res,process.env)
module.exports.handler=handler
