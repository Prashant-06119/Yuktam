'use strict'
const menu=document.getElementById('menu'),links=document.getElementById('links')
if(menu&&links){
  menu.onclick=()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));links.classList.toggle('open',open)}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.setAttribute('aria-expanded','false');links.classList.remove('open')}})
}
const briefs={
  study:['Build a study session and revision tracker with dates, status and minutes.','Students preparing for exams'],
  client:['Build a client portal for freelancers to track projects, feedback and approvals.','Freelance designers and developers'],
  booking:['Build a booking tracker for service appointments, dates and confirmations.','Independent service businesses'],
  inventory:['Build an inventory and restock tracker with product names, stock counts and status.','Small retail teams'],
  requests:['Build a service request tracker for customers and a small service team.','Local service businesses'],
  volunteer:['Build a volunteer coordination workspace for tasks, people, dates and commitments.','Community organizers']
}
document.querySelectorAll('[data-template]').forEach(b=>b.onclick=()=>{
  const entry=briefs[b.dataset.template];if(!entry)return
  try{sessionStorage.setItem('yk.brief',JSON.stringify({idea:entry[0],audience:entry[1]}))}catch{}
  location.assign('/workforce')
})
async function init(){
  const response=await fetch('/api/config',{cache:'no-store'});if(!response.ok)throw Error('Unavailable')
  const c=await response.json(),login=document.getElementById('login')
  if(c.profile&&login){login.textContent='Dashboard';login.href='/dashboard'}
  const access=document.getElementById('pricing-access'),detail=document.getElementById('pricing-detail')
  if(access&&detail&&c.billing?.live&&c.billing.price){access.textContent='₹'+(c.billing.price/100).toFixed(2)+'/month';detail.textContent='Account-specific billing and limits. Review the checkout and terms in your account.'}
  const integration=document.getElementById('integration-status')
  if(integration){
    let google=false;try{google=(await (await fetch('/api/auth/google/status',{cache:'no-store'})).json()).enabled===true}catch{}
    integration.textContent=['AI: '+(c.model?c.provider+' configured':'unavailable'),'Cloud accounts: '+(c.cloud?'configured':'unavailable'),'Live search: '+(c.search?'enabled':'not configured'),'Publishing: '+(c.hosted?'enabled':'unavailable'),'Google sign-in: '+(google?'enabled':'provider setup pending')].join(' · ')
  }
}
init().catch(()=>{const e=document.getElementById('integration-status');if(e)e.textContent='Unable to check services. Please try again later.'})
