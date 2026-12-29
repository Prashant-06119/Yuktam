'use strict'
// Prompt-first startup runs use the existing product schema and source validator.
// No model response or customer data is invented; unknown requirements remain assumptions.
const F=require('./engine')
const DEFAULT_AUDIENCE='Intended users described in the prompt (unconfirmed)'
function create(input,mode='Cloud AI'){
 const b={idea:input.idea,audience:typeof input.audience==='string'&&input.audience.trim()?input.audience:DEFAULT_AUDIENCE,notes:input.notes??'',price:input.price??299,cost:input.cost??60,fixed:input.fixed??3000}
 const r=F.create(b,mode)
 Object.assign(r,{directBuild:true,privateAuto:true,ventureAuto:true,ventureBuilding:true,customAuto:true,autoPublish:false,growthAuto:false,conversation:[{instruction:r.brief.idea,state:'queued',at:Date.now()}]})
 return r
}
function queue(r,instruction){
 const turns=Array.isArray(r.conversation)?r.conversation:[]
 if(turns.at(-1)?.state==='queued'&&turns.at(-1)?.instruction===instruction)return
 r.conversation=[...turns,{instruction,state:'queued',at:Date.now()}].slice(-12)
}
function finish(r,state){
 if(r.conversation?.at(-1)?.state==='queued')r.conversation.at(-1).state=state
}
function memory(r){
 return (r.conversation||[]).filter(t=>t.state==='saved').slice(-8).map(t=>t.instruction)
}
module.exports={create,queue,finish,memory,DEFAULT_AUDIENCE}
