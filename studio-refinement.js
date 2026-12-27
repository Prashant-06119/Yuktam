'use strict'
const S=require('./studio/js/studio-core'),{normalizeCollections,normalizeFeatureCards}=require('./venture-service'),{Script}=require('node:vm'),V=require('./venture')
async function refine(run,ask,signal){
  const draft=S.draft(run),instruction=run.studio.pending
  let failure
  for(let pass=0;pass<2;pass++){
    try{
      const raw=await ask(7,{idea:run.brief.idea,audience:run.brief.audience,currentProduct:draft.spec,founderMemory:draft.memory,requestedRevision:instruction,correction:pass?'Return a complete valid product. Previous response did not pass schema or compilation.':''})
      if(signal.aborted||run.status==='cancelled')return
      const spec=V.validate(normalizeFeatureCards(normalizeCollections(raw)))
      new Script(V.compile(spec,run.id).split('<script>')[1].split('</script>')[0])
      run.studio=S.save(run,{spec,memory:draft.memory},'ai');run.status='complete';run.error='';return
    }catch(e){failure=e;if(run.usage?.length)run.usage.at(-1).validation='Revision did not pass validation or provider call failed.';if(signal.aborted||run.status==='cancelled')return;if(/budget/i.test(e.message))break}
  }
  // Keep the previous checked draft and all live customer workspaces intact.
  run.studio={...draft,notice:'AI refinement did not pass checks. Previous draft retained.'};delete run.studio.pending
  run.status='complete';run.error=''
}
module.exports={refine}
