'use strict'
const env=process.env
const {specs,routes}=require('./providers')
const {createServer}=require('./server')
const fs=require('node:fs')
async function models({ environment = env, providers = specs, request = fetch, log = console.log } = {}) {
  let count = 0
  for (const [name, base] of providers) {
    const key = environment[name + '_API_KEY']
    if (!key && name !== 'OLLAMA') continue
    if (name === 'OLLAMA' && !environment.OLLAMA_MODEL) continue
    count++
    try {
      const response = await request(base + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {}, redirect: 'error', signal: AbortSignal.timeout(15000) })
      if (!response.ok) { log(name, 'Model list unavailable. HTTP', response.status); continue }
      const chunks = []; let bytes = 0
      for await (const part of response.body) {
        bytes += part.length
        if (bytes > 4194304) throw Error('Model list too large')
        chunks.push(part)
      }
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const ids = data.data.map(m => m.id).filter(s => typeof s === 'string' && /^[a-zA-Z0-9_:.@\/-]+$/.test(s))
      log(name + '_MODEL - available IDs (check JSON support and cost separately)\n' + ids.join('\n'))
    } catch { log(name, 'Check the provider dashboard for model IDs.') }
  }
  if (!count) log('Fill a provider API key in .env, then rerun this command.')
}
async function doctor(){
  console.log('Node',process.version,'· Node 24+ expected')
  if(+process.versions.node.split('.')[0]<24)throw Error('Use Node 24 or newer.')
  console.log('Local settings file',fs.existsSync('.env')?'found':'absent · offline defaults')
  const app=createServer(env,':memory:')
  for(const [name] of specs){
    const a=env[name+'_API_KEY'],b=env[name+'_MODEL']
    if(name!=='OLLAMA'&&!!a!==!!b)console.log(name,'incomplete · set both key and model')
  }
  const providers=routes(env).map(p=>p.provider)
  console.log('Model routes',providers.join(', ')||(env.MODEL_NAME?'custom endpoint':'disabled'))
  console.log('Tavily',env.TAVILY_API_KEY?'configured':'disabled')
  console.log('Supabase',env.SUPABASE_URL?'configured · apply supabase/schema.sql':'disabled')
  console.log('Razorpay',env.RAZORPAY_KEY_ID?(env.BILLING_MODE==='live'?'LIVE mode':'test settings present'):'disabled')
  console.log('Local Docker lab',!env.PUBLIC_ORIGIN&&env.ENABLE_DOCKER_LAB==='yes'?'enabled':'disabled')
  console.log('Configuration check only. No external services contacted.')
  app.close()
}
if(require.main===module)(process.argv[2]==='models'?models():doctor()).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={models}
