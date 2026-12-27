'use strict'
const $=id=>document.getElementById(id)
const form=document.querySelector('form')
const notice=msg=>$('notice').textContent=msg
let config={}
async function request(path,body){
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Founder':config.token||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'Please try again.')
  return data
}
function signOutLink(){
  if(!config.profile)return
  for(const link of [$('access'),$('account-link')].filter(Boolean)){
    link.textContent='Sign out';link.href='/'
    link.onclick=async e=>{e.preventDefault();try{await request('auth/logout',{});location.replace('/')}catch{notice('Unable to sign out. Please retry.')}}
  }
}
function nextPage(){
  try{const next=sessionStorage.getItem('yk.next');sessionStorage.removeItem('yk.next');if(['/workforce','/founder'].includes(next))return next}catch{}
  return '/dashboard'
}
async function dashboard(){
  if(config.profile){const next=nextPage();if(next!='/dashboard')return location.replace(next)}
  let items=[],info='This browser'
  const signed=!!config.profile
  const storage='yuktam-founder-v1'+(config.profile?'-'+config.profile:config.cloud&&!config.serverless?'-guest':'')
  try{items=JSON.parse(localStorage.getItem(storage)||'[]').filter(x=>x?.brief?.idea&&x.id&&(!config.cloud||signed||x.mode==='Offline'))}catch{}
  if(signed){
    signOutLink()
    $('welcome').textContent='Manage your agent runs, product builds and saved projects.'
    try{
      const online=await request('runs')
      items=[...new Map([...items,...(online.list||online)].filter(x=>x?.brief?.idea&&x.id).map(x=>[x.id,x])).values()]
      info=online.warning?'Cloud sync unavailable — cached projects shown':'Cloud projects synced'
    }catch{info='Could not load cloud projects; showing local cache'}
  }else if(config.cloud)info='Sign in to view your cloud projects. Offline drafts are local.'
  items.sort((a,b)=>b.created-a.created)
  const active=r=>!['complete','failed','cancelled','error'].includes(r.status)
  $('metric-total').textContent=items.length
  $('metric-complete').textContent=items.filter(r=>r.status==='complete').length
  $('metric-running').textContent=items.filter(active).length
  $('metric-usage').textContent=signed&&config.billing?config.billing.used+' / '+config.billing.limit:'—'
  function display(){
    const term=$('filter').value.toLowerCase(),status=$('status-filter').value
    const matches=items.filter(r=>(r.brief.idea+' '+(r.brief.audience||'')).toLowerCase().includes(term)&&(!status||(status==='active'?active(r):status==='failed'?['failed','error'].includes(r.status):r.status===status)))
    notice(info+' · '+matches.length+(matches.length===1?' project':' projects'))
    const list=$('list');list.replaceChildren()
    for(const r of matches){
      const tile=document.createElement('article');tile.className='tile'
      for(const [tag,value] of [['small',(r.plan?'12-role workforce':r.mode==='Offline'?'Offline':'Quick plan')+' · '+r.status],['h2',r.brief.idea.slice(0,110)],['small',new Date(r.created).toLocaleString()]]){
        const node=document.createElement(tag);node.textContent=value;tile.append(node)
      }
      const link=document.createElement('a');link.className='gold';link.href='/founder#project='+encodeURIComponent(r.id);link.textContent='Open project →'
      tile.append(document.createElement('br'),link)
      if(r.venture&&r.mode!=='Offline'&&signed&&r.status==='complete'){const studio=document.createElement('a');studio.className='textlink';studio.href='/product-studio?id='+encodeURIComponent(r.id);studio.textContent='Edit product →';studio.style.marginLeft='16px';tile.append(studio)}
      list.append(tile)
    }
    if(!matches.length)list.innerHTML=term||status?'<p>No matching projects.</p>':signed?'<article class="tile empty"><h2>Start your first project</h2><p>Give Yuktam a problem, an audience and your assumptions.</p><a class="primary" href="/workforce">Create a project →</a></article>':'<article class="tile empty"><h2>Your next startup starts here</h2><p>Sign in to sync your agent runs or create a local offline plan.</p><a class="primary" href="/login">Sign in →</a> <a class="textlink" href="/founder">Offline plan →</a></article>'
  }
  $('filter').oninput=display;$('status-filter').onchange=display;display()
}
function settings(){
  signOutLink()
  notice(config.profile?'Your account is connected.':'Sign in to manage your account.')
  $('profile').textContent=config.email||'Not signed in'
  $('usage').textContent=config.profile&&config.billing?config.billing.used+' of '+config.billing.limit+' AI starts used today. Resets at midnight UTC.':'Sign in to see your usage.'
  $('services').textContent=[config.model?'Model configured':'Model unavailable',config.cloud?'Cloud configured':'Cloud unavailable',config.search?'Live search configured':'Live search unavailable',config.hosted?'Publishing enabled':'Publishing unavailable'].join(' · ')
}
async function init(){
  config=await request('config')
  if(!form)return $('profile')?settings():dashboard()
  if(config.email)return location.replace(nextPage())
  if(!config.cloud){notice('Account access is unavailable. You can create a project and save it in this browser.');$('guest').hidden=false;$('google-status').textContent='Cloud accounts unavailable.';return}
  notice(new URLSearchParams(location.search).get('auth')==='google_error'?'Google sign-in did not complete. Try again or use email.':'')
  form.hidden=false
  try{
    const status=await request('auth/google/status')
    $('google').disabled=!status.enabled
    $('google-status').textContent=status.enabled?'':'Google sign-in setup pending. Use email below.'
  }catch{$('google-status').textContent='Google sign-in is temporarily unavailable. Use email below.'}
  $('google').onclick=async()=>{
    $('google').disabled=true;notice('Opening Google sign-in…')
    try{const result=await request('auth/google/start',{}),url=new URL(result.url);if(url.protocol!=='https:'||url.pathname!=='/auth/v1/authorize'||!url.hostname.endsWith('.supabase.co'))throw Error('Invalid sign-in URL.');location.assign(url.href)}
    catch(err){notice(err.message);$('google').disabled=false}
  }
  $('reveal').onclick=()=>{const hidden=$('password').type==='password';$('password').type=hidden?'text':'password';$('reveal').textContent=hidden?'Hide':'Show'}
  form.onsubmit=async e=>{
    e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;notice('Please wait…')
    try{
      const data=await request(location.pathname.startsWith('/signup')?'auth/signup':'auth/login',{email:$('email').value.trim(),password:$('password').value})
      if(data.confirm){notice('Confirm your email, then sign in.');form.hidden=true}
      else location.replace(nextPage())
    }catch(err){notice(err.message)}finally{$('password').value='';submit.disabled=false}
  }
}
init().catch(()=>{notice('Account service unavailable. Try again shortly.');if(form){$('guest').hidden=false;$('google-status').textContent='Account service unavailable.'}})
