'use strict'
const $=id=>document.getElementById(id),msg=text=>{$('status').textContent=text}
const id=new URLSearchParams(location.search).get('id'),demo=new URLSearchParams(location.search).get('demo')==='1'
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
let run,config={},local=false,draft,spec,dirty=false,busy=false,poll,gates={},experiments=[]
const keys=['notes','hypothesis','result','customers','monthlyPrice','monthlyCosts','visitors','signups']
const numeric=new Set(keys.slice(3))
const themes={ocean:['#111e36','#9cd2ff'],jade:['#102d28','#79e2bd'],orchid:['#2b203d','#d5b8ff'],sunset:['#38261d','#ffcb89']}
const storage=()=> 'yuktam-studio-draft:'+ (config.profile||'guest')+':'+run.id
async function request(path,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Founder':config.token||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed.');return data
}
function memory(){return StudioCore.memory({...Object.fromEntries(keys.map(k=>[k,numeric.has(k)?$(k).valueAsNumber:$(k).value])),gates,experiments})}
function controls(){
 const running=run?.status==='running'
 $('save').disabled=busy||running;$('refine').disabled=busy||running||local||!config.serverless||!config.model||dirty||run.status!=='complete'||run.usage.length>=(run.plan?36:12)
 $('cancel').hidden=local||!running||!run.studio?.pending;$('cancel').disabled=busy
 $('release').disabled=busy||running||dirty||!config.profile||!config.serverless
 $('sync').textContent=running?'AI refinement in progress':dirty?'Unsaved changes':local?'Local draft':'Cloud draft'
}
function mutation(){dirty=true;controls();readIdentity();preview();check();metrics()}
function readIdentity(){
 for(const k of ['name','headline','description','theme'])spec[k]=$(k).value
 for(let i=0;i<3;i++){spec.features[i].title=$('ft'+i).value;spec.features[i].description=$('fd'+i).value}
}
function bind(){
 for(const k of ['name','headline','description','theme'])$(k).value=spec[k]
 const f=$('features');f.replaceChildren()
 spec.features.forEach((item,i)=>{
  for(const [field,prefix,max] of [['title','ft',64],['description','fd',200]]){
   const l=node('label','Feature '+(i+1)+' '+field),input=node(field==='title'?'input':'textarea');input.id=prefix+i;input.maxLength=max;input.value=item[field];input.oninput=mutation;l.append(input);f.append(l)
  }
 })
 $('json').value=JSON.stringify(spec,null,2);dataEditor()
}
function dataEditor(){
 const parent=$('collections');parent.replaceChildren()
 const locked=!!spec.automations?.length||spec.collections.some(c=>c.fields.some(f=>f.formula))
 if(locked)parent.append(node('p','This product has indexed automations or calculated fields. Rename fields here; change the structure using the validated JSON editor.','muted'))
 const update=()=>{dirty=true;$('json').value=JSON.stringify(spec,null,2);preview();check();controls()}
 const makeInput=(label,value,cb,max)=>{const wrap=node('label',label),input=node('input');input.value=value;input.maxLength=max;input.oninput=()=>{cb(input.value);update()};wrap.append(input);return wrap}
 const action=(label,cb,disabled=false)=>{const b=node('button',label);b.disabled=disabled;b.onclick=()=>{cb();dataEditor();update()};return b}
 spec.collections.forEach((c,i)=>{
  const panel=node('section',null,'collection-editor'),head=node('h3','Collection '+(i+1))
  panel.append(head,makeInput('Collection name',c.name,v=>c.name=v,45),makeInput('Record name',c.singular,v=>c.singular=v,45))
  c.fields.forEach((f,j)=>{
    const row=node('div',null,'field-editor');row.append(makeInput('Field '+(j+1),f.label,v=>f.label=v,55))
    const type=node('select');type.setAttribute('aria-label','Field '+(j+1)+' type')
    for(const t of ['text','longtext','number','date','choice','boolean','email']){const o=node('option',t);o.value=t;type.append(o)}
    if(f.formula){
      row.append(node('p','Calculated from number fields','muted'))
      for(const [key,label,values] of [['op','Operation',[['add','Add'],['subtract','Subtract'],['multiply','Multiply']]],['left','First number',c.fields.flatMap((x,i)=>x.type==='number'&&!x.formula?[[i,x.label]]:[])],['right','Second number',c.fields.flatMap((x,i)=>x.type==='number'&&!x.formula?[[i,x.label]]:[])]]){
        const l=node('label',label),select=node('select')
        for(const [v,text] of values){const o=node('option',text);o.value=String(v);select.append(o)}
        select.value=String(f.formula[key]);select.onchange=()=>{f.formula[key]=key==='op'?select.value:Number(select.value);update()};l.append(select);row.append(l)
      }
    }
    type.value=f.type;type.disabled=locked||j===0;type.onchange=()=>{f.type=type.value;if(f.type==='choice')f.options=['New','Done'];else delete f.options;dataEditor();update()};row.append(type)
    if(f.type==='choice')row.append(makeInput('Options (comma separated)',f.options.join(', '),v=>f.options=v.split(',').map(x=>x.trim()),280))
    row.append(action('Remove field',()=>c.fields.splice(j,1),locked||j===0||c.fields.length<=2));panel.append(row)
  })
  const numericFields=c.fields.flatMap((f,i)=>f.type==='number'&&!f.formula?[i]:[])
  panel.append(action('+ Field',()=>c.fields.push({label:'Field '+(c.fields.length+1),type:'text'}),locked||c.fields.length>=8),
  action('+ Calculated field',()=>{let label='Calculated '+(c.fields.length+1);while(c.fields.some(f=>f.label.toLowerCase()===label.toLowerCase()))label+=' x';c.fields.push({label,type:'number',formula:{op:'multiply',left:numericFields[0],right:numericFields[1]}})},!!spec.automations?.length||numericFields.length<2||c.fields.length>=8),action('Remove collection',()=>spec.collections.splice(i,1),locked||spec.collections.length<=1));parent.append(panel)
 })
 $('add-collection').disabled=locked||spec.collections.length>=5
}
$('add-collection').onclick=()=>{if(spec.collections.length>=5||spec.automations?.length||spec.collections.some(c=>c.fields.some(f=>f.formula)))return;const n=spec.collections.length+1;spec.collections.push({name:'Collection '+n,singular:'Record',fields:[{label:'Name',type:'text'},{label:'Status',type:'choice',options:['New','Done']}]});dataEditor();mutation();$('json').value=JSON.stringify(spec,null,2)}
function populate(){
 draft=StudioCore.draft(run);spec=structuredClone(draft.spec);dirty=false
 $('title').textContent=spec.name+' Studio';bind()
 const m=StudioCore.memory(draft.memory);gates=structuredClone(m.gates);experiments=structuredClone(m.experiments);keys.forEach(k=>$(k).value=m[k]);preview();check();metrics();history();launch();controls()
 if(draft.notice)msg(draft.notice)
}
function preview(){
 const v=$('visual'),palette=themes[spec.theme]||themes.ocean
 v.style.setProperty('--product-bg',palette[0]);v.style.setProperty('--product-accent',palette[1])
 const head=node('div',null,'mockhead');head.append(node('strong',spec.name||'Product'),node('small','PRIVATE PREVIEW'))
 const hero=node('div',null,'mockhero');hero.append(node('h2',spec.headline||'Your headline'),node('p',spec.description),node('span','Open workspace →','samplebtn'))
 const feat=node('div',null,'mockfeatures');spec.features.forEach(f=>{const c=node('div',null,'mockcard');c.append(node('strong',f.title),node('p',f.description));feat.append(c)})
 const data=node('div',null,'mockcollections');spec.collections.forEach(c=>{const card=node('div',null,'mockcard');card.append(node('strong',c.name),node('p',c.fields.map(f=>f.label).join(' · ')));data.append(card)})
 v.replaceChildren(head,hero,feat,data)
}
function check(){const list=$('checks');list.replaceChildren();try{for(const c of StudioCore.checked(spec,run.id).checks)list.append(node('li',c));$('open').disabled=$('export').disabled=false}catch(e){list.append(node('li',e.message));$('open').disabled=$('export').disabled=true}}
function metrics(){const e=$('economics');e.replaceChildren();try{const m=StudioCore.economics(memory()),money=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});for(const [name,value] of [['Estimated MRR',money(m.mrr)],['Monthly revenue minus costs',money(m.net)],['Visitor conversion',m.conversion===null?'—':m.conversion.toFixed(1)+'%'],['Break-even customers',m.breakEven??'—']]){const p=node('p',name+' · ');p.append(node('strong',String(value)));e.append(p)}}catch(e2){e.textContent=e2.message}}
function launch(){
 const box=$('gates');box.replaceChildren()
 const count=()=>{$('gate-progress').textContent=StudioCore.gates.filter(([k])=>gates[k]).length+' / '+StudioCore.gates.length+' founder checks completed'}
 const changed=()=>{dirty=true;controls();count()};count()
 StudioCore.gates.forEach(([key,label])=>{const wrap=node('label',null,'gate'),input=node('input');input.type='checkbox';input.checked=!!gates[key];input.onchange=()=>{gates[key]=input.checked;changed()};wrap.append(input,node('span',label));box.append(wrap)})
 const h=$('experiments');h.replaceChildren()
 experiments.forEach((x,i)=>{
  const card=node('article',null,'collection-editor');card.append(node('h3','Experiment '+(i+1)))
  for(const [key,label,max] of [['date','Date',10],['hypothesis','Hypothesis',250],['metric','Success metric',180],['result','Observed result',500]]){
   const wrap=node('label',label),input=node(key==='result'?'textarea':'input');if(key==='date')input.type='date';input.maxLength=max;input.value=x[key]||'';input.oninput=()=>{x[key]=input.value;changed()};wrap.append(input);card.append(wrap)
  }
  const status=node('label','Decision'),select=node('select')
  for(const k of ['planned','running','validated','rejected','inconclusive']){const opt=node('option',k);opt.value=k;select.append(opt)}
  select.value=x.status;select.onchange=()=>{x.status=select.value;changed()};status.append(select);card.append(status)
  const remove=node('button','Remove experiment');remove.onclick=()=>{if(!confirm('Remove this experiment from the draft?'))return;experiments.splice(i,1);changed();launch()};card.append(remove);h.append(card)
 })
 $('add-experiment').disabled=experiments.length>=12
 const evidence=$('evidence');evidence.replaceChildren()
 const sources=[...new Map([...(run.sources||[]),...(run.web||[])].filter(s=>s&&typeof s.text==='string').map(s=>[s.id,s])).values()].slice(0,15)
 for(const s of sources){const card=node('article',null,'collection-editor');card.append(node('strong',String(s.id||'Source')),node('p',s.text.slice(0,750),'muted'));try{const url=new URL(s.url);if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password){const link=node('a','Read original source ↗');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';card.append(link)}}catch{}evidence.append(card)}
 if(!sources.length)evidence.append(node('p','No live evidence in this project. Record actual observations; do not treat assumptions as verified demand.','muted'))
}
$('add-experiment').onclick=()=>{if(experiments.length>=12)return;experiments.push({date:new Date().toISOString().slice(0,10),hypothesis:'',metric:'',status:'planned',result:''});dirty=true;controls();launch()}
$('launch-export').onclick=()=>perform(()=>{const m=memory(),report={product:StudioCore.checked(spec,run.id).spec.name,recordedAt:new Date().toISOString(),manualChecks:StudioCore.gates.map(([key,label])=>({label,complete:m.gates[key]})),experiments:m.experiments,metrics:StudioCore.economics(m),launchPlan:spec.launch,disclaimer:'Founder-entered data and hypotheses, not independently verified.'};download('private-launch-readiness.json',JSON.stringify(report,null,2),'application/json')})
function history(){const h=$('revisions');h.replaceChildren(node('p','Current revision '+draft.sequence,'muted'));for(const v of draft.history){const card=node('div',null,'version');card.append(node('strong','Revision '+v.sequence),node('p',v.spec.name+' · '+new Date(v.at).toLocaleString(),'muted'));const b=node('button','Restore draft');b.onclick=()=>perform(async()=>{if(dirty&&!confirm('Discard unsaved changes and restore this revision?'))return;if(local){run.studio=StudioCore.restore(run,v.sequence);persist()}else run=await request('runs/'+run.id+'/studio-restore',{rev:run.rev,updated:draft.updated||0,sequence:v.sequence});populate();msg('Revision restored as a new draft.')});card.append(b);h.append(card)}}
function persist(){if(local)localStorage.setItem(storage(),JSON.stringify(run.studio))}
async function perform(job){if(busy)return;busy=true;controls();try{await job()}catch(e){msg(e.message)}finally{busy=false;controls()}}
async function save(){
 const payload={spec:StudioCore.checked(spec,run.id).spec,memory:memory(),rev:run.rev,updated:draft.updated||0}
 if(local){run.studio=StudioCore.save(run,payload);persist()}else run=await request('runs/'+run.id+'/studio-save',payload)
 populate();msg('Private draft saved. No live product changed.')
}
function download(name,data,type){const link=node('a'),url=URL.createObjectURL(new Blob([data],{type}));link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function pollRun(){clearTimeout(poll);if(run.status!=='running')return;poll=setTimeout(async()=>{try{if(!run.studio?.pending){run=await request('runs/'+run.id);controls();if(run.status==='running')pollRun();else populate();return}
 run=run.busyUntil>Date.now()?await request('runs/'+run.id):await request('runs/'+run.id+'/advance',{rev:run.rev});if(run.status==='running'){controls();pollRun()}else{populate();msg(run.studio?.notice||run.error||'Refinement finished.')}}catch(e){msg(e.message+' Reload to check progress.')}},1600)}
$('save').onclick=()=>perform(save)
$('apply-json').onclick=()=>perform(()=>{spec=StudioCore.checked(JSON.parse($('json').value),run.id).spec;bind();mutation();msg('Schema validated. Save to persist this revision.')})
for(const k of ['name','headline','description','theme'])$(k).oninput=mutation
keys.forEach(k=>$(k).oninput=()=>{dirty=true;metrics();controls()})
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));document.querySelectorAll('.tab').forEach(t=>t.hidden=t.id!==b.dataset.tab);if(b.dataset.tab==='schema'){$('json').value=JSON.stringify(spec,null,2);dataEditor()}})
for(const k of ['desktop','mobile'])$(k).onclick=()=>{$('frame').classList.toggle('mobile',k==='mobile');$('desktop').setAttribute('aria-pressed',String(k==='desktop'));$('mobile').setAttribute('aria-pressed',String(k==='mobile'))}
$('open').onclick=()=>perform(()=>{const v=StudioCore.checked(spec,run.id).spec;sessionStorage.setItem('yuktam-preview',JSON.stringify({spec:v,id:run.id+'-draft-'+draft.sequence}));const w=window.open('/product-preview','_blank');if(!w)throw Error('Preview popup blocked. Allow popups and try again.');w.opener=null})
$('export').onclick=()=>perform(()=>{const v=StudioCore.checked(spec,run.id).spec;download('yuktam-fullstack-revision.zip',Starter.zip({...ProductPack,'product.json':JSON.stringify(v,null,2)}),'application/zip')})
$('refine').onclick=()=>perform(async()=>{const instruction=StudioCore.plain($('instruction').value,750);if(!confirm('Send this draft and founder memory to the configured AI provider? This uses up to the remaining call allowance and may consume quota.'))return;run=await request('runs/'+run.id+'/studio-refine',{rev:run.rev,instruction,confirm:true});$('instruction').value='';msg('AI refinement queued. Previous revision remains safe.');pollRun()})
$('cancel').onclick=()=>perform(async()=>{run=await request('runs/'+run.id+'/cancel',{});clearTimeout(poll);populate()})
$('release').onclick=()=>perform(async()=>{if(!confirm('Create a separate private project for this checked draft? It uses one of your five template imports. Nothing will be published.'))return;const saved=await request('runs/import',{id:crypto.randomUUID(),brief:run.brief,venture:StudioCore.checked(spec,run.id).spec});location.href='/founder#project='+saved.id})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
async function init(){
 try{config=await request('config')}catch{config={}}
 let entry;try{entry=JSON.parse(sessionStorage.getItem('yuktam-studio-entry')||'null')}catch{}
 if(demo){local=true;run={id:'demo-studio',brief:{idea:'A client management workspace for freelancers',audience:'Freelancers',price:499,cost:60,fixed:4000,notes:''},status:'complete',usage:[],mode:'Offline'};run.venture=Venture.sample(run)}
 else if(entry?.local&&entry.id===id&&entry.run?.id===id){local=true;run=entry.run}
 else if(/^[a-f0-9-]{36}$/i.test(id||'')){run=await request('runs/'+id);$('return').href='/founder#project='+id}
 else throw Error('Open a generated product from Founder or try the demo from Dashboard.')
 if(local){try{const saved=JSON.parse(localStorage.getItem(storage())||'null');if(saved){StudioCore.checked(saved.spec,run.id);run.studio=saved}}catch{}}
 if(!run.venture)throw Error('Build a product in Founder before opening Product Studio.')
 $('workspace').hidden=false;populate();if(run.status==='running')pollRun();else msg(draft.notice||'Edit your private draft. No API calls are needed for manual changes.')
 $('ai-note').textContent=local?'Sign in and open a cloud-built product to use AI refinement. Manual editing is free.':'Uses your existing AI run budget. Private memory is sent only if you confirm refinement.'
}
init().catch(e=>msg(e.message))
