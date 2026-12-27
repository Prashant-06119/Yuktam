'use strict'
const byId=id=>document.getElementById(id)
const ideas=[
 ['Life Pilot helps students plan a week of focused study and record each completed session.','Students preparing for JEE and NEET'],
 ['Help freelancers turn client feedback into a shared list of changes and approvals.','Freelance web designers'],
 ['Fill cancelled tutoring slots from a waitlist and track confirmations.','Independent tutors'],
 ['Track morning pickup requests and wait times at a busy neighbourhood café.','Café owners'],
 ['Help a local shop reorder products before the shelf is empty.','Small retail teams'],
 ['Coordinate volunteers, tasks, dates and commitments for local community projects.','Community organizers']
]
let example=-1
function select(i){
  example=i
  byId('idea').value=ideas[i][0]
  byId('idea').setCustomValidity('')
  byId('idea').focus({preventScroll:true})
}
document.querySelectorAll('.examples button').forEach((b,i)=>b.onclick=()=>select(i))
byId('inspire').onclick=()=>select((example+1)%ideas.length)
document.querySelectorAll('[data-idea]').forEach(b=>b.onclick=()=>{select(Number(b.dataset.idea));window.__lenis?window.__lenis.scrollTo(byId('start-building'),{offset:-76}):byId('start-building').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})})
byId('idea').oninput=e=>e.target.setCustomValidity('')
byId('composer').onsubmit=e=>{
  e.preventDefault()
  const input=byId('idea'),idea=input.value.trim()
  if(idea.length<10){input.setCustomValidity('Add a little more detail about your startup.');input.reportValidity();return}
  try{
    const audience=ideas.find(a=>a[0]===idea)?.[1]||''
    sessionStorage.setItem('yk.brief',JSON.stringify({idea,audience}))
    location.assign('/workforce')
  }catch{byId('notice').textContent='Browser storage is unavailable. Copy your idea and select Open workspace.'}
}
const menu=byId('menu'),navPanel=byId('links')
menu.onclick=()=>{navPanel.showModal();menu.setAttribute('aria-expanded','true')}
byId('close-menu').onclick=()=>navPanel.close()
navPanel.addEventListener('close',()=>{menu.setAttribute('aria-expanded','false');menu.focus()})
navPanel.addEventListener('click',e=>{if(e.target.closest('a'))navPanel.close()})
const examples=[
 ['One assignment. One focused session.','Start with students who struggle to finish a single assignment without checking their phones. Test a 25-minute session before adding more features.'],
 ['36 paying students to break even','At ₹149 per month and ₹35 in variable costs, each student contributes ₹114 toward ₹4,000 in monthly fixed costs. These are sample inputs.'],
 ['Planned → Studying → Finished','Create an assignment, enter the minutes spent and move it through three stages. Completed minutes count toward a weekly study goal.'],
 ['Share a reviewed pilot','Publish only after approval, invite users to test the study tracker and review feedback before drafting the next improvement.']
]
const steps=document.querySelectorAll('[data-step]')
function sample(i){
  steps.forEach((s,j)=>s.setAttribute('aria-pressed',String(i===j)))
  byId('sample').replaceChildren(...examples[i].map((text,k)=>{
    const el=document.createElement(k?'p':'strong');el.textContent=text;return el
  }))
}
steps.forEach((s,i)=>s.onclick=()=>{sample(i);const target=byId('sample');window.__lenis?window.__lenis.scrollTo(target,{offset:-130}):target.scrollIntoView({block:'center',behavior:'smooth'})})
sample(0)
fetch('/api/config').then(r=>r.json()).then(c=>{
  if(c.email){byId('login').textContent='Dashboard';byId('login').href='/dashboard'}
  byId('access').textContent=c.model?(c.cloud?(c.billing?.limit?c.billing.limit+' AI starts / day':'Free beta'):'Connected models'):'Coming soon'
  byId('plan').textContent=!c.model?'The AI team is currently unavailable. Try the free planning tools and export a working prototype.':(c.cloud?'Sign in for a daily allowance. ':'Model usage is billed by your provider. ')+'Choose 5 or 12 roles, review the scope and save projects.'+(c.search?' Add a web search for source links.':'')
  if(c.billing?.live&&c.billing.price){
    byId('access').textContent='₹'+(c.billing.price/100).toFixed(2)+' / month'
    byId('plan').textContent='Start with 3 AI runs a day. Upgrade through My account for 30 daily runs, billed monthly for up to 12 cycles. Cancel from your account.'
  }
}).catch(()=>{})


// Editorial section reveals and 3D card tilt, without hiding content if scripts fail.
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return
    entry.target.animate([{opacity:0.15,transform:'translateY(26px)'},{opacity:1,transform:'none'}],{duration:650,easing:'cubic-bezier(.2,.75,.25,1)'})
    observer.unobserve(entry.target)
  }),{threshold:.12})
  document.querySelectorAll('.landing .section-heading,.landing .feature-grid article,.landing .tiers article,.landing .final-cta').forEach(el=>observer.observe(el))
  if(matchMedia('(hover:hover) and (pointer:fine)').matches){
    document.querySelectorAll('.landing .feature-grid article,.landing .product-frame').forEach(card=>{
      card.addEventListener('pointermove',e=>{
        const box=card.getBoundingClientRect(),x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height
        card.style.setProperty('--tilt-x',((.5-y)*8)+'deg');card.style.setProperty('--tilt-y',((x-.5)*9)+'deg')
      })
      card.addEventListener('pointerleave',()=>{card.style.removeProperty('--tilt-x');card.style.removeProperty('--tilt-y')})
    })
  }
}
