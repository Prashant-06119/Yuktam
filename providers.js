'use strict'
const specs=[['GEMINI','https://generativelanguage.googleapis.com/v1beta/openai'],['GROQ','https://api.groq.com/openai/v1'],['NVIDIA','https://integrate.api.nvidia.com/v1'],['OPENROUTER','https://openrouter.ai/api/v1'],['OLLAMA','http://127.0.0.1:11434/v1']]
function routes(env){return specs.filter(([n])=>env[n+'_MODEL']&&(n==='OLLAMA'||env[n+'_API_KEY'])).map(([n,url])=>({url:url+'/chat/completions',model:env[n+'_MODEL'],key:env[n+'_API_KEY'],provider:n,inRate:rate(env[n+'_INPUT_RATE']),outRate:rate(env[n+'_OUTPUT_RATE']),timeout:90000}))}
async function fallback(list,call,signal){let last;for(const p of list){if(signal?.aborted)throw Error('Cancelled.');try{return await call(p)}catch(e){last=e;if(signal?.aborted)throw e}}throw last||Error('No model configured.')}
function rate(x){return x?.trim()&&Number.isFinite(+x)&&+x>=0?+x:null}
function order(routes,i,env){
  const role=['RESEARCH','PRODUCT','PRICING','LAUNCH','COPY','DEVELOPER','DEVELOPER','DEVELOPER','LAUNCH','DEVELOPER'][i]
  const prefs=(env['ROUTE_'+role]||'').toUpperCase().split(',').map(s=>s.trim())
  const pos=p=>prefs.includes(p.provider)?prefs.indexOf(p.provider):100
  return [...routes].sort((a,b)=>pos(a)-pos(b))
}
async function research(brief,key,signal){
  const query=brief.idea.slice(0,240)+' '+brief.audience.slice(0,95)+' competitors alternatives pricing'
  const response=await fetch('https://api.tavily.com/search',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({query,max_results:4,search_depth:'basic'}),signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])})
  if(!response.ok)throw Error('Research HTTP '+response.status)
  const chunks=[];let bytes=0
if(!response.body)throw Error('Empty research response')
  for await(const chunk of response.body){
    bytes+=chunk.byteLength
    if(bytes>256000)throw Error('Research response too large')
    chunks.push(chunk)
  }
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8')),hits=[]
  if(!data||!Array.isArray(data.results))throw Error('Invalid research response')
  for(const x of (data.results||[]).slice(0,4)){
    if(typeof x.url!=='string'||x.url.length>1500||!URL.canParse(x.url))continue
    const u=new URL(x.url)
    if(!['http:','https:'].includes(u.protocol)||u.username||u.password||hits.some(h=>h.url===u.href))continue
    hits.push({id:'S'+(10001+hits.length),text:[String(x.title||'Source').slice(0,130),u.href,String(x.content||'').slice(0,520)].join(' — ').replace(/\s+/g,' '),url:u.href})
  }
  return hits
}
function completionOptions(cfg){
  return cfg.provider==='NVIDIA'&&/^nvidia\/nemotron-3\.5-(?:lightning|super)/i.test(cfg.model)
    ? {chat_template_kwargs:{enable_thinking:false}} : {}
}
function parseCompletion(content){
  if(typeof content!=='string')throw Error('Missing model output')
  const clean=content.replace(/^\uFEFF/,'').trim()
  const fenced=clean.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return JSON.parse(fenced?fenced[1]:clean)
}
function describeFailure(status){
  if(status===410)return 'The configured AI model has been retired. Select an available model and retry.'
  if(status===401||status===403)return 'AI provider access denied. Check server credentials and model access.'
  if(status===429)return 'AI provider rate limit or quota reached. Wait or check quota before retrying.'
  if(status===400||status===422)return 'AI provider rejected the request. Check model and structured output support.'
  if(status>=500)return 'AI provider temporarily unavailable. Try again later.'
  return null
}
module.exports={specs,routes,fallback,research,order,completionOptions,parseCompletion,describeFailure}
