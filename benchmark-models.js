'use strict'
// Internal evaluation only. No direct NVIDIA calls, customer data, paid models,
// add-ons, automatic retries, or production secrets. Run from a trusted checkout.
const fs=require('node:fs'),path=require('node:path'),P=require('./providers'),V=require('./venture'),Custom=require('./custom-code'),{availability}=require('./model-catalog')
const tasks=[
 {idea:'Study planner',audience:'University students',values:['Physics',30,'2026-12-28','Planned'],direction:'Editorial study dashboard, deep forest and ivory, calm typography and practical schedule.'},
 {idea:'Client CRM',audience:'Independent designers',values:['Acme Studio',2500,'New'],direction:'A sophisticated studio CRM, plum and parchment, editorial typography and actionable lead tracking.'}
]
const plan=[{action:'expectVisible',selector:'#bench-add'},{action:'click',selector:'#bench-add'},{action:'expectText',selector:'#bench-count',value:'1'},{action:'expectRecords',collection:0,count:1}]
function context(t){
 const brief={idea:t.idea,audience:t.audience}
 return {brief,product:V.sample({brief}),instruction:t.direction+' Build a responsive, polished working product. Include button #bench-add which stores one real record in collection 0 with the exact synthetic values '+JSON.stringify(t.values)+', and #bench-count displaying its persisted count starting at 0. Keep all workflows functional and show loading/error states. Use multi-file output and an actionable empty state.'}
}
function requestBody(cfg,t){
 return {model:cfg.model,messages:[{role:'system',content:Custom.prompt},{role:'user',content:JSON.stringify(context(t))}],max_tokens:7000,temperature:0,stream:false,...P.responseFormat(cfg,{type:'json_object'}),...P.completionOptions(cfg)}
}
async function responseJson(response,limit=256000){
 let bytes=0,parts=[]
 for await(const part of response.body){bytes+=part.byteLength;if(bytes>limit)throw Error('Response too large');parts.push(part)}
 return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
// Classify provider errors without logging their bodies or any user/key data.
async function classify(response){
 let message=''
 try{const d=await responseJson(response,32000);message=String(d?.error?.message||'').slice(0,500).toLowerCase()}catch{}
 if(response.status===404){
  if(/no endpoints|no provider|no route/.test(message))return 'No eligible provider endpoint'
  if(/invalid model|model not found|unknown model/.test(message))return 'Model missing or unavailable'
  return 'Model or eligible endpoint unavailable'
 }
 if(response.status===429)return 'Rate limited'
 if(response.status===401||response.status===403)return 'Provider access denied'
 if(response.status===402)return 'Credit or budget restriction'
 return 'Provider HTTP '+response.status
}
async function evaluate(model,key,t,request=fetch){
 const cfg=P.freeRoute(model,key),start=performance.now(),report={model,task:t.idea,latencyMs:null,status:null,valid:false,finish:null,inputTokens:null,outputTokens:null,cost:null}
 let output
 const signal=AbortSignal.timeout(cfg.timeout)
 try{
  const response=await request(cfg.url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(requestBody(cfg,t)),signal})
  report.status=response.status
  if(!response.ok){report.error=await classify(response);return {report}}
  const data=await responseJson(response),choice=data.choices?.[0],usage=data.usage||{}
  report.finish=['stop','length','tool_calls','content_filter','error'].includes(choice?.finish_reason)?choice.finish_reason:'other'
  for(const [k,v] of [['inputTokens',usage.prompt_tokens],['outputTokens',usage.completion_tokens]])if(Number.isSafeInteger(v))report[k]=v
  if(typeof usage.cost==='number'&&Number.isFinite(usage.cost))report.cost=usage.cost
  if(report.cost>0){report.error='Unexpected nonzero provider cost; stop evaluation';return {report}}
  if(report.finish==='length'){report.error='Truncated';return {report}}
  try{output=Custom.normalize(P.parseCompletion(choice?.message?.content));if(!output.project)throw Error('Not multi-file');report.valid=true;report.files=output.project.files.length}
  catch{report.error='Invalid multi-file output';output=undefined}
 }catch{report.error=signal.aborted?'Timed out before complete response':'Request or response failure'}
 finally{report.latencyMs=Math.round(performance.now()-start)}
 return {report,output}
}
async function main(){
 if(!process.argv.includes('--live'))throw Error('Live evaluation requires --live.')
 if(!process.env.OPENROUTER_API_KEY)throw Error('Configure OPENROUTER_API_KEY securely before benchmarking.')
 const catalog=await availability()
 const listed=new Set(catalog.requested.filter(x=>x.ready).map(x=>x.id))
 const root=path.resolve(process.env.BENCHMARK_OUTPUT||'benchmark-results')
 fs.mkdirSync(root,{recursive:true});const reports=[]
 // The same model family baseline is served through OpenRouter only; no direct NVIDIA key.
 for(const [m,model] of Object.keys(P.freeModels).entries())for(const [i,t] of tasks.entries()){
  const id='model-'+m+'-task-'+i,{report,output}=listed.has(model)?await evaluate(model,process.env.OPENROUTER_API_KEY,t):{report:{model,task:t.idea,latencyMs:null,status:null,valid:false,error:'No currently verified free endpoint'}}
  report.id=id;reports.push(report);console.log(JSON.stringify(report))
  fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(reports,null,2))
  if(output)fs.writeFileSync(path.join(root,id+'.json'),JSON.stringify(output.project))
  if(report.cost>0)throw Error('Unexpected nonzero cost; remaining requests cancelled.')
 }
 if(!reports.some(r=>r.valid))throw Error('No model produced a valid project; benchmark failed.')
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={tasks,plan,context,requestBody,evaluate}
