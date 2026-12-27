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

fetch('/api/config').then(r=>r.json()).then(c=>{
  if(c.email){byId('login').textContent='Dashboard';byId('login').href='/dashboard'}
  byId('access').textContent=c.model?(c.cloud?(c.billing?.limit?c.billing.limit+' AI starts / day':'Free beta'):'Connected models'):'Coming soon'
  byId('plan').textContent=!c.model?'The AI team is currently unavailable. Try the free planning tools and export a working prototype.':(c.cloud?'Sign in for a daily allowance. ':'Model usage is billed by your provider. ')+'Choose 5 or 12 roles, review the scope and save projects.'+(c.search?' Add a web search for source links.':'')
  if(c.billing?.live&&c.billing.price){
    byId('access').textContent='₹'+(c.billing.price/100).toFixed(2)+' / month'
    byId('plan').textContent='Start with 3 AI runs a day. Upgrade through My account for 30 daily runs, billed monthly for up to 12 cycles. Cancel from your account.'
  }
}).catch(()=>{})


// Yuktam's original interactive metallic sculpture, rendered as a 3D projected knot.
function sculpture(){
  const canvas=byId('sculpture'),ctx=canvas.getContext('2d'),pause=byId('pause-motion')
  if(!ctx){pause.hidden=true;return}
  const media=matchMedia('(prefers-reduced-motion:reduce)')
  let paused=media.matches,visible=true,dirty=true,drag=null,angle=0,tilt=0,hoverX=0,hoverY=0,clock=0,last=0,raf=0
  const TAU=Math.PI*2
  const metallic=['#132034','#64748b','#f1eee8','#8091a9','#111c2c','#cbd5e1','#26374e']
  const golden=['#4d351c','#c9a16b','#fff1ce','#edcf93','#74562f','#f4d9a6','#473320']
  const stops=[0,.14,.28,.45,.69,.92,1]
  function update(){pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Resume sculpture rotation':'Pause sculpture rotation')}
  function kick(){dirty=true;if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(render)}
  function render(now){
    raf=0
    if(!visible||document.hidden)return
    const rotating=!paused&&!drag
    if(rotating)raf=requestAnimationFrame(render)
    if(!dirty&&(!rotating||now-last<34))return
    if(rotating&&last)clock+=Math.min(50,now-last)*.00031
    last=now;dirty=false
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2)
    if(!w||!h)return
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
    ctx.setTransform(d,0,0,d,w*d/2,h*d/2)
    ctx.clearRect(-w/2,-h/2,w,h)
    const a=clock+angle+hoverX*.45-.33,b=.38+tilt+hoverY*.5+Math.sin(clock)*.2
    const co=Math.cos(a),si=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
    const scale=Math.min(w/7.8,h/5.2),points=[],n=w<600?265:390
    for(let i=0;i<n;i++){
      const u=i*TAU/n,x=Math.sin(u)+2*Math.sin(2*u),y=Math.cos(u)-2*Math.cos(2*u),z=-Math.sin(3*u)
      const X=x*co-y*si,Y=x*si+y*co,Z=Y*sb+z*cb,f=scale*8/(10-Z)
      points.push([X*f*1.34,(Y*cb-z*sb)*f*.8,Z,f*.63,u])
    }
    points.sort((a,b)=>a[2]-b[2])
    for(const [x,y,z,r,u] of points){
      const warm=Math.sin(u*3-clock*1.7)>.39,colors=warm?golden:metallic
      const glow=ctx.createLinearGradient(x-r*.74,y-r*.74,x+r*.74,y+r*.74)
      colors.forEach((v,i)=>glow.addColorStop(stops[i],v))
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
      ctx.strokeStyle='rgba(4,10,19,.52)';ctx.lineWidth=.68;ctx.stroke()
    }
  }
  update()
  pause.onclick=()=>{paused=!paused;last=0;update();kick()}
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY,angle,tilt];canvas.setPointerCapture(e.pointerId);kick()})
  canvas.addEventListener('pointermove',e=>{
    if(drag){angle=drag[2]+(e.clientX-drag[0])*.012;tilt=Math.max(-1.6,Math.min(1.6,drag[3]+(e.clientY-drag[1])*.012))}
    else{hoverX=e.offsetX/canvas.clientWidth-.5;hoverY=e.offsetY/canvas.clientHeight-.5}
    kick()
  })
  function end(){drag=null;last=0;kick()}
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end)
  canvas.addEventListener('pointerleave',()=>{hoverX=0;hoverY=0;kick()})
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault();angle+=e.key==='ArrowRight'?.25:e.key==='ArrowLeft'?-.25:0
    tilt=Math.max(-1.6,Math.min(1.6,tilt+(e.key==='ArrowDown'?.25:e.key==='ArrowUp'?-.25:0)));kick()
  })
  new ResizeObserver(kick).observe(canvas)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;if(visible)kick();else{cancelAnimationFrame(raf);raf=0}}).observe(canvas)
  media.addEventListener('change',()=>{paused=media.matches;update();last=0;kick()})
  document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else kick()})
  kick()
}
sculpture()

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
