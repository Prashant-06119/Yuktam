'use strict'
const $=id=>document.getElementById(id)
const form=document.querySelector('form'),dialog=document.querySelector('dialog')
let config={},useModel=false,current=null,selected=0,poll=null

function el(name,text,cls){
  const e=document.createElement(name);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e
}
function button(text,cb,cls){
  const e=el('button',text,cls);e.type='button';e.onclick=()=>invoke(cb);return e
}
async function invoke(cb){
  $('error').hidden=true
  try{await cb()}catch(e){dialog.close();$('error').textContent=e.message;$('error').hidden=false;$('error').scrollIntoView({block:'center'})}
}
async function api(path,method='GET',body){
  const r=await fetch('/api/'+path,{method,headers:{'X-Founder':config.token||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
  const json=await r.json()
  if(r.status===401&&config.email&&!path.startsWith('auth/')){location.reload();throw Error('Session expired. Please sign in again.')}
  if(!r.ok)throw Error(json.error||'Server request failed.')
  return json
}
function popup(title,...nodes){
  $('dialogTitle').textContent=title;$('dialogBody').replaceChildren(...nodes);dialog.showModal()
}
$('close').onclick=()=>dialog.close()
let full=new URLSearchParams(location.search).get('mode')==='team',direct=!full,workspaceTab='preview',previewKey='',viewRevision='',workspaceSending=false
const specialists=[
 ['CEO & orchestrator','Define objectives, sequence and risks.'],
 ['Market researcher','Review evidence and audience gaps.'],
 ['Competitor analyst','Compare alternatives and positioning.'],
 ['Business strategist','Check costs and the business model.'],
 ['Product manager','Propose scope for your approval.'],
 ['UI/UX designer','Map the essential user journey.'],
 ['Software developer','Plan architecture and implementation.'],
 ['QA engineer','Define acceptance checks.'],
 ['Security engineer','Identify threats and controls.'],
 ['DevOps engineer','Plan releases and rollback.'],
 ['Marketing specialist','Draft an acquisition experiment.'],
 ['Growth strategist','Select metrics and decision rules.']
]
const roster=r=>(r?!!r.plan:full)?specialists:Forge.roles
function selectPath(v){
  direct=v==='direct';full=v===true;if(!direct)$('advanced').open=true

  mode();team()
}
$('direct').onclick=()=>selectPath('direct')
$('fast').onclick=()=>selectPath(false)
$('full').onclick=()=>selectPath(true)
$('privateAuto').onchange=$('customAuto').onchange=mode
function mode(){
  useModel=!!(config.model&&(!config.cloud||config.email))
  $('direct').hidden=!!(config.token&&!config.serverless);$('audience').required=false
  $('direct').setAttribute('aria-pressed',String(direct))
  $('fast').setAttribute('aria-pressed',String(!full&&!direct))
  $('full').setAttribute('aria-pressed',String(full))

  $('webLabel').hidden=!(!direct&&useModel&&config.search)
  $('privateAutoLabel').hidden=!(full&&useModel)
  $('customAutoLabel').hidden=!(full&&useModel&&config.serverless)
  const privateOnly=full&&($('privateAuto').checked||$('customAuto').checked&&config.serverless)
  if(privateOnly){$('autoPublish').checked=false;$('growthAuto').checked=false}
  $('autoPublishLabel').hidden=privateOnly||!(full&&useModel&&config.autolaunch)
  $('growthAutoLabel').hidden=privateOnly||!(full&&useModel&&config.background)
  $('backgroundLabel').hidden=!((full||direct)&&useModel&&config.background)
  $('account').hidden=!config.cloud
  $('account').textContent=config.email?'My account':'Sign in'
  $('mode').textContent=useModel?'AI connected':config.cloud&&!config.email?'Sign in required':'AI unavailable'
  $('start').firstChild.textContent=useModel?(direct?'Build my app ':full?'Run AI workforce ':'Run quick plan '):config.cloud&&!config.email?'Sign in to build ':'Check availability '
  $('start').formNoValidate=!useModel
  $('privacy').textContent=useModel?'Sends your brief and selected sources to '+config.provider+'. Up to 12 calls.':'Sign in to use a connected AI model.'

  if(direct){$('about').textContent='Product architect → custom developer. Build a private app directly from your prompt; use Startup builder for the full 12-agent research and planning workflow.';return}
  if(full){
    $('about').textContent=privateOnly?'All twelve agents will plan and build a private checked MVP within the existing call budget. Nothing is published until you authorize it.':'Review the first five decisions before the remaining seven specialists continue. The approved team plan automatically becomes a domain-specific web MVP, checks and launch kit.'
    $('privacy').textContent=useModel?'Sends your brief to '+config.provider+'. Up to 36 calls including retries and builds. Fees may apply.':'Sign in to use the AI workforce. A connected model is required.'
    return
  }
  $('about').textContent=useModel?'Each role calls '+config.model+' on '+config.provider+'. You review the plan before the last call.':'A connected model is required to run the plan.'
}
function settings(){
  popup('AI connection',el('strong',config.model?config.provider:'No provider available'),el('p','Your brief, selected sources and prior work are shared with the configured model. Each run allows up to 12 calls for a quick plan or 36 for the workforce, including retries. Search is optional.'))
  if(config.cloud&&!config.email)$('dialogBody').append(button('Sign in',()=>{dialog.close();account()},'primary'))
  else if(!config.model)$('dialogBody').append(button('Retry connection',async()=>{connect(await api('config'));dialog.close();if(!useModel)settings()},'primary'))

}
$('settings').onclick=$('configure').onclick=settings
const icons=[
 'M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0M15 15l6 6',
 'M3 7l9-5 9 5-9 5zM3 7v10l9 5 9-5V7M12 12v10',
 'M4 20V11M10 20V6M16 20V9M22 20V3',
 'M12 3v18M3 12h18M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
 'M3 21l2-6L17 3l4 4L9 19zM14 6l4 4M5 15l4 4'
]
function team(r){
  $('team').replaceChildren()
  if(r?.directBuild||!r&&direct){
    const done=r?.custom?2:r?.venture?1:0
    $('count').textContent=done+' / 2 stages';$('meter').hidden=!r;$('meter').max=2;$('meter').value=done
    for(const [i,name,desc] of [[0,'Product architect','Define product and data contract'],[1,'Custom developer','Generate source and validate files']]){
      const row=el('div',null,'role'+(i<done?' ready':r?.status==='running'&&done===i?' active':''))
      const glyph=el('div',i<done?'✓':'✦','glyph'),body=el('div');body.append(el('strong',name),el('small',i<done?'Saved':desc));row.append(glyph,body);$('team').append(row)
    }
    return
  }
  const list=roster(r)
  $('team').classList.toggle('large',list.length>5)
  $('count').textContent=r?r.steps.length+' / '+list.length+' done':list.length+' roles'
  $('meter').hidden=!r;$('meter').max=list.length;$('meter').value=r?.steps.length||0
  list.forEach(([name,desc],i)=>{
    const done=r&&i<r.steps.length,active=r&&r.steps.length===i&&r.status==='running'
    const row=button('',()=>{selected=i;render();$('results').scrollIntoView({block:'nearest'})},'role'+(done?' ready':'')+(active?' active':'')+(done&&selected===i?' selected':''))
    const glyph=el('div',null,'glyph'),text=el('div')
    glyph.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="'+(done?'M4 13l5 5L20 6':icons[i%icons.length])+'"/></svg>'
    text.append(el('strong',name),el('small',done?(selected===i?'Viewing output':'View output →'):active?'Running…':desc))
    row.disabled=!done;row.append(glyph,text);$('team').append(row)
  })
}
function read(){
  const b=Object.fromEntries(['idea','audience','notes','price','cost','fixed'].map(k=>[k,$(k).type==='number'?$(k).valueAsNumber:$(k).value]));if(direct&&!b.audience.trim())b.audience='Intended users described in the prompt (unconfirmed)';return Forge.validate(b)
}
function edit(b){
  $('handoff').hidden=true;clearTimeout(poll);current=null;selected=0;form.reset();$('followup').value='';workspaceTab='preview';updateWorkspace(null);if(location.protocol!=='file:')window.history.replaceState(null,'',location.pathname+location.search)
  if(b)for(const k of ['idea','audience','price','fixed','cost','notes'])$(k).value=b[k]|| (b[k]===0?0:'')
  $('sources').open=!!b?.notes;$('results').hidden=true;$('editor').hidden=false;$('error').hidden=true;team();mode();$('idea').focus()
}
$('reset').onclick=()=>edit()
$('edit').onclick=()=>edit(current.brief)
$('example').onclick=()=>edit({idea:'Life Pilot helps students finish focused study sessions without getting distracted by their phones.',audience:'JEE and NEET students in India',notes:'',price:149,cost:35,fixed:4000})
function download(name,text,type){
  const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
  const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function landing(r){
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const fields=r.plan?[r.steps[10].Message,r.steps[4].Scope,'Interested in trying the pilot? Share how you handle this today.']:Object.values(r.steps[4])
  const [title,desc,invite]=fields.map(escape)
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{margin:0;padding:12vh 8vw;font:20px/1.6 system-ui;background:radial-gradient(ellipse at top right,#254360,#071224 60%);color:#fffaf0;min-height:76vh;overflow-wrap:anywhere}main{max-width:900px}small{color:#EDCF93;letter-spacing:3px}h1{font:normal clamp(45px,7vw,100px)/1.02 Georgia;letter-spacing:-.04em}p{max-width:640px;color:#bdd0e9}section{margin-top:48px;border-left:2px solid #EDCF93;padding-left:20px;max-width:600px}</style><main><small>EARLY PILOT</small><h1>'+title+'</h1><p>'+desc+'</p><section>'+invite+'</section></main></html>'
}
function customize(r){
  const spec=r.app
  const controls={}
  const container=el('div')
  for(const [key,label,value] of [
    ['name','App name',spec.name],['item','Record name',spec.item],
    ['metric','What to measure',spec.metric],['goal','Goal',spec.goal],
    ...spec.stages.map((name,index)=>['stage'+index,'Stage '+(index+1),name]),
    ['action','Add button',spec.action]
  ]){
    const field=el('label',label)
    const input=el('input')
    if(key==='goal'){input.type='number';input.min='0.01';input.step='any'}
    input.value=value;input.maxLength=75
    controls[key]=input
    field.append(input);container.append(field)
  }
  const field=el('label','Accent color')
  const color=el('select')
  for(const v of ['blue','teal','amber','violet'])color.append(new Option(v,v))
  color.value=spec.color;field.append(color);container.append(field)
  const error=el('p',null,'warn')
  error.setAttribute('role','alert')
  const apply=button('Apply & run checks',()=>{
    try{
      const next=Builder.validate({name:controls.name.value,item:controls.item.value,
        metric:controls.metric.value,goal:controls.goal.valueAsNumber,
        action:controls.action.value,color:color.value,stages:[0,1,2].map(i=>controls['stage'+i].value)})
      const checks=Builder.qa(next,r.id)
      r.app=next;r.checks=checks

      dialog.close();render()
    }catch(e){error.textContent=e.message}
  },'primary')
  popup('Customize prototype',el('p','Changes apply to this export session only. Download the ZIP before leaving.'),container,error,apply)
}
async function releaseProduct(r){
  const endpoint='runs/'+r.id+'/'
  const reply=await api(endpoint+'publication')
  function view(p){
    const nodes=[el('p','Publish only after reviewing the product name, claims, features and field labels. Your private founder notes and launch strategy remain hidden. Customers use shared Yuktam sign-in and receive separate cloud workspaces.','warn')]
    if(p){
      nodes.push(el('strong',p.active?'Live hosted pilot':'Publishing paused'),el('p',(p.workspaces||0)+' customer workspaces with saved data · '+(p.active7d||0)+' updated in the last 7 days. These are activity counts, not sales.'))
      const offerBox=el('div'),label=el('input'),linkInput=el('input'),l=el('label','Price or offer label'),u=el('label','External payment link')
      label.value=p.offer?.label||'';label.maxLength=80;label.placeholder='₹499 / month';linkInput.type='url';linkInput.value=p.offer?.link||'';linkInput.placeholder='https://buy.stripe.com/…';l.append(label);u.append(linkInput)
      offerBox.append(el('strong','Optional customer checkout'),el('p','Use your own verified Stripe or Razorpay payment link. The payment provider handles checkout. This does not verify payment or restrict workspace access.'),l,u,
        button('Save checkout link',async()=>{if(confirm('Show this payment link on your public product?'))view((await api(endpoint+'offer','POST',{confirm:true,label:label.value,link:linkInput.value})).publication)},'outline'))
      if(p.offer)offerBox.append(button('Remove checkout link',async()=>view((await api(endpoint+'offer','POST',{confirm:true,remove:true})).publication),'outline'))
      nodes.push(offerBox)
      if(p.canRollback)nodes.push(button('Roll back last copy update',async()=>{if(confirm('Restore the previous headline and description? Customer data is unaffected.')){show(await api(endpoint+'growth-undo','POST',{confirm:true}));dialog.close()}},'outline'))
      nodes.push(button('Review customer feedback',async()=>{
        const {feedback}=await api(endpoint+'feedback')
        const box=el('div')
        box.append(el('p',feedback.length?feedback.length+' latest customer responses · Average '+(feedback.reduce((n,x)=>n+x.rating,0)/feedback.length).toFixed(1)+' / 5':'No customer feedback shared yet.'))
        feedback.forEach(x=>{box.append(el('strong',x.rating+' / 5'),el('p',x.note||'No note.'))})
        if(feedback.length)box.append(button('Draft improved version',()=>{
          const notes=feedback.slice(0,12).map((x,i)=>'Pilot feedback '+(i+1)+': '+x.rating+'/5 — '+x.note).join('\n').slice(0,3900)
          dialog.close();edit({...r.brief,notes});selectPath(true)
        },'primary'))
        $('dialogTitle').textContent='Customer feedback';$('dialogBody').replaceChildren(box,button('Back to release',()=>view(p),'outline'))
      },'outline'))
      if(p.active){
        const link=el('a',location.origin+'/app?id='+p.id,'source');link.href='/app?id='+p.id;link.target='_blank';link.rel='noopener noreferrer';nodes.push(link)
        nodes.push(button('Pause publishing',async()=>{if(confirm('Pause public access? Existing customer workspaces will be preserved.'))view((await api(endpoint+'pause','POST',{})).publication)},'outline'))
      }
    }
    if(!p?.active)nodes.push(button(p?'Republish unchanged version':'Publish product',async()=>{
      if(confirm('Make this reviewed pilot available at a public URL? No live payment or marketing campaign will start.'))view((await api(endpoint+'publish','POST',{confirm:true})).publication)
    },'primary'))
    if(dialog.open){$('dialogTitle').textContent='Release & activity';$('dialogBody').replaceChildren(...nodes)}
    else popup('Release & activity',...nodes)
  }
  view(reply.publication)
}
function render(){
  const r=current
  if(!r)return
  $('editor').hidden=true;$('results').hidden=false

  $('status').textContent=({review:'Review the plan',running:'Working…',complete:r.directBuild?'Project workspace':'Founder report',cancelled:'Cancelled',failed:'Run paused'})[r.status]
  $('subject').textContent=r.brief.idea+' · '+r.brief.audience
  const d=$('detail'),a=$('actions')
  d.replaceChildren();a.replaceChildren()
  if(r.researchStatus)d.append(el('p',r.researchStatus,'warn'))
  if(r.status==='running'&&config.serverless)d.append(el('p',r.background&&config.background?'Background processing enabled for the next 24 hours. You can leave this tab; '+(r.privateAuto?'the private build proceeds without a scope pause.':'the team pauses for your approval.')+'':'Keep this tab open to continue. Reopen a saved project to resume the next role.','warn'))
  if(r.status==='running')d.append(el('p',r.saving?'Syncing to your account…':r.coding?'Writing and testing a feature…':r.growthBuilding?'Analyzing consenting customer feedback…':r.publishPending?'Publishing the checked product…':r.customPending?'Generating custom source…':r.ventureBuilding?'Building your product and running quality checks…':r.building?'Compiling your tracker…':r.usage.length?'Working on '+roster(r)[r.steps.length]?.[0]+'…':'Preparing research…'))
  if(r.steps.length){
    d.append(el('h3',roster(r)[selected][0]))
    for(const [k,v] of Object.entries(r.steps[selected]))d.append(el('strong',k),el('p',v))
  }
  if(r.plan&&r.sources?.length){
    const refs=el('details')
    refs.append(el('summary','Sources · '+r.sources.length))
    for(const x of r.sources)refs.append(el('p','['+x.id+'] '+x.text))
    d.append(refs)
  }
  if(r.plan||selected===0)for(const x of r.web||[]){
    const a=el('a','['+x.id+'] '+new URL(x.url).hostname,'source')
    a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a)
  }
  if(r.status==='review'){
    d.append(el('p',r.plan?'Review product scope and evidence. Approve to run the seven remaining specialists and build your web MVP automatically.': 'Check the four outputs under Agent team. Approve to draft a landing page. Nothing will be published.','warn'))
    if(r.autoPublish)d.append(el('p','Automatic publishing was requested. Confirm to authorize a public customer-accessible pilot after compiler checks. No payments or outreach will occur.','warn'))
    if(r.growthAuto)d.append(el('p','Growth automation waits for three newer AI-consenting customer responses. Up to two draft iterations within 30 days and the original model budget. Changes require review.','warn'))
    a.append(button(r.autoPublish?'Approve scope & auto-publish →':r.plan?'Approve & continue →':'Approve & draft page →',()=>resume('approve',r.autoPublish||r.growthAuto?{publishApproved:!!r.autoPublish,growthApproved:!!r.growthAuto}:undefined),'primary'))
    if(r.autoPublish||r.growthAuto)a.append(button('Approve scope only',()=>resume('approve',{publishApproved:false,growthApproved:false}),'outline'))
  }
  if(['running','review'].includes(r.status)&&!r.saving)a.append(button('Cancel run',()=>resume('cancel')))
  if(r.autoPublication==='live'&&r.publicationId){const link=el('a','Open automatically published app ↗','source');link.href='/app?id='+r.publicationId;link.target='_blank';link.rel='noopener noreferrer';d.append(link)}
  if(r.autoPublication==='slot-limit')d.append(el('p','Build completed. Automatic publishing could not reserve a hosting slot.','warn'))
  if(r.growthAuto&&r.status==='complete')d.append(el('p','Growth automation enabled · '+(r.growthCycles||0)+' / 2 rounds. Waits for three new AI-consenting responses.','warn'))
  if(r.growthAuto&&r.status==='complete')a.append(button('Stop future growth rounds',()=>resume('growth-stop'),'outline'))
  const growthDraft=r.growthDraft||r.lastGrowthDraft
  if(growthDraft){
    const section=el('section',null,'product-result');section.append(el('h3',r.growthDraft?'Growth agent · improvement draft':'Last growth experiment'))
    for(const [key,value] of Object.entries(growthDraft))section.append(el('strong',key),el('p',value))
    d.append(section)
    if(r.growthDraft&&r.status==='complete'){
      a.append(button('Apply reviewed landing copy',async()=>{if(confirm('Publish only the new headline and description? Existing records remain unchanged.'))await resume('growth-apply',{confirm:true})},'primary'))
      a.append(button('Discard growth draft',()=>resume('growth-discard'),'outline'))
    }
  }
  if(r.error)d.append(el('p',r.error,'warn'))
  if(['cancelled','failed'].includes(r.status)&&r.usage.length<(r.plan?36:12))a.append(button('Retry this step',()=>resume('retry'),'primary'))
  if(r.status==='complete'&&r.steps.length>0)a.append(button('Download landing page',()=>download('pilot-page.html',landing(r),'text/html'),'primary'))
  if(r.status==='complete'&&!r.venture){
    d.append(el('p','Build a web MVP and launch kit from this brief. Yuktam checks the model output before saving it.','warn'))
    a.append(button('Build web MVP',()=>resume('venture'),'primary'))

  }
  if(r.customPending)d.append(el('p','Generating original application source files. No generated code will be executed on the server.','warn'))
  if(r.customNotice&&!r.customPending)d.append(el('p',r.customNotice))
  if(r.venture){
    const v=Venture.validate(r.venture)
    const card=el('section',null,'product-result')
    card.append(el('small','PRODUCT GENERATED'),el('h3',v.name),el('p',v.headline),el('p',v.description))
    v.collections.forEach(c=>card.append(el('strong',c.name),el('p',c.fields.map(f=>f.label).join(' · '))))
    card.append(el('strong','Automated checks'),el('p',r.ventureChecks.join(' · ')),el('strong','Launch experiment'),el('p',v.launch.experiment),el('p',v.launch.metric))
    d.append(card)
    if(r.status==='complete'&&config.serverless)a.append(button('Open Code Studio →',()=>{location.href='/code-studio?id='+encodeURIComponent(r.id)},'primary'))
    if(r.status==='complete')a.append(button('Open Product Studio →',()=>{location.href='/product-studio?id='+encodeURIComponent(r.id)},'primary'))
    if(location.protocol!=='file:')a.append(button('Open interactive preview',()=>{sessionStorage.setItem('yuktam-preview',JSON.stringify({spec:v,id:r.id}));location.href='/product-preview'},'primary'))
    a.append(button('Download local product ZIP',()=>download('yuktam-product.zip',Starter.zip(Venture.files(v,r.id,Forge.report(r),r.ventureChecks)),'application/zip'),'primary'))
    if(typeof ProductPack!=='undefined')a.append(button('Download full-stack source ZIP',()=>download('yuktam-fullstack-product.zip',Starter.zip({...ProductPack,'product.json':JSON.stringify(v,null,2),'founder-report.txt':Forge.report(r)}),'application/zip'),'primary'))
    a.append(button('Download working website',()=>download('index.html',Venture.compile(v,r.id),'text/html'),'outline'))
    d.append(el('p','The local ZIP runs in your browser. The full-stack ZIP includes a Node server, login and private SQLite storage. Publish on Yuktam for managed cloud hosting. Payments and external outreach require separate setup.','warn'))
    if(config.serverless&&config.profile&&config.hosted&&r.status==='complete'){
      a.append(button('Publish / manage live product',()=>releaseProduct(r),'primary'))

    }
  }
  if(r.status==='complete'&&!r.app&&!r.venture){
    d.append(el('p','Generate a browser tracker with custom fields, three stages, a goal and search. This uses model calls.','warn'))
    a.append(button('Run developer agent',()=>resume('build'),'primary'))

  }
  if(r.app){
    d.append(el('p',r.app.name+' · Passed checks — '+r.checks.join(', '),'warn'))
    a.append(button('Customize prototype',()=>customize(r)))
    a.append(button('Download app HTML',()=>download('index.html',Builder.compile(r.app,r.id),'text/html'),'primary'))
    a.append(button('Download source ZIP',()=>download('yuktam-starter.zip',Starter.archive(r.app,r.id,landing(r),Forge.report(r)),'application/zip'),'primary'))
    d.append(el('p','The source ZIP includes a local Node server, SQLite database schema, tests, landing page and report. Review before sharing.','warn'))
    a.append(button('Export app spec',()=>download('app.json',JSON.stringify(r.app,null,2),'application/json')))
  }
  if(config.lab&&r.status==='complete'&&!r.code){
    a.append(button('Generate & test JS feature',async()=>{
      if(confirm('Use model calls to generate a JS function and tests, then run them in a local Docker container?'))await resume('code')
    }))
  }
  if(r.code){
    d.append(el('p',r.code.description+' · '+r.code.results.length+' generated tests passed in Docker. Review before integrating.','warn'))
    a.append(button('Export JS source',()=>download('feature.js.txt',r.code.source,'text/plain')),button('Export test cases',()=>download('cases.json',JSON.stringify(r.code.tests,null,2),'application/json')))
  }
  if(r.steps.length)a.append(button('Export report',()=>download('founder-report.txt',Forge.report(r),'text/plain')))
  if(r.status==='running')a.append(button('Refresh',()=>loadRun(r.id)))
  const sum=k=>r.usage.reduce((s,t)=>s+t[k],0)
  $('usage').textContent=r.mode+' · '+r.usage.length+' calls'+(r.usage.length&&r.usage.every(x=>x.input!==null)?' · '+(sum('input')+sum('output'))+' tokens':' · Tokens unavailable')+(r.usage.length&&r.usage.every(x=>x.usd!==null)?' · ~$'+sum('usd').toFixed(5):' · Cost unavailable')
  if(r.usage.some(x=>x.tool))$('usage').textContent+=' · Tools used: '+r.usage.filter(x=>x.tool).map(x=>x.tool.replaceAll('_',' ')).join(', ')
  {
    const history=r.usage.map(x=>((x.task||roster(r)[x.role]?.[0])||'Developer')+' · '+x.provider+' / '+x.model+(Number.isInteger(x.httpStatus)?' · HTTP '+x.httpStatus:''))
    if(history.length){const log=el('details');log.append(el('summary','Execution log'));history.forEach(row=>log.append(el('p',row)));d.append(log)}
    if(config.cloud){
      $('usage').textContent+=' · Cloud '+(r.sync||'pending')
      if(r.status!=='running'&&r.sync!=='synced')a.append(button('Refresh cloud sync',()=>resume('sync')))
    }
  }
  team(r);updateWorkspace(r)
}
function selectWorkspaceTab(tab){workspaceTab=tab;updateWorkspace(current)}
for(const tab of ['preview','code','schema'])$(tab+'-tab').onclick=()=>selectWorkspaceTab(tab)
const frame=$('workspace-preview')
window.addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||e.origin!=='null'||!current?.custom||e.data?.type!=='yuktam-sandbox-result')return
  if(e.data.kind==='ready')frame.contentWindow.postMessage({type:'yuktam-sandbox-start',files:current.custom.files,spec:current.custom.spec},'*')
  if(e.data.kind==='loaded')$('preview-state').textContent='Isolated preview · temporary records only'
  if(e.data.kind==='runtime-error')$('preview-state').textContent='Runtime error — open Code Studio to inspect and test.'
})
function updateWorkspace(r){
  const custom=r?.custom, key=custom?r.id+':'+custom.revision:''
  const conversation=$('conversation');conversation.replaceChildren()
  if(r){
    const turns=r.conversation?.length?r.conversation:[{instruction:r.brief.idea,state:''}]
    for(const t of turns){
      const bubble=el('div',null,'chat-turn');bubble.append(el('small','YOU'),el('p',t.instruction));conversation.append(bubble)
      if(t.state)conversation.append(el('p',({queued:'Yuktam · Processing instruction',saved:'Yuktam · Validated source saved',failed:'Yuktam · Build failed; previous source retained',cancelled:'Yuktam · Cancelled'})[t.state]||t.state,'chat-response'))
    }
  }
  $('composer').hidden=!(r?.venture&&config.serverless)
  $('send-followup').disabled=workspaceSending||!r||r.status!=='complete'||r.usage.length>=(r.plan?36:12)
  $('followup').disabled=!r||r.status!=='complete'
  $('revision-label').textContent=custom?'Revision '+custom.revision:r?.status==='running'?'Building':'Private'
  for(const tab of ['preview','code','schema'])$(tab+'-tab').setAttribute('aria-pressed',String(workspaceTab===tab))
  $('workspace-empty').hidden=!!custom||workspaceTab==='schema'&&!!r?.venture
  frame.hidden=!custom||workspaceTab!=='preview'
  $('preview-state').hidden=frame.hidden
  $('source-view').hidden=!custom||workspaceTab!=='code'
  $('schema-view').hidden=workspaceTab!=='schema'||!r?.venture
  $('workspace-links').hidden=!r?.venture
  if(key!==previewKey){previewKey=key;frame.removeAttribute('src');if(custom){$('preview-state').textContent='Starting isolated preview…';frame.src='/sandbox-preview'}}
  if(viewRevision!==key){viewRevision=key;const items=custom?.project?.files||Object.entries(custom?.files||{}).map(([path,content])=>({path,content}));$('source-file').replaceChildren(...items.map(f=>new Option(f.path,f.path)));const display=()=>{$('source-content').textContent=items.find(f=>f.path===$('source-file').value)?.content||''};$('source-file').onchange=display;display()}
  const schema=$('schema-view');schema.replaceChildren();if(r?.venture){schema.append(el('h3',r.venture.name));for(const c of r.venture.collections)schema.append(el('strong',c.name),el('p',c.fields.map(f=>f.label+' ('+f.type+')').join(' · ')))}
  const links=$('workspace-links');links.replaceChildren()
  if(r?.venture&&config.serverless){for(const [name,path] of [['Code Studio','/code-studio'],['Product Studio','/product-studio']]){const a=el('a',name+' ↗','source');a.href=path+'?id='+encodeURIComponent(r.id);links.append(a)}}
}
$('send-followup').onclick=()=>invoke(async()=>{
  const r=current,instruction=$('followup').value.trim()
  if(!r||r.status!=='complete'||workspaceSending)return
  if(instruction.length<3||instruction.length>750)throw Error('Enter a change of 3–750 characters.')
  workspaceSending=true;$('send-followup').disabled=true
  try{const next=await api('runs/'+r.id+'/custom-build','POST',{instruction,rev:r.rev,confirm:true});if(current?.id===r.id){$('followup').value='';show(next)}}finally{workspaceSending=false;updateWorkspace(current)}
})
updateWorkspace(null)
function show(r){
  clearTimeout(poll)
  if(current?.id!==r.id||r.steps.length!==current.steps.length)selected=Math.max(0,r.steps.length-1)
  full=!!r.plan;direct=!!r.directBuild;current=r;mode();render();if(location.protocol!=='file:')window.history.replaceState(null,'',location.pathname+location.search+'#project='+encodeURIComponent(r.id))
  if(r.status==='running')poll=setTimeout(()=>invoke(()=>loadRun(r.id)),r.busyUntil?4000:800)
}
async function loadRun(id){
  const previous=current
  if(!previous||previous.id!==id||previous.status!=='running')return
  const advance=config.serverless&&previous?.id===id&&previous.status==='running'&&!(previous.busyUntil>Date.now())
  const r=advance?await api('runs/'+id+'/advance','POST',{rev:previous.rev}):await api('runs/'+id)
  if(current===previous&&current?.id===id&&current.status==='running')show(r)
}

async function resume(action,body){
  const r=current

  const updated=await api('runs/'+r.id+'/'+action,'POST',body)
  if(current?.id===r.id)show(updated)
}
form.onsubmit=e=>{
  e.preventDefault()
  invoke(async()=>{
    if(!useModel)return config.cloud&&!config.email?account():settings()
    const b=read()
    $('start').disabled=true
    try{
      show(await api('runs','POST',{...b,directBuild:direct&&config.serverless,workforce:full,ventureAuto:full,customAuto:!!(full&&config.serverless&&$('customAuto').checked),privateAuto:!!(full&&$('privateAuto').checked),autoPublish:!!(full&&config.autolaunch&&$('autoPublish').checked),growthAuto:!!(full&&config.background&&$('background').checked&&$('growthAuto').checked),background:!!((full||direct)&&config.background&&$('background').checked),search:!direct&&config.search&&$('web').checked}))

      $('results').scrollIntoView({block:'nearest'})
    }finally{$('start').disabled=false}
  })
}
$('history').onclick=()=>invoke(async()=>{
  const data=config.token&&(config.email||!config.serverless&&!config.cloud)?await api('runs'):[]
  const list=[...(data.list||data)].sort((a,b)=>b.created-a.created)
  popup('Projects',el('p',data.warning?'Sync unavailable. Showing cached runs.':list.length?'Recent runs':'Your first completed brief will appear here.'))
  if(location.protocol!=='file:'){
    const link=el('a','View dashboard ↗','source')
    link.href='/dashboard';$('dialogBody').append(link)
  }
  for(const r of list){
    const item=el('div',null,'history')
    const open=button('',()=>{dialog.close();mode();show(r)})
    const title=el('div',r.brief.idea.slice(0,62))
    title.append(el('small',new Date(r.created).toLocaleString()+' · '+(r.directBuild?'Prompt build':r.plan?'Workforce':'Quick plan')+' · '+r.status))
    open.append(title);item.append(open)
    if(r.status!=='running')item.append(button('Delete',async()=>{
      if(!confirm('Permanently delete this saved run?'))return
      await api('runs/'+r.id,'DELETE')
      item.remove();if(current?.id===r.id)edit()
    },'link'))
    $('dialogBody').append(item)
  }
})
// Animated projection of staggered orbital paths. No asset or network requests.
function orbit(){
  const canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
  const still=matchMedia('(prefers-reduced-motion: reduce)')
  let last=-100,frame=0
  function draw(t){
    if(!still.matches)frame=requestAnimationFrame(draw)
    if(!still.matches&&(document.hidden||scrollY>400||t-last<40))return
    last=t
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    c.setTransform(d,0,0,d,w*d*.54,h*d*.51);c.clearRect(-w,-h,w*2,h*2)
    const size=Math.min(w*.32,h*.67),angle=t/7500
    c.rotate(-.16)
    for(let j=0;j<44;j++){
      const a=j/44*Math.PI*2,rx=size*(.84+.17*Math.cos(a+angle)),ry=size*(.26+.10*Math.sin(a*2+angle)),rot=.39*Math.sin(a+angle*.4)
      c.beginPath();c.ellipse(0,0,rx,ry,rot,0,7);c.strokeStyle=j%4?'#efc9884f':'#b7ccef85';c.lineWidth=.7;c.stroke()
      if(j%5===0){
        const q=a*3.81+angle,x=rx*Math.cos(q),y=ry*Math.sin(q)
        c.beginPath();c.arc(x*Math.cos(rot)-y*Math.sin(rot),x*Math.sin(rot)+y*Math.cos(rot),j%2?2:3,0,7)
        c.shadowColor='#ffcf7b';c.shadowBlur=10;c.fillStyle='#ffdf9e';c.fill();c.shadowBlur=0
      }
    }
  }
  function start(){cancelAnimationFrame(frame);draw(0)}
  still.onchange=start;window.addEventListener('resize',start);start()
}
function account(){
  if(!config.email&&config.serverless&&config.cloud){
    try{sessionStorage.setItem('yk.brief',JSON.stringify(Object.fromEntries(['idea','audience','price','cost','fixed','notes'].map(k=>[k,$(k).value]))));sessionStorage.setItem('yk.next',full?'/workforce':'/founder');sessionStorage.setItem('yk.path',direct?'direct':full?'full':'fast')}catch{}
    location.assign('/login');return
  }
  if(!config.email){
    const mail=el('input'),password=el('input')
    mail.type='email';mail.placeholder='Email';mail.autocomplete='email'
    password.type='password';password.placeholder='Password · 8+ characters';password.autocomplete='current-password'
    mail.setAttribute('aria-label','Email');password.setAttribute('aria-label','Password')
    const login=async kind=>{
      const result=await api('auth/'+kind,'POST',{email:mail.value,password:password.value})
      password.value=''
      if(result.confirm)return popup('Check your inbox',el('p','Confirm your email, then return here and sign in.'))
      // Refresh account state in place so that a brief survives sign-in.
      connect(await api('config'))
      dialog.close()
      if(current)edit(current.brief)
      $('handoff').hidden=false
      $('handoff').textContent=config.model?'Signed in. Your AI team is ready.':'Signed in. AI is currently unavailable.'
    }
    popup('Founder account',el('p','Sign in to run AI agents and sync reports.'),mail,password,button('Sign in',()=>login('login'),'primary'),button('Create account',()=>login('signup'),'outline'))
    return
  }
  const b=config.billing
  popup('My account',el('p',config.email),el('p',b.used+' of '+b.limit+' daily AI runs used. Resets at midnight UTC.'),el('p','Model history is stored on the server and synced to Supabase.'))
  const box=$('dialogBody')
  if(b.enabled){
    const change=async action=>{
      if(action==='cancel'&&!confirm('Cancel the subscription and end paid access immediately?'))return
      if(b.live&&action==='subscribe'&&!confirm('Create a Razorpay checkout for ₹'+b.price/100+' per month for 12 cycles? Payment requires confirmation on Razorpay.'))return
      config.billing=await api('billing/'+action,'POST')
      account()
    }
    if(b.live){
      const terms=el('a','Billing terms and cancellation policy','source')
      terms.href=b.terms;terms.target='_blank';terms.rel='noopener noreferrer'
      box.append(el('strong','Founder Plus · ₹'+(b.price/100).toFixed(2)+' per month'),el('p','Status — '+b.state+'. 30 runs per UTC day for up to 12 monthly charges. Cancel from this account to end access immediately.'),terms)
    }else box.append(el('strong','Razorpay · Test mode'),el('p','Plan status — '+b.state+'. A paid test subscription gives 30 AI runs a day for up to 12 billing cycles. Check the amount and interval on the hosted test page.'))
    if(['none','completed','expired','cancelled'].includes(b.state))box.append(button(b.live?'Create checkout':'Create test checkout',()=>change('subscribe'),'primary'))
    else{
      if(b.link){
        const link=el('a',b.live?'Continue to Razorpay':'Open test checkout','source')
        link.href=b.link;link.target='_blank';link.rel='noopener noreferrer';box.append(link)
      }
      if(b.state==='reconcile')box.append(el('p','The checkout result is unknown. Ask the operator to reconcile it in Razorpay.'))
      else box.append(button('Refresh plan',()=>change('refresh'),'outline'),button(b.live?'Cancel subscription':'Cancel test subscription',()=>change('cancel'),'link'))
    }
  }
  if(config.admin)box.append(button('Service overview',async()=>{
    const stats=await api('admin')
    if(stats.day)return popup('Service overview',el('p','UTC day '+stats.day),el('p',stats.users+' active founders · '+stats.events.started+' of '+stats.dailyLimit+' starts'))
    popup('Service overview',el('p',stats.users+' project owners · '+stats.active+' running · '+stats.unsynced+' sync failures'),el('strong','Last 24 hours'),...Object.entries(stats.events).map(([k,n])=>el('p',k+' · '+n)),el('p','Site limit · '+stats.dailyLimit+' starts per UTC day'))
  },'outline'))
  box.append(button('Sign out',async()=>{await api('auth/logout','POST');location.reload()},'outline'))
}
$('account').onclick=()=>invoke(async()=>{config=await api('config');mode();account()})
function connect(c){
  config=c;if(!c.serverless&&direct){direct=false;full=true}
  mode();team()
}
mode();team();orbit()
api('config').then(c=>{

  connect(c)
  if((location.hash==='#signin'&&c.cloud&&!c.email)||location.hash==='#account')account()
  if(location.hash==='#example')$('example').click()
  const id=location.hash.match(/^#project=([0-9a-f-]{36})$/i)?.[1]
  if(id)invoke(async()=>{
    const r=await api('runs/'+id)
    show(r)
  })
}).catch(()=>{$('privacy').textContent='Connection failed. Check availability to retry.'})

try{
  const draft=JSON.parse(sessionStorage.getItem('yk.brief')||'null');const path=sessionStorage.getItem('yk.path');if(path){selectPath(path==='full'?true:path==='direct'?'direct':false);sessionStorage.removeItem('yk.path')}
  if(typeof draft?.idea==='string'){
    $('idea').value=draft.idea.trim().slice(0,750)
    $('audience').value=typeof draft.audience==='string'?draft.audience.slice(0,150):''
    for(const k of ['price','cost','fixed','notes'])if(typeof draft[k]==='string')$(k).value=draft[k]
    if(typeof draft.notes==='string')$('sources').open=!!draft.notes
    $('handoff').textContent=$('audience').value?'Idea imported. Review the brief before starting.':'Prompt imported. Add optional context or build directly.'
    $('handoff').hidden=!$('idea').value
    sessionStorage.removeItem('yk.brief')
  }
}catch{}
