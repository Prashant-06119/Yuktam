'use strict'
/* Motion details for Yuktam's landing page: sampled showreel dots, the dotted
   process thread, price reveal and original brand wordmarks. */
;(()=>{
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),reduce=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:901px) and (min-height:580px)')
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const hero=$('#hero'),video=$('#hero-video'),heroCanvas=$('#hero-dot-field'),preview=$('#reel-preview'),stage=$('.reel-stage')
const heroCtx=heroCanvas?.getContext('2d'),sample=document.createElement('canvas'),sampleCtx=sample.getContext('2d',{willReadFrequently:true})
let heroVisible=false,heroFailed=false,lastHero=0
if(heroCanvas&&heroCtx&&sampleCtx){
 new IntersectionObserver(([e])=>{heroVisible=e.isIntersecting},{threshold:.01}).observe(stage)
}
function drawHero(now){
 if(!heroCtx||!sampleCtx||heroFailed||reduce.matches||!wide.matches||!heroVisible)return
 if(video.readyState<2&&!preview.classList.contains('has-live-dots'))return
 const span=Math.max(1,hero.offsetHeight-stage.offsetHeight),p=clamp(-hero.getBoundingClientRect().top/span),opacity=1-smooth((p-.28)/.49)
 heroCanvas.style.opacity=String(opacity)
 video.style.opacity=String(1-opacity)
 if(opacity<.008||now-lastHero<45||video.readyState<2)return
 lastHero=now
 const w=heroCanvas.clientWidth,h=heroCanvas.clientHeight;if(!w||!h)return
 const d=Math.min(devicePixelRatio||1,1.6),grid=5.2+(p*.7),cols=Math.ceil(w/grid),rows=Math.ceil(h/grid)
 if(heroCanvas.width!==Math.round(w*d)||heroCanvas.height!==Math.round(h*d)){heroCanvas.width=Math.round(w*d);heroCanvas.height=Math.round(h*d)}
 if(sample.width!==cols||sample.height!==rows){sample.width=cols;sample.height=rows}
 try{
   const ratio=video.videoWidth/video.videoHeight,box=cols/rows
   if(ratio>box){const ww=video.videoHeight*box;sampleCtx.drawImage(video,(video.videoWidth-ww)/2,0,ww,video.videoHeight,0,0,cols,rows)}
   else{const hh=video.videoWidth/box;sampleCtx.drawImage(video,0,(video.videoHeight-hh)/2,video.videoWidth,hh,0,0,cols,rows)}
   const pixels=sampleCtx.getImageData(0,0,cols,rows).data
   heroCtx.setTransform(d,0,0,d,0,0);heroCtx.clearRect(0,0,w,h)
   const groups=new Map()
   // Dot radius follows local brightness, rather than a fixed mask: the
   // lattice actually reconstructs each frame from the existing showreel.
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
     const j=(y*cols+x)*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2],l=(r*.2126+g*.7152+b*.0722)/255
     if(l<.065)continue
     const pulse=1+.06*Math.sin(now*.004-x*.11-y*.09),rad=(.44+Math.pow(l,.72)*1.75)*pulse
     const rgb=[r,g,b].map(v=>Math.min(255,Math.round((v*1.22+13)/24)*24)),key=rgb.join(',')
     if(!groups.has(key))groups.set(key,[])
     groups.get(key).push([x*grid+grid/2,y*grid+grid/2,rad])
   }
   for(const [key,points] of groups){heroCtx.fillStyle='rgb('+key+')';heroCtx.beginPath();for(const [x,y,r] of points){heroCtx.moveTo(x+r,y);heroCtx.arc(x,y,r,0,Math.PI*2)}heroCtx.fill()}
   preview.classList.add('has-live-dots')
 }catch{heroFailed=true;preview.classList.remove('has-live-dots');video.style.opacity='1';heroCanvas.style.opacity='0'}
}
function syncHeroMode(){if(reduce.matches||!wide.matches){video.style.opacity='1';heroCanvas.style.opacity='0';preview.classList.remove('has-live-dots')}else{video.style.opacity='1';heroCanvas.style.opacity='1'}}
reduce.addEventListener('change',syncHeroMode);wide.addEventListener('change',syncHeroMode)
const process=$('.process-cards'),thread=$('.process-thread'),threadSVG=thread?.querySelector('svg'),threadPath=thread?.querySelector('path'),knots=thread?.querySelector('.thread-knots'),cards=all('.process-card')
let threadVisible=false,threadDirty=true,threadLast=0,positions=[],threadWidth=0,threadHeight=0
if(process&&thread&&threadSVG&&threadPath){
 cards.forEach(()=>{const dot=document.createElement('i');dot.className='thread-knot';knots.append(dot)})
 new IntersectionObserver(([e])=>{threadVisible=e.isIntersecting},{rootMargin:'240px 0px'}).observe(process)
 new ResizeObserver(()=>{threadDirty=true}).observe(process)
}
function threadMeasure(){
 const r=process.getBoundingClientRect()
 threadWidth=r.width;threadHeight=r.height;positions=cards.map(c=>{const t=c.getBoundingClientRect();return t.top-r.top+t.height/2})
 threadSVG.setAttribute('viewBox','0 0 '+threadWidth+' '+threadHeight)
 const x=wide.matches?threadWidth/2:13
 positions.forEach((y,i)=>{const e=knots.children[i];e.style.left=x+'px';e.style.top=y+'px'})
 threadDirty=false
}
function drawThread(now){
 if(!process||!thread||!threadSVG||!threadPath||!threadVisible||now-threadLast<31)return
 threadLast=now;if(threadDirty)threadMeasure();if(!positions.length)return
 const bounds=process.getBoundingClientRect(),a=positions[0],b=positions[positions.length-1],x=wide.matches?threadWidth/2:13,amp=wide.matches?Math.min(65,threadWidth*.055):10
 let path=''
 // The path is tangled below the reading line and resolves into a straight
 // dotted thread as each stage rises into view. Knots follow actual stations.
 for(let y=a;y<=b+2;y+=3){
   const screen=bounds.top+y,straight=smooth((innerHeight*.94-screen)/(innerHeight*.38)),free=reduce.matches?0:1-straight
   const nearest=Math.min(...positions.map(k=>Math.abs(k-y))),anchor=clamp(nearest/72)
   const turn=y*.055+now*.0011,braid=amp*free*anchor
   const posX=x+Math.sin(turn)*braid*(.68+.32*Math.sin(y*.012))
   const posY=y+Math.cos(turn)*braid*.40
   path+=(path?'L':'M')+posX.toFixed(1)+' '+posY.toFixed(1)
 }
 threadPath.setAttribute('d',path)
 positions.forEach((y,i)=>{const current=bounds.top+y<innerHeight*.66;knots.children[i].classList.toggle('is-revealed',current);cards[i].classList.toggle('thread-revealed',current)})
}
window.addEventListener('resize',()=>{threadDirty=true},{passive:true})
// Dotted type reveal preserves actual dynamic pricing text, including API
// config updates. No invented amounts or checkout behaviour.
const dotsObserver=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(!e.isIntersecting)return;e.target.classList.add('dot-type-revealed');dotsObserver.unobserve(e.target)
}),{threshold:.10})
all('#pricing .tiers strong,.landing .intro-heading h2,.landing .center-heading h2').forEach((el,i)=>{el.classList.add('dot-type-reveal');el.style.setProperty('--dot-delay',Math.min(i%3,2)*.075+'s');dotsObserver.observe(el)})
// The role reel uses printed dot lettering, not ordinary marquee text.
const reel=$('.role-reel-track')
if(reel)reel.querySelectorAll('span').forEach(el=>el.classList.add('printed-role'))
// Original wordmark rendered from editable text instead of a third-party
// portrait. Hover moves its dot lattice and it reforms on release.
const marks=all('[data-dot-brand]').map(canvas=>{
 const ctx=canvas.getContext('2d'),off=document.createElement('canvas'),o=off.getContext('2d',{willReadFrequently:true})
 let visible=false,dirty=true,pts=[],pointer=[-300,-300],w=0,h=0
 if(!ctx||!o)return null
 const rebuild=()=>{
   const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return
   w=W;h=H;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
   off.width=Math.ceil(w/5.6);off.height=Math.ceil(h/5.6);o.clearRect(0,0,off.width,off.height)
   const label=canvas.dataset.dotBrand,fs=Math.min(off.height*.85,off.width/(label.length*.68))
   o.font='700 '+fs+'px Inter, Arial, sans-serif';o.textAlign='center';o.textBaseline='middle';o.fillStyle='#fff';o.fillText(label,off.width/2,off.height/2)
   const p=o.getImageData(0,0,off.width,off.height).data;pts=[]
   for(let y=0;y<off.height;y++)for(let x=0;x<off.width;x++){const j=(y*off.width+x)*4;if(p[j+3]>80)pts.push({x:(x+.5)*w/off.width,y:(y+.5)*h/off.height,dx:0,dy:0,b:p[j+3]/255})}
   dirty=false
 }
 new ResizeObserver(()=>{dirty=true}).observe(canvas)
 new IntersectionObserver(([e])=>{visible=e.isIntersecting}).observe(canvas)
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer=[e.clientX-r.left,e.clientY-r.top]})
 canvas.addEventListener('pointerleave',()=>{pointer=[-300,-300]})
 return {draw(now){
   if(!visible)return;if(dirty)rebuild();if(!w||!h)return
   const d=Math.min(devicePixelRatio||1,2);ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle=canvas.dataset.dotBrand==='Y'?'#c79c54':'#edcf93'
   for(const p of pts){
     const dx=p.x-pointer[0],dy=p.y-pointer[1],rr=Math.hypot(dx,dy)||.1,force=reduce.matches?0:Math.max(0,1-rr/85)*25
     p.dx+=(dx/rr*force-p.dx)*.16;p.dy+=(dy/rr*force-p.dy)*.16
     const shimmer=reduce.matches?0:Math.sin(now*.002+p.x*.025+p.y*.05)*.27
     ctx.globalAlpha=.65+p.b*.35;ctx.beginPath();ctx.arc(p.x+p.dx,p.y+p.dy,Math.max(.5,1.85+shimmer),0,Math.PI*2);ctx.fill()
   }
   ctx.globalAlpha=1
 }}
}).filter(Boolean)
let raf=0,previous=0
function tick(now){raf=requestAnimationFrame(tick);if(document.hidden)return;drawHero(now);drawThread(now);if(now-previous>30){previous=now;marks.forEach(m=>m.draw(now))}}
raf=requestAnimationFrame(tick)
window.addEventListener('pagehide',e=>{if(!e.persisted)cancelAnimationFrame(raf)})
})()
