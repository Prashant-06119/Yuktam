'use strict'
const W = require('./workforce')
const F = require('./engine')
const P = require('./providers')
const {makeAdapter} = require('./workforce-model')

const limit = r => r.plan ? 36 : 12
const routeIndex = {ceo:1,market:0,competitor:0,strategy:2,product:1,design:1,developer:5,qa:5,security:5,devops:5,marketing:4,growth:3}
function snapshot(r) {
  if (!r) return null
  return {...r.plan,id:r.id,calls:r.usage.length,status:r.status,error:r.error,web:r.web,sync:r.sync}
}
function attach(r, brief) {
  r.plan = W.create(brief || r.brief.idea)
  r.labels = W.roles.map(x=>x.name)
  return r
}
function validCitations(answer,role,sources) {
  const ids = new Set(sources.map(x=>x.id))
  const refs = [...JSON.stringify(answer??'').matchAll(/\[(S\d+)\]/g)]
  return refs.every(m=>ids.has(m[1])) && (role!=='market'||!sources.length||refs.length>0)
}
async function execute(r,{signal,routes,env,factory,checkpoint,single=false}) {
  const plan = r.plan
  plan.status = 'running'
  plan.error = ''
  const sources = [...F.evidence(r.brief),...r.web||[]]
  r.sources = sources
  let record
  const options = {
    signal, maxCalls:limit(r)-r.usage.length,
    order:role=>P.order(routes,routeIndex[role],env),
    onCall(cfg={}){
      if(r.usage.length>=limit(r))throw Error('Run budget reached.')
      record = {role:r.steps.length,model:cfg.model||'fixture',provider:cfg.provider||'fixture',input:null,output:null,usd:null,started:Date.now()}
      r.usage.push(record)
      checkpoint()
    },
    onInvalid(reason){if(record)record.validation=reason},
    onResult(status,usage,cfg){
      record.httpStatus = status
      if(!Number.isSafeInteger(usage?.prompt_tokens)||!Number.isSafeInteger(usage?.completion_tokens))return
      record.input=usage.prompt_tokens
      record.output=usage.completion_tokens
      if(cfg.inRate!=null&&cfg.outRate!=null)record.usd=(record.input*cfg.inRate+record.output*cfg.outRate)/1e6
    }
  }
  const ask = factory ? factory(options) : makeAdapter(routes,options)
  while(r.status==='running' && plan.status==='running'){
    await W.advance(plan, async input=>{
      const result=await ask({...input,correction:input.correction&&record?.validation?input.correction+' Previous output failed: '+record.validation+'. Keep it concise, complete and cite only known markers.':input.correction,context:{audience:r.brief.audience,economics:F.money(r.brief),sources}})
      if(!result){if(record&&!record.validation)record.validation='Missing JSON object';return null}
      try{W.check(input.role,result)}catch{if(record)record.validation='Role field mismatch';return null}
      if(!validCitations(result,input.role.id,sources)){
        if(record)record.validation='Missing or unknown source marker'
        return null
      }
      return result
    })
    if(signal.aborted||r.status==='cancelled')return
    // Explicit private-only delegation skips the scope pause, never authorizes public release.
    if(plan.status==='review'&&r.privateAuto===true){W.approve(plan);r.scopeApproval='preauthorized-private';r.autoPublish=false;r.growthAuto=false}
    r.steps=Object.values(plan.outputs)
    if(r.steps[3])r.steps[3]={...F.money(r.brief),...r.steps[3]}
    r.status=plan.status
    r.error=plan.error==='Model request failed'?(P.describeFailure(r.usage.at(-1)?.httpStatus)||plan.error):plan.error==='Invalid role output'&&r.usage.at(-1)?.validation?plan.error+': '+r.usage.at(-1).validation:plan.error
    checkpoint()
    if(single)break
  }
}
module.exports={attach,execute,snapshot,limit,validCitations}

