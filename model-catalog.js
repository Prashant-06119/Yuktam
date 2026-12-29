'use strict'
// Public metadata only: no keys, inference, user prompts, paid add-ons or BYOK.
const P=require('./providers')
const url='https://openrouter.ai/api/v1/models'
const safeId=/^[a-z0-9][a-z0-9_.-]{0,70}\/[a-z0-9][a-z0-9_.-]{0,100}:free$/
function zeroPrice(p){
 return !!p&&['prompt','completion'].every(k=>Object.hasOwn(p,k))&&Object.values(p).every(v=>(typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number(v)===0)
}
function inspect(data){
 if(!Array.isArray(data?.data))throw Error('Invalid model catalog')
 const free=data.data.filter(m=>typeof m.id==='string'&&safeId.test(m.id)&&zeroPrice(m.pricing))
 const entry=m=>({id:m.id,context:Number.isSafeInteger(m.context_length)?m.context_length:null,json:Array.isArray(m.supported_parameters)&&m.supported_parameters.includes('response_format')})
 return {requested:Object.keys(P.freeModels).map(id=>({id,listed:free.some(m=>m.id===id)})),candidates:free.filter(m=>/glm|nemotron|qwen|deepseek|coder|coding|particle|flint|kimi|devstral|gpt-oss|gemma|mistral|trinity|stepfun|longcat/i.test(m.id)).map(entry).slice(0,60)}
}
async function publicJson(target,request=fetch){
 const r=await request(target,{redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error('Catalog HTTP '+r.status)
 let size=0,parts=[]
 for await(const part of r.body){size+=part.byteLength;if(size>4000000)throw Error('Catalog exceeds size limit');parts.push(part)}
 return JSON.parse(Buffer.concat(parts).toString('utf8'))
}
async function readCatalog(request=fetch){return inspect(await publicJson(url,request))}
async function readEndpoints(id,request=fetch){
 if(!safeId.test(id)||!Object.hasOwn(P.freeModels,id))throw Error('Invalid endpoint model')
 const data=await publicJson(url+'/'+id+'/endpoints',request)
 if(!Array.isArray(data?.data?.endpoints))throw Error('Invalid endpoint catalog')
 return data.data.endpoints.filter(e=>zeroPrice(e.pricing)).map(e=>({status:Number.isInteger(e.status)?e.status:null,uptime:Number.isFinite(e.uptime_last_30m)?e.uptime_last_30m:null,json:Array.isArray(e.supported_parameters)&&e.supported_parameters.includes('response_format')}))
}
async function availability(request=fetch){
 const catalog=await readCatalog(request)
 for(const row of catalog.requested){
  if(!row.listed)continue
  try{row.endpoints=await readEndpoints(row.id,request);row.ready=row.endpoints.some(e=>e.status===0&&e.uptime!==0&&(!P.freeModels[row.id]||e.json))}
  catch{row.ready=false;row.endpointError='Cannot verify public endpoint metadata'}
 }
 return catalog
}
if(require.main===module)availability().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={inspect,readCatalog,readEndpoints,availability,zeroPrice}
