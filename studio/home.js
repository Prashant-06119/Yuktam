'use strict'
const byId=id=>document.getElementById(id)
const ideas=[
 ['Life Pilot helps students plan a week of focused study and record each completed session.','Students preparing for JEE and NEET'],
 ['Help freelancers turn client feedback into a shared list of changes and approvals.','Freelance web designers'],
 ['Fill cancelled tutoring slots from a waitlist and track confirmations.','Independent tutors'],
 ['Track morning pickup requests and wait times at a busy neighbourhood café.','Café owners'],
 ['Help a local shop reorder products before the shelf is empty.','Small retail teams']
]
let example=-1
function select(i){
  example=i
  byId('idea').value=ideas[i][0]
  byId('idea').setCustomValidity('')
  byId('idea').focus()
}
document.querySelectorAll('.examples button').forEach((b,i)=>b.onclick=()=>select(i))
byId('inspire').onclick=()=>select((example+1)%ideas.length)
byId('idea').oninput=e=>e.target.setCustomValidity('')
byId('composer').onsubmit=e=>{
  e.preventDefault()
  const input=byId('idea'),idea=input.value.trim()
  if(idea.length<10){input.setCustomValidity('Add a little more detail about your startup.');input.reportValidity();return}
  try{
    const audience=ideas.find(a=>a[0]===idea)?.[1]||''
    sessionStorage.setItem('yk.brief',JSON.stringify({idea,audience}))
    location.assign('/founder')
  }catch{byId('notice').textContent='Browser storage is unavailable. Copy your idea and select Open workspace.'}
}
const menu=byId('menu')
function toggle(open){byId('links').classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open))}
menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')==='false')
byId('links').onclick=()=>toggle(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle(false);menu.focus()}})
const examples=[
 ['One assignment. One focused session.','Start with students who struggle to finish a single assignment without checking their phones. Test a 25-minute session before adding more features.'],
 ['36 paying students to break even','At ₹149 per month and ₹35 in variable costs, each student contributes ₹114 toward ₹4,000 in monthly fixed costs. These are sample inputs.'],
 ['Planned → Studying → Finished','Create an assignment, enter the minutes spent and move it through three stages. Completed minutes count toward a weekly study goal.']
]
const steps=document.querySelectorAll('[data-step]')
function sample(i){
  steps.forEach((s,j)=>s.setAttribute('aria-pressed',String(i===j)))
  byId('sample').replaceChildren(...examples[i].map((text,k)=>{
    const el=document.createElement(k?'p':'strong');el.textContent=text;return el
  }))
}
steps.forEach((s,i)=>s.onclick=()=>sample(i))
sample(0)
;['CEO & orchestrator','Market researcher','Competitor analyst','Business strategist','Product manager','UI/UX designer','Software developer','QA engineer','Security engineer','DevOps engineer','Marketing specialist','Growth strategist'].forEach((name,i)=>{
  const row=document.createElement('div'),n=document.createElement('b')
  n.textContent=String(i+1).padStart(2,'0');row.append(n,name);byId('roles').append(row)
})
if(['#blueprint','#work','#quote','#services','#/projects','#/journal'].includes(location.hash))location.replace('/studio'+location.hash)
fetch('/api/config').then(r=>r.json()).then(c=>{
  if(c.email){byId('login').textContent='Dashboard';byId('login').href='/dashboard'}
  byId('access').textContent=c.model?(c.cloud?'3 AI runs per day':'Connected models'):'Coming soon'
  byId('plan').textContent=!c.model?'The AI team is currently unavailable. Try the free planning tools and export a working prototype.':(c.cloud?'Sign in for a daily allowance. ':'Model usage is billed by your provider. ')+'Choose 5 or 12 roles, review the scope and save projects.'+(c.search?' Add a web search for source links.':'')
  if(c.monthlyPrice){
    byId('access').textContent='₹'+(c.monthlyPrice/100).toFixed(2)+' / month'
    byId('plan').textContent='Start with 3 AI runs a day. Upgrade through My account for 30 daily runs, billed monthly for up to 12 cycles. Cancel from your account.'
  }
}).catch(()=>{})

