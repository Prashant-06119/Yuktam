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
document.querySelectorAll('[data-agent-dots]').forEach(root=>{
 const sticky=root.dataset.scroll==='true'
 root.classList.add('dot-ready')
 root.innerHTML='<div class="dot-stage"><div class="dot-shell"><div class="dot-pair"><div class="dot-visual"><div class="dot-visual-top"><span>YUKTAM AI</span><span>✳</span></div><canvas aria-hidden="true"></canvas><span class="dot-interaction-hint" aria-hidden="true">Drag to rotate · Tap to ripple</span><div class="dot-visual-bottom"><span class="dot-category"></span><span>AI WORKFORCE</span></div></div><div class="dot-content"><div class="dot-content-top"><span class="dot-label">Your AI team</span><span class="dot-counter"></span></div><div class="dot-detail" aria-live="polite"><h3></h3><p></p><div class="dot-chips"></div></div><div class="dot-controls"><button type="button" class="dot-prev" aria-label="Previous agent">←</button><button type="button" class="dot-next" aria-label="Next agent">→</button><a href="/workforce">Start building ↗</a></div></div></div><div class="dot-tabs" aria-label="Choose an AI agent"></div></div></div>'
 const q=s=>root.querySelector(s),stage=q('.dot-stage'),canvas=q('canvas'),tabs=q('.dot-tabs'),detail=q('.dot-detail'),particles=window.YuktamPointCloud.create(canvas)
 const motion=matchMedia('(prefers-reduced-motion:reduce)'),desktop=matchMedia('(min-width: 901px) and (min-height: 580px)')
 let active=-1
 const names=roles.map((role,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',role[0]);b.innerHTML='<i></i><span></span>';b.querySelector('span').textContent=role[0];b.onclick=()=>choose(i,true);tabs.append(b);return b})
 const scrolling=()=>sticky&&desktop.matches&&!motion.matches
 function choose(i,move=false,fromScroll=false){
   i=Math.max(0,Math.min(roles.length-1,i))
   if(i!==active){
     active=i;if(!fromScroll)particles.select(i)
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
     particles.kick()
   }
   if(move&&scrolling()){
     const span=root.offsetHeight-stage.offsetHeight
     // Direct selection morphs while Lenis brings the chosen step into view.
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
   scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;const span=root.offsetHeight-stage.offsetHeight;if(span>0){const progress=Math.max(0,Math.min(11,-root.getBoundingClientRect().top/span*11));particles.scroll(progress);choose(Math.round(progress),false,true);names.forEach((b,i)=>b.style.setProperty('--agent-progress',String(i===Math.floor(progress)?Math.min(1,progress-i+.1):i<progress?1:0)))}})
 }
 window.addEventListener('scroll',onScroll,{passive:true})
 function mode(){root.classList.toggle('dot-scroll',scrolling());if(scrolling())onScroll();else particles.select(Math.max(0,active));particles.kick()}
 desktop.addEventListener('change',mode);motion.addEventListener('change',mode)
 choose(0);mode()
})
})()
