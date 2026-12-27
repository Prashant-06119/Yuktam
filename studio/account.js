'use strict'
const $=id=>document.getElementById(id)
const form=document.querySelector('form')
const notice=msg=>$('notice').textContent=msg
let config={}
async function request(path,body){
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'X-Founder':config.token||'','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'Please try again.')
  return data
}
async function dashboard(){
  let items=[]
  const signed=!!config.profile
  const storage='yuktam-founder-v1'+(config.profile?'-'+config.profile:config.cloud&&!config.serverless?'-guest':'')
  try{items=JSON.parse(localStorage.getItem(storage)||'[]').filter(x=>x?.brief?.idea&&x.id)}catch{}
  let info='This browser'
  if(signed){
    $('access').textContent='Sign out'
    $('access').onclick=async e=>{
      e.preventDefault()
      try{await request('auth/logout',{});location.replace('/')}catch{notice('Unable to sign out. Please retry.')}
    }
    try{
      const online=await request('runs')
      items=items.concat(online.list||online)
      info=online.warning?'Cloud sync unavailable':config.billing.used+' of '+config.billing.limit+' AI starts used today'
    }catch{info='Could not load cloud projects'}
  }
  items.sort((a,b)=>b.created-a.created)
  function display(){
    const term=$('filter').value.toLowerCase()
    const matches=items.filter(r=>(r.brief.idea+' '+r.brief.audience).toLowerCase().includes(term))
    notice(info+' · '+matches.length+(matches.length===1?' recent project':' recent projects'))
    const list=$('list')
    list.replaceChildren()
    for(const r of matches){
      const tile=document.createElement('article')
      tile.className='tile'
      for(const [tag,value] of [['small',(r.plan?'12 roles':r.mode==='Offline'?'Offline':'Quick plan')+' · '+r.status],['h2',r.brief.idea.slice(0,110)],['small',new Date(r.created).toLocaleString()]]){
        const node=document.createElement(tag);node.textContent=value;tile.append(node)
      }
      const link=document.createElement('a')
      link.className='gold';link.href='/founder#project='+encodeURIComponent(r.id);link.textContent='Open project →'
      tile.append(document.createElement('br'),link);list.append(tile)
    }
    if(!matches.length)list.innerHTML=term?'<p>No matching projects.</p>':'<article class="tile"><small>YOUR FIRST PROJECT</small><h2>Try a study planner for exam prep.</h2><a class="gold" href="/founder#example">Open sample brief →</a></article>'
  }
  $('filter').oninput=display
  display()
}
async function init(){
  config=await request('config')
  if(!form)return dashboard()
  if(config.email)return location.replace('/dashboard')
  if(!config.cloud){
    notice('Account access is coming soon. You can create a project now and save it in this browser.')
    $('guest').hidden=false;return
  }
  notice('');form.hidden=false
  $('reveal').onclick=()=>{const hidden=$('password').type==='password';$('password').type=hidden?'text':'password';$('reveal').textContent=hidden?'Hide':'Show'}
  form.onsubmit=async e=>{
    e.preventDefault()
    const submit=form.querySelector('[type=submit]')
    submit.disabled=true;notice('Please wait…')
    try{
      const data=await request(location.pathname.startsWith('/signup')?'auth/signup':'auth/login',{email:$('email').value.trim(),password:$('password').value})
      if(data.confirm){notice('Confirm your email, then sign in.');form.hidden=true}
      else location.replace('/dashboard')
    }catch(err){notice(err.message)}
    finally{$('password').value='';submit.disabled=false}
  }
}
init().catch(()=>{notice('Account service unavailable. Try again shortly.');if(form)$('guest').hidden=false})
