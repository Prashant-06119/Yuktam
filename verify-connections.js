'use strict'
// Opt-in, read-only checks. Never send prompts, return customer data or print secrets.
const {specs}=require('./providers')
const {createServer}=require('./server')
async function verify(env,request=fetch,log=console.log){
 const app=createServer(env,':memory:')
 app.close()
 let checked=0,failed=0
 async function check(name,url,headers,accept){
   checked++
   try{
     const response=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(12000)})
     if(!response.ok){failed++;log(name+' · HTTP '+response.status+' · check settings and permissions');return}
     const parts=[];let bytes=0;for await(const part of response.body){bytes+=part.length;if(bytes>4194304)throw Error('Response too large');parts.push(part)}const ok=accept(JSON.parse(Buffer.concat(parts).toString('utf8')))
     if(!ok)failed++
     log(name+(ok?' · OK':' · unexpected result or missing model ID'))
   }catch{failed++;log(name+' · unavailable or timed out')}
 }
 if(env.SUPABASE_URL){
   const root=env.SUPABASE_URL.replace(/\/$/,'')
   const secret=env.SUPABASE_SECRET_KEY
   await check('Supabase Auth',root+'/auth/v1/settings',{apikey:env.SUPABASE_PUBLISHABLE_KEY},x=>!!x&&typeof x==='object'&&!Array.isArray(x))
   await check('Supabase table',root+'/rest/v1/yuktam_runs?select=id,owner,created_at,body&limit=0',
     {apikey:secret,...(secret.startsWith('eyJ')?{Authorization:'Bearer '+secret}:{})},x=>Array.isArray(x)&&x.length===0)
 }
 for(const [name,root] of specs){
   const model=env[name+'_MODEL'],key=env[name+'_API_KEY']
   if(!model&&!key)continue
   if(!model||(!key&&name!=='OLLAMA')){failed++;log(name+' · incomplete provider settings');continue}
   await check(name+' model catalog',root+'/models',key?{Authorization:'Bearer '+key}:{},x=>x.data?.some(m=>m.id===model))
 }
 if(!checked&&!failed)log('No Supabase or named models configured. Offline tools are available.')
 log('Catalog checks only. Test sign-in, saving, JSON generation and optional services separately.')
 return failed
}
if(require.main===module)verify(process.env).then(n=>{if(n)process.exitCode=1}).catch(()=>{console.error('Check configuration with npm run doctor.');process.exitCode=1})
module.exports=verify
