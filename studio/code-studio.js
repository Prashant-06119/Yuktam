'use strict'
const $=id=>document.getElementById(id),id=new URLSearchParams(location.search).get('id'),setStatus=s=>{$('status').textContent=s}
let config,run,files,dirty=false,busy=false,pollTimer,frame,previewTimer,diagnostic='',project=null,testMode=false
async function request(path,body){
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Founder':config?.token||''},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const json=await r.json();if(!r.ok)throw Error(json.error||'Request failed.');return json
}
const path=()=> 'runs/'+id
function controls(){
 const running=run?.status==='running',remaining=(run?.plan?36:12)-(run?.usage?.length||0)
 $('generate').disabled=busy||running||dirty||!config?.model||remaining<1
 $('cancel').hidden=!(running&&run.customPending);$('cancel').disabled=busy
 $('file').disabled=$('source').disabled=!files||busy||running
 $('save').disabled=!files||!dirty||busy||running
 $('export').disabled=!files||dirty||busy||running
 $('preview').disabled=!files||dirty||busy||running
 $('run-tests').disabled=$('preview').disabled||!project?.tests?.length
 $('repair').disabled=$('generate').disabled||!diagnostic
}
function stop(){clearTimeout(previewTimer);frame?.remove();frame=null;$('stop').disabled=true;$('runtime').textContent='Preview stopped.'}
function render(){
 stop();diagnostic='';project=run.custom?.project?structuredClone(run.custom.project):null;files=project?Object.fromEntries(project.files.map(f=>[f.path,f.content])):run.custom?structuredClone(run.custom.files):null;dirty=false
 $('file').replaceChildren(...(project?project.files.map(f=>[f.path,f.path]):[['html','custom.html'],['css','custom.css'],['js','custom.js']]).map(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;return option}))
 $('title').textContent=(run.venture?.name||'Product')+' · Code Studio'
 $('source').value=files?.[$('file').value]||''
 $('checks').replaceChildren(...(run.custom?.checks||[]).map(s=>{const li=document.createElement('li');li.textContent=s;return li}))
 $('versions').replaceChildren()
 if(run.custom){const label=document.createElement('p');label.textContent='Current revision '+run.custom.revision;$('versions').append(label)}
 for(const v of run.custom?.history||[]){const b=document.createElement('button');b.textContent='Restore revision '+v.revision;b.onclick=()=>act(async()=>{if(dirty&&!confirm('Discard unsaved edits?'))return;run=await request(path()+'/custom-restore',{rev:run.rev,revision:v.revision});render()});$('versions').append(b)}
 setStatus(run.customNotice||'Generate a custom application from the saved product.');controls()
}
async function act(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){setStatus(e.message)}finally{busy=false;controls()}}
function poll(){clearTimeout(pollTimer);if(run.status!=='running')return;pollTimer=setTimeout(async()=>{try{run=run.customPending&&!(run.busyUntil>Date.now())?await request(path()+'/advance',{rev:run.rev}):await request(path());if(run.status==='running'){setStatus(run.customNotice||'Working…');controls();poll()}else render()}catch(e){setStatus(e.message+' Reload to check saved state.');controls()}},1600)}
async function generate(instruction){if(!confirm('Send the saved product, requested changes and private founder memory to your configured AI provider? Uses remaining project allowance.'))return;run=await request(path()+'/custom-build',{rev:run.rev,instruction,confirm:true});$('instruction').value='';setStatus('AI build queued.');poll()}
$('generate').onclick=()=>act(()=>generate($('instruction').value))
$('repair').onclick=()=>act(()=>generate('Fix the custom app runtime failure observed in the private browser preview. Retain useful functionality, check event handlers and the records API. Diagnostic: '+diagnostic))
$('cancel').onclick=()=>act(async()=>{run=await request(path()+'/cancel',{});clearTimeout(pollTimer);render()})
$('file').onchange=()=>{$('source').value=files?.[$('file').value]||''}
$('source').oninput=()=>{files[$('file').value]=$('source').value;dirty=true;controls()}
$('save').onclick=()=>act(async()=>{run=await request(path()+'/custom-save',{rev:run.rev,...(project?{project:{...project,files:project.files.map(f=>({...f,content:files[f.path]}))}}:{files})});render()})
function preview(tests=false){stop();diagnostic='';testMode=tests;const f=document.createElement('iframe');f.title='Untrusted generated application';f.setAttribute('sandbox','allow-scripts');f.referrerPolicy='no-referrer';frame=f;$('stop').disabled=false;$('runtime').textContent='Starting sandbox…';f.src='/sandbox-preview';$('frame').append(f);previewTimer=setTimeout(()=>{if(frame===f){stop();$('runtime').textContent='Sandbox did not start. Check preview configuration.'}},10000);controls()}
$('preview').onclick=()=>preview(false)
$('run-tests').onclick=()=>preview(true)
$('stop').onclick=stop
window.addEventListener('message',e=>{
 if(!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='yuktam-sandbox-result')return
 if(e.data.kind==='ready'){frame.contentWindow.postMessage({type:'yuktam-sandbox-start',files:run.custom.files,spec:run.custom.spec,tests:testMode?run.custom.project?.tests:undefined},'*')}
 else if(e.data.kind==='loaded'){clearTimeout(previewTimer);if(!diagnostic)$('runtime').textContent=testMode?'Running synthetic browser checks…':'Preview loaded. Exercise the generated controls to test behavior.';if(testMode)previewTimer=setTimeout(()=>{stop();diagnostic='Browser checks timed out.';$('runtime').textContent=diagnostic;controls()},30000)}
 else if(testMode&&e.data.kind==='tests-passed'){clearTimeout(previewTimer);if(!diagnostic)$('runtime').textContent='Synthetic preview checks reported passing. Verify independently before release.';controls()}
 else if(testMode&&e.data.kind==='tests-failed'){clearTimeout(previewTimer);const step=e.data.step;if(Number.isInteger(step)&&step>=0&&step<12){diagnostic='Synthetic browser check failed at step '+(step+1)+'.';$('runtime').textContent=diagnostic;controls()}}
 else if(e.data.kind==='runtime-error'){clearTimeout(previewTimer);diagnostic='JavaScript runtime error or unhandled promise rejection.';$('runtime').textContent=diagnostic;controls()}
})
$('export').onclick=()=>act(()=>{
 const c=run.custom
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Generated application</title><link rel="stylesheet" href="/custom.css"></head><body>'+c.files.html+'<script src="/yuktam-api.js"><\/script><script src="/custom.js"><\/script></body></html>'
 const pack={...ProductPack,'product.json':JSON.stringify(c.spec,null,2),'custom.html':html,'custom.css':c.files.css,'custom.js':c.files.js}
 if(c.project){for(const f of c.project.files)pack['src/'+f.path]=f.content;pack['browser-plan.json']=JSON.stringify(c.project.tests,null,2);pack['README.md']+='\nOriginal source modules are preserved in src/. The runnable custom.html/css/js are the compiled snapshot. Optional independent browser acceptance: install Playwright in an isolated test environment, then run node browser-acceptance.js with PLAYWRIGHT_MODULE and CHROMIUM configured. It uses synthetic SQLite records only.\n'}
 pack['README.md']+='\n## Custom application\nReview all generated source before use. Open http://127.0.0.1:5050/custom after signing in at /workspace (the standard account and records interface). The custom frontend shares the same authenticated records API and schema. Run tests, check every custom interaction and review security before hosting. The generated JavaScript is intentionally not executed on Yuktam servers.\n'
 const url=URL.createObjectURL(new Blob([Starter.zip(pack)],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download='yuktam-custom-fullstack.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
;(async()=>{config=await request('config');if(!config.serverless)throw Error('Code Studio requires the cloud workspace.');if(!config.profile)return location.replace('/login');if(!/^[a-f0-9-]{36}$/i.test(id||''))return location.replace('/dashboard');run=await request(path());if(!run.venture)return location.replace('/founder#project='+id);$('return').href='/product-studio?id='+id;$('workspace').hidden=false;render();poll()})().catch(e=>setStatus(e.message))
