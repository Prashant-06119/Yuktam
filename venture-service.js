'use strict'
const Venture=require('./venture')
const {Script}=require('node:vm')
function queueVenture(r){
  if(r.status!=='complete'||!r.ventureAuto||r.venture)return false
  r.ventureBuilding=true;r.status='running';return true
}
// Never persist provider messages or raw model content. Only expose known local validation messages.
const issues=new Set(['Choose a supported layout.','Invalid product definition.','Choose a valid product theme.','Choose one to five collections.','Exactly three features are required.','Choose two to eight useful fields, with a text field first.','Unsupported field.','Choose two to five options.','Names must be distinct.','Use short plain text.','Choose up to three automation rules.','Invalid record automation.','Invalid automation value.','Incompatible automation fields.','Missing automation value.','Invalid automation text.','Invalid number formula.','Formula requires two ordinary number fields.','Use value 0 for calculated automation fields.','Import check failed.','Calculation check failed.'])
function safeIssue(error){return issues.has(error?.message)?error.message:error instanceof SyntaxError?'Malformed JSON or compiled output.':'Product schema or quality check failed.'}
function normalizeCollections(raw){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.collections)||raw.automations?.length||raw.collections.some(c=>c?.fields?.some(f=>f?.formula)))return raw
  const collections=raw.collections.map(c=>{
    if(!c||!Array.isArray(c.fields)||c.fields.length<2||c.fields.length>8||c.fields[0]?.type==='text')return c
    const pos=c.fields.findIndex(f=>f?.type==='text')
    if(pos>0)return {...c,fields:[c.fields[pos],...c.fields.filter((_,i)=>i!==pos)]}
    // A record must have an editable title for the record runtime. Preserve all model fields.
    if(pos<0&&c.fields.length<8&&!c.fields.some(f=>typeof f?.label==='string'&&f.label.trim().toLowerCase()==='record name'))
      return {...c,fields:[{label:'Record name',type:'text'},...c.fields]}
    return c
  })
  return {...raw,collections}
}
function normalizeFeatureCards(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.features)||!Array.isArray(raw.collections)||!raw.collections.length)return raw
  const features=raw.features.slice(0,3)
  // Fill missing display cards with truthful capabilities of the actual record runtime, not invented AI output.
  const runtime=[
    {title:'Record management',description:'Add, edit and delete records in your workspace.'},
    {title:'Find your records',description:'Search your saved records by their field values.'},
    {title:'Workspace overview',description:'See record counts across your collections.'}
  ]
  for(const card of runtime)if(features.length<3&&!features.some(f=>f?.title===card.title))features.push(card)
  return {...raw,features}
}
function releaseChecks(spec,id){
  const checks=Venture.qa(spec,id)
  new Script(Venture.compile(spec,id).split('<script>')[1].split('</script>')[0])
  return [...checks,'Compiled JavaScript syntax']
}
async function buildVenture(r,ask,signal){
  const context={...(r.directBuild?{productInstruction:'Create a bounded product schema directly from the full founder prompt. Infer missing audience and workflow assumptions from the prompt, not a predefined startup template. Focus on the requested product; do not claim unverified market demand.'}:{}),idea:r.brief.idea,audience:r.brief.audience,price:r.brief.price,scope:r.plan?.outputs?.product||r.steps[1],design:r.plan?.outputs?.design,developer:r.plan?.outputs?.developer,marketing:r.plan?.outputs?.marketing,growth:r.plan?.outputs?.growth}
  let error
  for(let pass=0;pass<2;pass++){
    try{
      const raw=await ask(7,{...context,correction:pass?'Previous definition failed validation: '+safeIssue(error)+' Return the complete object, not a partial correction.':''})
      if(signal.aborted||r.status==='cancelled')return
      const spec=Venture.validate(normalizeFeatureCards(normalizeCollections(raw))),checks=releaseChecks(spec,r.id)
      r.venture=spec;r.ventureChecks=checks;r.ventureBuilding=false;r.status='complete';r.error=''
      return
    }catch(e){error=e;if(r.usage?.length)r.usage.at(-1).validation=safeIssue(e);if(signal.aborted||r.status==='cancelled')return;if(/budget/i.test(e.message))break}
  }
  throw error||Error('Product build failed.')
}
module.exports={queueVenture,buildVenture,normalizeFeatureCards,normalizeCollections,releaseChecks}
