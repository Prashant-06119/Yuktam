'use strict'
;(()=>{
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],body=document.body
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:901px) and (min-height:580px)')
 const hero=$('#hero'),stage=$('.reel-stage'),title=$('.hero-title'),foot=$('.hero-bottom'),preview=$('#reel-preview'),video=$('#hero-video'),pause=$('#pause-motion'),header=$('.site-header')
 const dialog=$('#journey-dialog'),journey=$('#journey-video'),menu=$('#links')
 let lenis=null,raf=0,paused=reduced.matches,heroVisible=true,oldTone='',oldReelProgress=-2,clock=0,prior=0
 const clamp=n=>Math.max(0,Math.min(1,n)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t)
 const tonePresets={
   dark:[[7,18,36],[22,47,78],[12,28,49]],
   light:[[239,237,228],[201,217,227],[232,211,171]],
   agents:[[233,237,237],[202,215,229],[244,239,232]],
   audience:[[239,232,218],[202,176,143],[224,229,233]],
   pricing:[[238,234,225],[208,175,118],[233,239,242]],
   faq:[[239,241,239],[194,212,225],[244,239,232]]
 }
 const sections=[hero,...all('[data-tone]')].filter((el,i,a)=>a.indexOf(el)===i)
 function preset(el){return tonePresets[el.id==='agents'?'agents':el.id==='audience'?'audience':el.id==='pricing'?'pricing':el.id==='faq'?'faq':el.dataset.tone||'dark']}
 function tone(){
   // Blend the section's surrounding environment from the previous tone.
   const center=innerHeight*.48
   let current=sections[0],previous=current
   for(const el of sections){if(el.getBoundingClientRect().top<=center){previous=current;current=el}else break}
   const rect=current.getBoundingClientRect(),blend=current===hero?1:ease(clamp((center-rect.top)/Math.max(220,Math.min(innerHeight*.65,rect.height*.75))))
   const a=preset(previous),b=preset(current),colors=a.map((c,i)=>'rgb('+c.map((v,j)=>Math.round(lerp(v,b[i][j],blend))).join(',')+')')
   const key=colors.join('|')
   if(key!==oldTone){oldTone=key;body.style.setProperty('--tone',colors[0]);body.style.setProperty('--tone-glow',colors[1]);body.style.setProperty('--tone-glow2',colors[2])}
   const atHeader=sections.find(el=>{const r=el.getBoundingClientRect();return r.top<=44&&r.bottom>44})
   header.dataset.light=String(atHeader?.dataset.tone==='light')
 }
 function reel(){
   const enabled=wide.matches&&!reduced.matches
   const span=Math.max(1,hero.offsetHeight-stage.offsetHeight),p=enabled?clamp(-hero.getBoundingClientRect().top/span):0
   if(!enabled){
     if(oldReelProgress!==-1){title.style.cssText='';foot.style.cssText='';preview.style.cssText='';preview.classList.remove('is-expanded');oldReelProgress=-1}
     return
   }
   if(Math.abs(p-oldReelProgress)<.001)return
   oldReelProgress=p
   const g=ease(clamp((p-.10)/.65)),out=ease(clamp(p/.32)),w=stage.clientWidth,h=stage.clientHeight,smallW=Math.min(w*.44,760),smallH=smallW*9/16
   const width=lerp(smallW,w,g),height=lerp(smallH,h,g),y=lerp(h*.38,0,g)
   preview.style.width=width+'px';preview.style.height=height+'px';preview.style.top=y+'px';preview.style.borderRadius=lerp(16,0,g)+'px'
   preview.classList.toggle('is-expanded',p>.27)
   title.style.opacity=String(1-out);title.style.transform='translateY('+(-out*42)+'px)'
   foot.style.opacity=String(1-out);foot.style.transform='translateY('+(out*24)+'px)';foot.style.pointerEvents=out>.8?'none':'auto'
   // Keep keyboard access to the primary buttons even when a mouse can't reach them.
   preview.style.zIndex=p>.27?'3':'1'
 }
 function refreshPlayback(){
   if(paused||!heroVisible||document.hidden||dialog.open)video.pause()
   else video.play().catch(()=>{})
   pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Resume showreel':'Pause showreel')
 }
 pause.onclick=()=>{paused=!paused;refreshPlayback()}
 new IntersectionObserver(([entry])=>{heroVisible=entry.isIntersecting;refreshPlayback()},{threshold:.04}).observe(stage)
 document.addEventListener('visibilitychange',refreshPlayback)
 $('#play-journey').onclick=()=>{dialog.showModal();lenis?.stop();video.pause();journey.play().catch(()=>{})}
 $('#close-journey').onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>{journey.pause();lenis?.start();refreshPlayback()})
 menu.addEventListener('close',()=>{if(!dialog.open)lenis?.start()})
 $('#menu').addEventListener('click',()=>lenis?.stop())
 function setupLenis(){
   if(lenis){lenis.destroy();lenis=null;window.__lenis=null}
   if(!reduced.matches&&typeof window.Lenis==='function'){
     lenis=new window.Lenis({lerp:.095,wheelMultiplier:.94,smoothWheel:true,syncTouch:false})
     window.__lenis=lenis
   }
   paused=reduced.matches;oldReelProgress=-2;refreshPlayback()
 }
 setupLenis()
 reduced.addEventListener('change',setupLenis)
 wide.addEventListener('change',()=>{oldReelProgress=-2})
 window.addEventListener('resize',()=>{oldReelProgress=-2},{passive:true})
 document.addEventListener('click',e=>{
   const a=e.target.closest('a[href^="#"]')
   if(!a||!lenis||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey)return
   const hash=a.getAttribute('href'),target=document.getElementById(hash.slice(1))
   if(!target||a.classList.contains('skip'))return
   e.preventDefault();if(menu.open)menu.close()
   lenis.scrollTo(target,{offset:-76,duration:1.25})
   try{history.pushState(null,'',hash)}catch{}
 })
 const caps=all('.pixel-cap')
 const shapes=[
   ['00100','00010','11111','00010','00100'],
   ['00100','00110','11111','00110','00100'],
   ['01010','10101','00100','01010','10001'],
   ['00100','01110','11111','01110','00100']
 ]
 caps.forEach(cap=>{const grid=document.createElement('span');grid.className='pixel-grid';for(let i=0;i<25;i++)grid.append(document.createElement('i'));cap.append(grid)})
 let priorShape=-1
 function capsTick(time){
   const idx=reduced.matches?0:Math.floor(time/260)%shapes.length
   if(idx===priorShape)return;priorShape=idx
   caps.forEach((cap,k)=>{const units=shapes[(idx+k)%shapes.length].join('');[...cap.querySelectorAll('i')].forEach((i,j)=>i.classList.toggle('on',units[j]==='1'))})
 }
 const roleNames=['AI CEO','Market Researcher','Competitor Analyst','Business Strategist','Product Manager','UI/UX Designer','Software Developer','QA Engineer','Security Engineer','DevOps Engineer','Marketing Specialist','Growth Strategist']
 const roleReel=$('.role-reel'),roleTrack=$('.role-reel-track'),roleCaption=$('.role-reel-caption')
 for(let k=0;k<2;k++)roleNames.forEach((name,i)=>{const s=document.createElement('span');s.textContent=name;s.dataset.index=i;if(k)s.setAttribute('aria-hidden','true');s.append(document.createElement('i'));roleTrack.append(s)})
 let roleOffset=0,roleDrag=null,roleVisible=false,lastCaption=-1
 new IntersectionObserver(([e])=>{roleVisible=e.isIntersecting}).observe(roleReel)
 roleReel.addEventListener('pointerdown',e=>{if(reduced.matches||e.button!==0)return;roleDrag=[e.clientX,roleOffset];roleReel.setPointerCapture(e.pointerId)})
 roleReel.addEventListener('pointermove',e=>{if(roleDrag)roleOffset=roleDrag[1]+roleDrag[0]-e.clientX})
 const release=()=>{roleDrag=null}
 roleReel.addEventListener('pointerup',release);roleReel.addEventListener('pointercancel',release);roleReel.addEventListener('lostpointercapture',release)
 function roleTick(dt){
   if(!roleVisible||reduced.matches)return
   const size=roleTrack.children[12].offsetLeft-roleTrack.children[0].offsetLeft
   if(!size)return
   if(!roleDrag)roleOffset+=dt*.055
   roleOffset=((roleOffset%size)+size)%size
   roleTrack.style.transform='translate3d('+(-roleOffset)+'px,0,0)'
   // Match the caption to the name nearest the center of the viewport.
   const at=roleOffset+roleReel.clientWidth*.5
   let nearest=roleTrack.children[0],dist=Infinity
   for(const el of roleTrack.children){const d=Math.abs(el.offsetLeft+el.offsetWidth*.5-at);if(d<dist){nearest=el;dist=d}}
   const i=Number(nearest.dataset.index)
   if(i!==lastCaption){lastCaption=i;roleCaption.textContent=roleNames[i]+' · '+String(i+1).padStart(2,'0')+' / 12'}
 }
 const track=$('#concept-track'),prev=$('#concept-prev'),next=$('#concept-next')
 function carouselButtons(){prev.disabled=track.scrollLeft<=3;next.disabled=track.scrollLeft>=track.scrollWidth-track.clientWidth-3}
 function slide(direction){const card=track.querySelector('.concept');track.scrollBy({left:direction*(card.offsetWidth+18),behavior:reduced.matches?'instant':'smooth'})}
 prev.onclick=()=>slide(-1);next.onclick=()=>slide(1)
 track.addEventListener('scroll',carouselButtons,{passive:true});new ResizeObserver(carouselButtons).observe(track)
 let cardDrag=null,dragging=false,suppressClick=false
 track.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0)return;cardDrag=[e.clientX,track.scrollLeft,e.pointerId];dragging=false;suppressClick=false})
 track.addEventListener('pointermove',e=>{if(!cardDrag)return;const diff=e.clientX-cardDrag[0];if(!dragging&&Math.abs(diff)>8){dragging=true;track.classList.add('dragging');track.setPointerCapture(cardDrag[2])}if(dragging){track.scrollLeft=cardDrag[1]-diff;e.preventDefault()}})
 function finishDrag(){if(dragging){suppressClick=true;track.classList.remove('dragging');setTimeout(()=>{suppressClick=false},80)}dragging=false;cardDrag=null}
 track.addEventListener('pointerup',finishDrag);track.addEventListener('pointercancel',finishDrag);track.addEventListener('lostpointercapture',finishDrag)
 track.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation()}},true)
 track.addEventListener('keydown',e=>{if(e.target===track&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();slide(e.key==='ArrowRight'?1:-1)}})
 if(matchMedia('(hover:hover) and (pointer:fine)').matches){
   all('.real-art').forEach(card=>{
     card.addEventListener('pointermove',e=>{if(reduced.matches||dragging)return;const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.setProperty('--card-x',(-y*13)+'deg');card.style.setProperty('--card-y',(x*13)+'deg');card.style.setProperty('--image-x',(x*-10)+'px');card.style.setProperty('--image-y',(y*-10)+'px');card.style.setProperty('--rim-angle',(Math.atan2(y,x)*180/Math.PI+90)+'deg');card.style.setProperty('--card-rim','.7')})
     card.addEventListener('pointerleave',()=>['--card-x','--card-y','--image-x','--image-y','--rim-angle','--card-rim'].forEach(c=>card.style.removeProperty(c)))
   })
 }
 const audiences=[
 ['Solo founder','From idea to product.','Bring a problem worth solving. Build a first release with a coordinated AI team.',13],
 ['Student','From curiosity to a brief.','Explore a real problem, research an audience and turn your first idea into a testable project.',12],
 ['Freelancer','From service to software.','Turn a repeated client problem into a focused product, and review a working pilot.',14],
 ['Small business','From manual to digital.','Plan and build a tool for a repeated business workflow, then test it with your team.',15],
 ['Indie hacker','From prototype to launch.','Define a narrow scope, build the MVP and authorize a reviewed release when ready.',16]
 ]
 all('[data-audience]').forEach(b=>b.onclick=()=>{
   const i=Number(b.dataset.audience),[type,name,desc,img]=audiences[i]
   all('[data-audience]').forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
   const card=$('.audience-card'),art=$('.audience-art img');card.querySelector('.audience-type').textContent=type;card.querySelector('h3').textContent=name;card.querySelector('p').textContent=desc;art.src='/media/'+img+'.jpg'
   if(!reduced.matches){[card,art].forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:450,easing:'cubic-bezier(.2,.8,.2,1)'})})}
 })
 const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(!entry.isIntersecting)return;reveal.unobserve(entry.target)
   if(!reduced.matches)entry.target.animate([{opacity:.18,transform:'translateY(30px)'},{opacity:1,transform:'none'}],{duration:850,easing:'cubic-bezier(.2,.75,.25,1)'})
 }),{threshold:.12})
 all('.reveal,.landing .tiers article,.landing #faq details').forEach(el=>reveal.observe(el))
 const pricing=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(!entry.isIntersecting)return;pricing.unobserve(entry.target)
   if(!reduced.matches)entry.target.animate([{opacity:.3,filter:'blur(6px)',transform:'translateY(12px)'},{opacity:1,filter:'blur(0)',transform:'none'}],{duration:800,easing:'cubic-bezier(.2,.8,.25,1)'})
 }))
 all('#pricing .tiers strong').forEach(el=>pricing.observe(el))
 body.classList.add('motion-ready')
 function tick(time){
   lenis?.raf(time)
   const dt=prior?Math.min(40,time-prior):16;prior=time;clock+=dt
   reel();tone();roleTick(dt);capsTick(clock)
   raf=requestAnimationFrame(tick)
 }
 raf=requestAnimationFrame(tick);carouselButtons()
 window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(raf);lenis?.destroy();window.__lenis=null}})
})()