// Layered particle ribbons projected onto a fixed, high-DPI canvas.
function ribbons(){
 const canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
 if(!c)return
 let w,h,t=0,x=0,y=0,raf,visible=true,last=-100
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let seed=731
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const stars=Array.from({length:1250},()=>[rand(),rand(),rand(),rand()])
 const dots=Array.from({length:7500},()=>[rand(),rand(),rand(),rand()-.5])
 const colors=['#e4ad61','#ffe7b8','#f0b967','#89a8ec']
 function draw(now){
   if(!visible||document.hidden)return
   if(!reduced.matches)raf=requestAnimationFrame(draw)
   if(now-last<48)return
   last=now;t=reduced.matches?0:now*.00018
   c.clearRect(0,0,w,h)
   c.globalCompositeOperation='lighter'
   for(const [u,v,k,a] of stars){
     c.fillStyle=k>.64?'#ffe7bd':'#afc5f9'
     c.globalAlpha=.12+a*.35*(.72+.28*Math.cos(t*3+v*30))
     c.fillRect(u*w+x*k*6,v*h+y*k*7,k*1.45+.3,k*1.45+.3)
   }
   const mobile=w<740
   for(const side of [0,1]){
     c.save()
     if(side){c.translate(w,0);c.scale(-1,1)}
     const len=w*(mobile?.56:.535),amp=Math.min(h*.21,w*.15),base=h*(mobile?.54:.56)
     const phase=t*.6+side*1.8
     function wave(u,v){
       const p=side?.63:.36
       return base+amp*(u*1.58-.39+.37*Math.sin(phase+u*7.1+2*v)+
         .71*Math.sin(u*6.7+p+v*2.5+.32*Math.sin(phase))+
         (v-.5)*1.35*Math.cos(3.3*u+phase*.32)+.14*Math.sin(v*6+u*13+t)) + y*8*Math.cos(u*4)+x*6*(side?-1:1)
     }
     const glow=c.createRadialGradient(len*.18,base+amp*.29,0,len*.18,base+amp*.29,Math.max(len*.62,200))
     glow.addColorStop(0,'#be84371f');glow.addColorStop(.36,'#ad6b2b12');glow.addColorStop(1,'#79502000')
     c.globalAlpha=1;c.fillStyle=glow;c.fillRect(0,0,w,h)
     for(let j=0;j<86;j++){
       const v=j/85
       c.beginPath()
       for(let k=0;k<=100;k++){
         const u=k/100,yy=wave(u,v)
         if(!k)c.moveTo(0,yy);else c.lineTo(len*u,yy)
       }
       c.globalAlpha=(mobile?.034:.069)+.026*Math.sin(j*.64)
       c.lineWidth=j%7?.58:1.1;c.strokeStyle=colors[j%9===0?3:j%3];c.stroke()
     }
     for(const [l,v,a,k] of dots){
       const u=(l+t*.015*(.5+a))%1
       const px=u*len,py=wave(u,v)+k*Math.pow(a,6)*amp*1.6
       const r=.48+Math.pow(a,4)*1.75
       c.fillStyle=colors[Math.floor(v*3)]
       c.globalAlpha=(.22+a*.52)*Math.max(0,1-u*1.23)*(mobile?.55:1)
       c.fillRect(px,py,r,r)
     }
     c.restore()
   }
   c.globalAlpha=1;c.globalCompositeOperation='source-over'
 }
 function reset(){
   cancelAnimationFrame(raf)
   const scale=Math.min(devicePixelRatio||1,2)
   w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*scale;canvas.height=h*scale
   c.setTransform(scale,0,0,scale,0,0);last=-100;draw(performance.now())
 }
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;reset()}).observe(canvas)
 new ResizeObserver(reset).observe(canvas)
 document.addEventListener('visibilitychange',reset)
 reduced.addEventListener('change',reset)
 window.addEventListener('pointermove',e=>{if(!reduced.matches){x=e.clientX/w-.5;y=e.clientY/h-.5}},{passive:true})
 reset()
}
ribbons()
