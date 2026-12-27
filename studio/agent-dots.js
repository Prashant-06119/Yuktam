'use strict'
/* Yuktam's own procedural point-cloud illustrations. No image or animation
   runtime is loaded from the older template. All role actions are UI-only. */
;(()=>{
const roles=[
 ['CEO & Orchestrator','Direction','Aligns the entire workforce around your objective, sequence and risks.','Shared brief|Execution plan|Decision checkpoints'],
 ['Market Researcher','Research','Finds customer needs, evaluates supplied evidence and identifies gaps. Optional live research can return source links.','Customer needs|Market evidence|Source review'],
 ['Competitor Analyst','Research','Compares alternatives to uncover positioning and opportunities for differentiation.','Competitor mapping|Market gaps|Positioning'],
 ['Business Strategist','Strategy','Explores pricing, cost assumptions and a testable business model.','Revenue model|Unit economics|Validation plan'],
 ['Product Manager','Product','Translates the brief into a focused MVP scope, then pauses for your approval.','MVP scope|User stories|Approval gate'],
 ['UI/UX Designer','Design','Defines the user journey, interface hierarchy and accessibility requirements.','User journey|Interface direction|Accessibility'],
 ['Software Developer','Engineering','Plans the architecture and implementation of the approved web MVP.','Architecture|Full-stack scope|Source export'],
 ['QA Engineer','Engineering','Defines acceptance checks, identifies risks and supports review of the generated product.','Acceptance criteria|Test cases|Release checks'],
 ['Security Engineer','Engineering','Identifies potential threats and recommends security controls for human review.','Threat review|Data protection|Security controls'],
 ['DevOps Engineer','Engineering','Plans deployment, operations and rollback. Publishing requires separate approval.','Deployment plan|Operations|Rollback'],
 ['Marketing Specialist','Growth','Drafts customer acquisition experiments and messaging without sending live campaigns.','Audience|Messaging|Acquisition experiments'],
 ['Growth Strategist','Growth','Defines metrics and decision rules for learning from feedback; improvements require consent.','Success metrics|Feedback loops|Growth experiments']
]
const TAU=Math.PI*2,N=1320
const circle=(r,x=0,y=0,z=0)=>t=>[x+r*Math.cos(t*TAU),y+r*Math.sin(t*TAU),z]
const line=(a,b)=>t=>a.map((v,j)=>v+(b[j]-v)*t)
const polygon=pts=>t=>{const n=pts.length-1,p=Math.min(n-.000001,t*n),i=Math.floor(p);return line(pts[i],pts[i+1])(p-i)}
const ring=(r,tilt=0)=>t=>[r*Math.cos(t*TAU),r*Math.sin(t*TAU)*Math.cos(tilt),r*Math.sin(t*TAU)*Math.sin(tilt)]
const square=(r,z=0)=>polygon([[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z],[-r,-r,z]])
const patterns=[
 [ring(.83,.9),ring(.83,-.9),ring(.76,0),circle(.18),...Array.from({length:6},(_,i)=>line([0,0,0],[.75*Math.cos(i*TAU/6),.75*Math.sin(i*TAU/6),0]))],
 [ring(.63,.5),ring(.48,-.5),circle(.34),t=>[.46+.48*t,.46+.48*t,.08],t=>[(.08+.55*t)*Math.cos(t*TAU*2.5),(.08+.55*t)*Math.sin(t*TAU*2.5),.15*Math.sin(t*TAU)]],
 [circle(.51,-.35),circle(.51,.35),circle(.37,-.35,0,.17),circle(.37,.35,0,-.17),line([-.6,0,0],[.6,0,0])],
 [...Array.from({length:4},(_,i)=>polygon([[i*.38-.79,.7,0],[i*.38-.79,.4-i*.35,0],[i*.38-.58,.4-i*.35,0],[i*.38-.58,.7,0]])),polygon([[-.85,.1,.1],[-.35,-.18,.1],[.16,-.47,.1],[.76,-.83,.1]])],
 [square(.77),square(.61,.15),line([-.61,-.32,.15],[.61,-.32,.15]),line([-.61,.06,.15],[.61,.06,.15]),line([-.61,.44,.15],[.61,.44,.15]),line([-.25,-.61,.15],[-.25,.61,.15]),circle(.08,-.43,-.1,.15)],
 [square(.79),t=>[.79*Math.cos(t*TAU),.79*Math.sin(t*TAU),.16],polygon([[0,-.66,.08],[.66,0,.08],[0,.66,.08],[-.66,0,.08],[0,-.66,.08]]),line([-.7,0,0],[.7,0,0]),line([0,-.7,0],[0,.7,0])],
 [polygon([[-.24,-.69,0],[-.86,0,0],[-.24,.69,0]]),polygon([[.24,-.69,0],[.86,0,0],[.24,.69,0]]),line([.16,-.78,.11],[-.16,.78,.11]),polygon([[-.3,-.51,.18],[-.68,0,.18],[-.3,.51,.18]]),polygon([[.3,-.51,.18],[.68,0,.18],[.3,.51,.18]])],
 [ring(.83,.3),circle(.68,0,0,.08),polygon([[-.47,-.02,.12],[-.11,.39,.12],[.51,-.39,.12]]),polygon([[-.47,.09,.12],[-.11,.5,.12],[.58,-.45,.12]])],
 [polygon([[0,-.87,0],[.76,-.57,0],[.68,.24,0],[.43,.57,0],[0,.89,0],[-.43,.57,0],[-.68,.24,0],[-.76,-.57,0],[0,-.87,0]]),polygon([[0,-.62,.12],[.52,-.42,.12],[.45,.22,.12],[0,.62,.12],[-.45,.22,.12],[-.52,-.42,.12],[0,-.62,.12]]),circle(.14,0,-.16,.25),line([0,-.05,.25],[0,.3,.25])],
 [t=>[.9*Math.sin(t*TAU),.88*Math.sin(t*TAU)*Math.cos(t*TAU),.25*Math.cos(t*TAU)],t=>[.82*Math.sin(t*TAU),.76*Math.sin(t*TAU)*Math.cos(t*TAU),-.18*Math.cos(t*TAU)],t=>[.96*Math.sin(t*TAU),.96*Math.sin(t*TAU)*Math.cos(t*TAU),.04]],
 [polygon([[-.78,-.21,0],[-.3,-.21,0],[.35,-.68,0],[.35,.65,0],[-.3,.21,0],[-.78,.21,0],[-.78,-.21,0]]),polygon([[-.6,.21,0],[-.37,.72,0],[-.13,.72,0],[-.3,.21,0]]),...Array.from({length:3},(_,i)=>t=>[.35+(.25+i*.17)*Math.cos((t-.5)*1.9),(.25+i*.17)*Math.sin((t-.5)*1.9),.08])],
 [polygon([[-.82,.65,0],[-.43,.18,0],[-.12,.46,0],[.43,-.25,0],[.84,-.78,0]]),polygon([[.35,-.78,.1],[.84,-.78,.1],[.84,-.28,.1]]),polygon([[-.8,-.7,-.1],[-.8,.72,-.1],[.83,.72,-.1]]),t=>[-.78+1.49*t,.59-1.3*t*t,.28]]
]
function cloud(index){
 let seed=273+index*271
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const paths=patterns[index]
 return Array.from({length:N},(_,i)=>{
   const path=paths[i%paths.length],p=path((i/paths.length%1+Math.floor(i/paths.length)/Math.ceil(N/paths.length))%1),spread=.10
   return [p[0]+(random()-.5)*spread,p[1]+(random()-.5)*spread,p[2]+(random()-.5)*.17,.55+random()*.45,random()]
 })
}
const clouds=roles.map((_,i)=>cloud(i))
document.querySelectorAll('[data-agent-dots]').forEach(root=>{
 const sticky=root.dataset.scroll==='true'
 root.classList.add('dot-ready')
 root.innerHTML='<div class="dot-stage"><div class="dot-shell"><div class="dot-pair"><div class="dot-visual"><div class="dot-visual-top"><span>YUKTAM AI</span><span>✳</span></div><canvas aria-hidden="true"></canvas><div class="dot-visual-bottom"><span class="dot-category"></span><span>AI WORKFORCE</span></div></div><div class="dot-content"><div class="dot-content-top"><span class="dot-label">Your AI team</span><span class="dot-counter"></span></div><div class="dot-detail" aria-live="polite"><h3></h3><p></p><div class="dot-chips"></div></div><div class="dot-controls"><button type="button" class="dot-prev" aria-label="Previous agent">←</button><button type="button" class="dot-next" aria-label="Next agent">→</button><a href="/workforce">Start building ↗</a></div></div></div><div class="dot-tabs" aria-label="Choose an AI agent"></div></div></div>'
 const q=s=>root.querySelector(s),stage=q('.dot-stage'),canvas=q('canvas'),ctx=canvas.getContext('2d'),tabs=q('.dot-tabs'),detail=q('.dot-detail')
 const motion=matchMedia('(prefers-reduced-motion:reduce)'),desktop=matchMedia('(min-width: 901px) and (min-height: 580px)')
 let active=-1,current=clouds[0].map(p=>p.slice()),target=clouds[0],raf=0,visible=false,last=0,clock=0,pointerX=0,pointerY=0,settled=false
 const names=roles.map((role,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',role[0]);b.innerHTML='<i></i><span></span>';b.querySelector('span').textContent=role[0];b.onclick=()=>choose(i,true);tabs.append(b);return b})
 const scrolling=()=>sticky&&desktop.matches&&!motion.matches
 function choose(i,move=false){
   i=Math.max(0,Math.min(roles.length-1,i))
   if(i!==active){
     active=i;target=clouds[i];settled=false
     const [name,category,desc,chips]=roles[i]
     q('.dot-counter').textContent=String(i+1).padStart(2,'0')+' / 12'
     q('.dot-category').textContent=category
     q('.dot-visual').style.setProperty('--tile-hue',String([216,210,197,33,209,224,216,170,216,202,30,42][i]))
     detail.querySelector('h3').textContent=name
     detail.querySelector('p').textContent=desc
     q('.dot-chips').replaceChildren(...chips.split('|').map(c=>{const b=document.createElement('span');b.textContent=c;return b}))
     names.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
     q('.dot-prev').disabled=i===0;q('.dot-next').disabled=i===roles.length-1
     if(!motion.matches)[...detail.children].forEach((el,j)=>{el.getAnimations().forEach(a=>a.cancel());el.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:420,delay:j*65,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'})})
     kick()
   }
   if(move&&scrolling()){
     const span=root.offsetHeight-stage.offsetHeight
     // An immediate jump keeps scroll selection and keyboard selection in sync.
     const y=window.scrollY+root.getBoundingClientRect().top+span*i/(roles.length-1)
     if(window.__lenis){scrollLockUntil=performance.now()+950;window.__lenis.scrollTo(y,{duration:.85,force:true,onComplete:()=>{scrollLockUntil=0;onScroll()}})}else window.scrollTo({top:y,behavior:'instant'})
   }
 }
 q('.dot-prev').onclick=()=>choose(active-1,true)
 q('.dot-next').onclick=()=>choose(active+1,true)
 tabs.addEventListener('keydown',e=>{
   if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
   e.preventDefault();const i=e.key==='Home'?0:e.key==='End'?11:active+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1);choose(i,true);names[active].focus({preventScroll:true})
 })
 let scrollFrame=0,scrollLockUntil=0
 function onScroll(){
   if(scrollFrame||!scrolling()||performance.now()<scrollLockUntil)return
   scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;const span=root.offsetHeight-stage.offsetHeight;if(span>0)choose(Math.round(-root.getBoundingClientRect().top/span*11))})
 }
 window.addEventListener('scroll',onScroll,{passive:true})
 function mode(){root.classList.toggle('dot-scroll',scrolling());onScroll();kick()}
 desktop.addEventListener('change',mode);motion.addEventListener('change',mode)
 function kick(){if(ctx&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(draw)}
 function draw(now){
   raf=0;if(!visible||document.hidden)return
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
   const d=Math.min(devicePixelRatio||1,2),dt=last?Math.min(50,now-last):16;last=now
   if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
   ctx.setTransform(d,0,0,d,w*d/2,h*d/2);ctx.clearRect(-w/2,-h/2,w,h)
   if(!motion.matches)clock+=dt*.00055
   const ax=motion.matches?0:Math.sin(clock*.65)*.24+pointerX*.25,ay=motion.matches?0:Math.cos(clock*.58)*.16+pointerY*.25,scale=Math.min(w,h)*.38
   const ease=motion.matches?1:1-Math.exp(-dt/180);let moving=false
   for(let i=0;i<N;i++){
     const p=current[i],dest=target[i]
     for(let j=0;j<5;j++){const diff=dest[j]-p[j];if(Math.abs(diff)>.001)moving=true;p[j]+=diff*ease}
     const [x,y,z,brightness,noise]=p
     const X=x*Math.cos(ax)+z*Math.sin(ax),Z=z*Math.cos(ax)-x*Math.sin(ax),Y=y*Math.cos(ay)-Z*Math.sin(ay),f=3/(3-Z)
     const pulse=motion.matches?1:.86+.14*Math.sin(clock*2+noise*TAU)
     const radius=(.65+brightness*.67)*f*Math.max(.75,Math.min(1.1,w/470))
     ctx.fillStyle=noise>.8?'#fff8e8':noise>.48?'#edcf93':'#c39b60'
     ctx.globalAlpha=brightness*pulse*(.8+Z*.2)
     ctx.beginPath();ctx.arc(X*scale*f,Y*scale*f,radius,0,TAU);ctx.fill()
   }
   ctx.globalAlpha=1;settled=!moving
   if(!motion.matches||!settled)kick()
 }
 canvas.addEventListener('pointermove',e=>{pointerX=e.offsetX/canvas.clientWidth-.5;pointerY=e.offsetY/canvas.clientHeight-.5;kick()})
 canvas.addEventListener('pointerleave',()=>{pointerX=pointerY=0;kick()})
 new ResizeObserver(kick).observe(canvas)
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;if(visible)kick();else{cancelAnimationFrame(raf);raf=0}}).observe(canvas)
 document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else kick()})
 choose(0);mode()
})
})()
