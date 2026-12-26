(()=>{
function booking(){
 const app=document.querySelector('.tl-app')
 if(!app)return
 const slots=Array.from(app.querySelectorAll('.tl-slots button')),offer=app.querySelector('.tl-offer'),reset=app.querySelector('.tl-reset')
 let active=0,step=0
 function render(){
 const name=['Asha','Alex','Maya'][active],time=slots[active].firstChild.textContent.trim(),lesson=slots[active].querySelector('small').textContent.toLowerCase()
 slots.forEach((btn,i)=>{btn.setAttribute('aria-pressed',String(i===active));btn.disabled=step>0})
 app.querySelector('.tl-notice strong').textContent=['1 student available','Offer pending','Lesson confirmed ✓'][step]
 app.querySelector('.tl-notice p').textContent=[name+' is waiting for '+(active===0?'an ':'a ')+lesson+' lesson.',name+' can now accept the '+time+' opening in this simulation.',name+' has the '+time+' '+lesson+' slot. It is no longer available.'][step]
 offer.textContent=['Offer this slot ↗','Accept as '+name+' →','Seat filled ✓'][step]
 offer.disabled=step===2;reset.hidden=step===0
 }
 slots.forEach((btn,i)=>btn.onclick=()=>{active=i;render()})
 offer.onclick=()=>{step=Math.min(2,step+1);render()}
 reset.onclick=()=>{step=0;render();slots[active].focus()}
 render()
}
document.addEventListener('DOMContentLoaded',booking,{once:true})

function founderTools(){
 const $=id=>document.getElementById(id)
 const attach=()=>{
 const brands=$('brands')
 if(!brands||$('blueprint'))return
 brands.insertAdjacentHTML('beforeend',"<section id=\"blueprint\" aria-labelledby=\"bp-heading\">\n <div class=\"bp-intro\">\n  <div class=\"bp-eyebrow\"><i></i> Interactive demo</div>\n  <h2 id=\"bp-heading\">What would<br>you build?</h2>\n  <p>Turn a rough idea into a first experiment. See what to test, what to build and how to measure it.</p>\n  <form id=\"bp-form\">\n   <label for=\"bp-idea\">Your idea</label>\n   <textarea id=\"bp-idea\" rows=\"3\" maxlength=\"280\" required minlength=\"10\">Fill cancelled tutoring sessions from a student waitlist.</textarea>\n   <div class=\"bp-examples\" aria-label=\"Example ideas\"><button type=\"button\">Tutoring</button><button type=\"button\">Café orders</button><button type=\"button\">Freelance tools</button></div>\n   <button class=\"bp-action\">Create blueprint <span>↗</span></button>\n  </form>\n  <small>Runs on your device using example workflows. No live AI or market research.</small>\n </div>\n <div class=\"bp-sheet\">\n  <div class=\"bp-top\"><strong>YUKTAM <i></i></strong><span>FOUNDERS’ WORKSPACE</span></div>\n  <div class=\"bp-meta\" id=\"bp-meta\">Example blueprint</div>\n  <h3 id=\"bp-title\" tabindex=\"-1\"></h3>\n  <div id=\"bp-stages\"></div>\n  <div class=\"bp-bottom\"><button type=\"button\" id=\"bp-save\">Download plan ↓</button><a href=\"/projects\">All concepts ↗</a></div>\n  <div class=\"bp-status\" role=\"status\"></div>\n </div>\n</section>\r\n")
 const exampleLink=document.querySelector('.bp-bottom a');exampleLink.href='/projects/social-feed';exampleLink.textContent='Try TutorLoop ↗';const examples=['Fill cancelled tutoring sessions from a student waitlist.','Help cafés accept pickup orders during the morning rush.','Turn a freelancer’s client messages into an approved scope.']
 const profiles=[
 [/tutor|lesson|stud(ent|y)|teach|school|classroom|education/i,'Talk to three tutors about their last cancellation. How did they try to refill the slot?','Offer one opening to an opt-in list by hand. Record how quickly someone accepts.','Publish an open time, match available students and confirm one booking. Prevent double booking.','Pilot with one class. Track filled slots divided by openings offered.'],
 [/café|cafe|coffee|food|restaurant|bakery|kitchen|pickup/i,'Observe a morning rush. Ask staff where orders slow down and which items cause delays.','Take advance orders for one pickup window using a simple form. Compare waits with walk-ins.','Start with a short menu, capacity limits and a confirmation screen. Test a sold-out slot.','Invite regulars to try it for a week. Measure on-time pickups and repeat orders.'],
 [/freelanc|invoice|client|agency|contract|designer/i,'Ask freelancers to walk through a recent scope change. Find the exact message where expectations diverged.','Draft a scope by hand for one project. Ask both parties to flag missing details before approval.','Turn notes into editable deliverables, exclusions and an approval link. Test version changes.','Pilot with independent designers. Track revisions before sign-off and time to approval.'],
 [/shop|marketplace|seller|buyer|ecommerce|e-commerce|sell|retail|store/i,'Pick one category and ask buyers how they made their last purchase. Compare their current sources.','Collect five offers from sellers and match them to real requests manually. Ask what prevented a purchase.','Build a searchable listing, inquiry flow and seller confirmation. Test expired inventory.','Start in one community. Track the share of inquiries that become confirmed orders.'],
 [/fitness|workout|gym|coach|habit|wellness/i,'Ask three people when they last skipped a planned session and why. Look for a shared constraint.','Send a short plan manually for a week. Ask participants to record what they actually completed.','Let people set a goal, schedule one activity and log completion. Make rescheduling easy.','Invite a small cohort. Compare first-week participation with return visits the following week.'],
 [/book|appointment|reserv|schedul|calendar|event/i,'Ask providers to show you the last booking they handled manually. Note delays and repeated questions.','Test one booking window with a shared calendar and manual reminders. Count confirmed visits.','Show availability, collect a request and confirm a slot. Test rescheduling and duplicate requests.','Start with one provider. Track completed appointments as a share of confirmed bookings.'],
 [/analytics|dashboard|reports?|data/i,'Ask a team to show you the last decision made from a spreadsheet. Identify the number they struggled to find.','Prepare one report manually and ask what decision changed after reading it.','Import one file, calculate the key measure and show its trend. Check missing and duplicate rows.','Pilot during one reporting cycle. Compare time to decision with the previous process.']
 ]
 const roles=['Market Research Agent','Business Strategist','Product Manager + Developer','Growth Agent']
 const phases=['Discover','Validate','Build','Launch']
 const input=$('bp-idea'),sheet=$('bp-stages'),status=document.querySelector('.bp-status')
 let result=''
 function build(initial){
 const idea=input.value.trim().replace(/\s+/g,' ')
 if(idea.length<10){input.setCustomValidity('Describe your idea in a little more detail.');input.reportValidity();return}
 let audience=idea.match(/\bfor\s+([^.,!?]{2,45})/i)?.[1]||'people who face this problem'
 const plan=profiles.find(entry=>entry[0].test(idea))?.slice(1)||[
 'Interview three '+audience+'. Ask when the problem last occurred and what workaround they chose.',
 'Show a one-page offer for “'+idea.slice(0,90)+'”. Invite one person to try a manual version before writing code.',
 'Choose one input, one useful result and a way to give feedback. Test the flow with a first-time user.',
 'Invite the interviewees to a pilot. Track how many finish the main task and return within a week.']
 $('bp-save').disabled=false
 $('bp-title').textContent=idea
 $('bp-meta').textContent=initial?'Example blueprint':'Your blueprint · Local planning tools'
 sheet.replaceChildren();exampleLink.href=plan[0]===profiles[0][1]?'/projects/social-feed':'/projects';exampleLink.textContent=plan[0]===profiles[0][1]?'Try TutorLoop ↗':'All concepts ↗'
 result='YUKTAM · Startup blueprint\n'+idea+'\n\nIllustrative workflow. Assumptions need customer validation.\n'
 plan.forEach((text,i)=>{
 const row=document.createElement('details'),head=document.createElement('summary'),desc=document.createElement('p')
 head.innerHTML='<b>0'+(i+1)+'</b><strong>'+phases[i]+'</strong><small>'+roles[i]+'</small>'
 desc.textContent=text;row.append(head,desc);row.open=i===0;sheet.append(row)
 result+='\n0'+(i+1)+' '+phases[i]+' — '+roles[i]+'\n'+text+'\n'
 })
 if(!initial){
 status.textContent='Blueprint ready. Open each stage to see the plan.'
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)sheet.animate([{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:360})
 if(innerWidth<=840){$('bp-title').focus({preventScroll:true});const card=document.querySelector('.bp-sheet');if(window.__lenis)window.__lenis.scrollTo(card,{offset:-80});else card.scrollIntoView()}
 }
 }
 input.addEventListener('input',()=>{input.setCustomValidity('');$('bp-save').disabled=true;status.textContent='Create a blueprint to apply your edits.'})
 document.querySelectorAll('.bp-examples button').forEach((b,i)=>b.onclick=()=>{input.value=examples[i];input.setCustomValidity('');build(false)})
 $('bp-form').onsubmit=e=>{e.preventDefault();build(false)}
 $('bp-save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([result],{type:'text/plain;charset=utf-8'}));a.download='YUKTAM-blueprint.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)}
 const launch=document.createElement('button')
 launch.type='button';launch.className='yk-launch';launch.textContent='Continue in Founder'
 launch.onclick=()=>{
   if(input.value.trim().length<10){build(false);return}
   if(!input.reportValidity())return
   openBrief({idea:input.value.trim()})
 }
 document.querySelector('.bp-bottom').after(launch)
 build(true)
 }
 const watch=new MutationObserver(()=>{if($('brands')&&!$('blueprint'))attach()})
 watch.observe(document.body,{childList:true,subtree:true});attach()
}


 document.addEventListener("DOMContentLoaded", founderTools,{once:true});


 // Use one Lenis 1.1.18 instance across Framer and custom pages.
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const initMotion=()=>{
 const bar=document.createElement('div');bar.id='reading-progress';bar.setAttribute('aria-hidden','true');document.body.appendChild(bar)
 function paint(){bar.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))+')'}
 window.addEventListener('scroll',paint,{passive:true});paint()
 if(reduced.matches||window.__lenis)return
 const Lenis=(()=>{const l=window,t=()=>{},e=fn=>fn; function m(e,t,n){return Math.max(e,Math.min(t,n))}function h(e,t,n){return(1-n)*e+n*t}function g(e,t,n,r){return h(e,t,1-Math.exp(-n*r))}function _(e,t){return(e%t+t)%t}function v(e,t){let n;return function(...r){let i=this;clearTimeout(n),n=setTimeout(()=>{n=void 0,e.apply(i,r)},t)}}var y,b,x,S,C,w,T,E;function D(){return(D=e((()=>{t(),y=`1.1.18`,b=class{isRunning=!1;value=0;from=0;to=0;currentTime=0;lerp;duration;easing;onUpdate;advance(e){if(!this.isRunning)return;let t=!1;if(this.duration&&this.easing){this.currentTime+=e;let n=m(0,this.currentTime/this.duration,1);t=n>=1;let r=t?1:this.easing(n);this.value=this.from+(this.to-this.from)*r}else this.lerp?(this.value=g(this.value,this.to,this.lerp*60,e),Math.round(this.value)===this.to&&(this.value=this.to,t=!0)):(this.value=this.to,t=!0);t&&this.stop(),this.onUpdate?.(this.value,t)}stop(){this.isRunning=!1}fromTo(e,t,{lerp:n,duration:r,easing:i,onStart:a,onUpdate:o}){this.from=this.value=e,this.to=t,this.lerp=n,this.duration=r,this.easing=i,this.currentTime=0,this.isRunning=!0,a?.(),this.onUpdate=o}},x=class{constructor(e,t,{autoResize:n=!0,debounce:r=250}={}){this.wrapper=e,this.content=t,n&&(this.debouncedResize=v(this.resize,r),this.wrapper instanceof Window?l.addEventListener(`resize`,this.debouncedResize,!1):(this.wrapperResizeObserver=new ResizeObserver(this.debouncedResize),this.wrapperResizeObserver.observe(this.wrapper)),this.contentResizeObserver=new ResizeObserver(this.debouncedResize),this.contentResizeObserver.observe(this.content)),this.resize()}width=0;height=0;scrollHeight=0;scrollWidth=0;debouncedResize;wrapperResizeObserver;contentResizeObserver;destroy(){this.wrapperResizeObserver?.disconnect(),this.contentResizeObserver?.disconnect(),this.wrapper===l&&this.debouncedResize&&l.removeEventListener(`resize`,this.debouncedResize,!1)}resize=()=>{this.onWrapperResize(),this.onContentResize()};onWrapperResize=()=>{this.wrapper instanceof Window?(this.width=l.innerWidth,this.height=l.innerHeight):(this.width=this.wrapper.clientWidth,this.height=this.wrapper.clientHeight)};onContentResize=()=>{this.wrapper instanceof Window?(this.scrollHeight=this.content.scrollHeight,this.scrollWidth=this.content.scrollWidth):(this.scrollHeight=this.wrapper.scrollHeight,this.scrollWidth=this.wrapper.scrollWidth)};get limit(){return{x:this.scrollWidth-this.width,y:this.scrollHeight-this.height}}},S=class{events={};emit(e,...t){let n=this.events[e]||[];for(let e=0,r=n.length;e<r;e++)n[e]?.(...t)}on(e,t){return this.events[e]?.push(t)||(this.events[e]=[t]),()=>{this.events[e]=this.events[e]?.filter(e=>t!==e)}}off(e,t){this.events[e]=this.events[e]?.filter(e=>t!==e)}destroy(){this.events={}}},C=100/6,w={passive:!1},T=class{constructor(e,t={wheelMultiplier:1,touchMultiplier:1}){this.element=e,this.options=t,l.addEventListener(`resize`,this.onWindowResize,!1),this.onWindowResize(),this.element.addEventListener(`wheel`,this.onWheel,w),this.element.addEventListener(`touchstart`,this.onTouchStart,w),this.element.addEventListener(`touchmove`,this.onTouchMove,w),this.element.addEventListener(`touchend`,this.onTouchEnd,w)}touchStart={x:0,y:0};lastDelta={x:0,y:0};window={width:0,height:0};emitter=new S;on(e,t){return this.emitter.on(e,t)}destroy(){this.emitter.destroy(),l.removeEventListener(`resize`,this.onWindowResize,!1),this.element.removeEventListener(`wheel`,this.onWheel,w),this.element.removeEventListener(`touchstart`,this.onTouchStart,w),this.element.removeEventListener(`touchmove`,this.onTouchMove,w),this.element.removeEventListener(`touchend`,this.onTouchEnd,w)}onTouchStart=e=>{let{clientX:t,clientY:n}=e.targetTouches?e.targetTouches[0]:e;this.touchStart.x=t,this.touchStart.y=n,this.lastDelta={x:0,y:0},this.emitter.emit(`scroll`,{deltaX:0,deltaY:0,event:e})};onTouchMove=e=>{let{clientX:t,clientY:n}=e.targetTouches?e.targetTouches[0]:e,r=-(t-this.touchStart.x)*this.options.touchMultiplier,i=-(n-this.touchStart.y)*this.options.touchMultiplier;this.touchStart.x=t,this.touchStart.y=n,this.lastDelta={x:r,y:i},this.emitter.emit(`scroll`,{deltaX:r,deltaY:i,event:e})};onTouchEnd=e=>{this.emitter.emit(`scroll`,{deltaX:this.lastDelta.x,deltaY:this.lastDelta.y,event:e})};onWheel=e=>{let{deltaX:t,deltaY:n,deltaMode:r}=e,i=r===1?C:r===2?this.window.width:1,a=r===1?C:r===2?this.window.height:1;t*=i,n*=a,t*=this.options.wheelMultiplier,n*=this.options.wheelMultiplier,this.emitter.emit(`scroll`,{deltaX:t,deltaY:n,event:e})};onWindowResize=()=>{this.window={width:l.innerWidth,height:l.innerHeight}}},E=class{_isScrolling=!1;_isStopped=!1;_isLocked=!1;_preventNextNativeScrollEvent=!1;_resetVelocityTimeout=null;__rafID=null;isTouching;time=0;userData={};lastVelocity=0;velocity=0;direction=0;options;targetScroll;animatedScroll;animate=new b;emitter=new S;dimensions;virtualScroll;constructor({wrapper:e=l,content:t=document.documentElement,eventsTarget:n=e,smoothWheel:r=!0,syncTouch:i=!1,syncTouchLerp:a=.075,touchInertiaMultiplier:o=35,duration:s,easing:c=e=>Math.min(1,1.001-2**(-10*e)),lerp:u=.1,infinite:d=!1,orientation:f=`vertical`,gestureOrientation:p=`vertical`,touchMultiplier:m=1,wheelMultiplier:h=1,autoResize:g=!0,prevent:_,virtualScroll:v,overscroll:b=!0,autoRaf:S=!1,__experimental__naiveDimensions:C=!1}={}){l.lenisVersion=y,(!e||e===document.documentElement||e===document.body)&&(e=l),this.options={wrapper:e,content:t,eventsTarget:n,smoothWheel:r,syncTouch:i,syncTouchLerp:a,touchInertiaMultiplier:o,duration:s,easing:c,lerp:u,infinite:d,gestureOrientation:p,orientation:f,touchMultiplier:m,wheelMultiplier:h,autoResize:g,prevent:_,virtualScroll:v,overscroll:b,autoRaf:S,__experimental__naiveDimensions:C},this.dimensions=new x(e,t,{autoResize:g}),this.updateClassName(),this.targetScroll=this.animatedScroll=this.actualScroll,this.options.wrapper.addEventListener(`scroll`,this.onNativeScroll,!1),this.options.wrapper.addEventListener(`pointerdown`,this.onPointerDown,!1),this.virtualScroll=new T(n,{touchMultiplier:m,wheelMultiplier:h}),this.virtualScroll.on(`scroll`,this.onVirtualScroll),this.options.autoRaf&&(this.__rafID=requestAnimationFrame(this.raf))}destroy(){this.emitter.destroy(),this.options.wrapper.removeEventListener(`scroll`,this.onNativeScroll,!1),this.options.wrapper.removeEventListener(`pointerdown`,this.onPointerDown,!1),this.virtualScroll.destroy(),this.dimensions.destroy(),this.cleanUpClassName(),this.__rafID&&cancelAnimationFrame(this.__rafID)}on(e,t){return this.emitter.on(e,t)}off(e,t){return this.emitter.off(e,t)}setScroll(e){this.isHorizontal?this.rootElement.scrollLeft=e:this.rootElement.scrollTop=e}onPointerDown=e=>{e.button===1&&this.reset()};onVirtualScroll=e=>{if(typeof this.options.virtualScroll==`function`&&this.options.virtualScroll(e)===!1)return;let{deltaX:t,deltaY:n,event:r}=e;if(this.emitter.emit(`virtual-scroll`,{deltaX:t,deltaY:n,event:r}),r.ctrlKey||r.lenisStopPropagation)return;let i=r.type.includes(`touch`),a=r.type.includes(`wheel`);this.isTouching=r.type===`touchstart`||r.type===`touchmove`;let o=t===0&&n===0;if(this.options.syncTouch&&i&&r.type===`touchstart`&&o&&!this.isStopped&&!this.isLocked){this.reset();return}let s=this.options.gestureOrientation===`vertical`&&n===0||this.options.gestureOrientation===`horizontal`&&t===0;if(o||s)return;let c=r.composedPath();c=c.slice(0,c.indexOf(this.rootElement));let u=this.options.prevent;if(c.find(e=>e instanceof HTMLElement&&(typeof u==`function`&&u?.(e)||e.hasAttribute?.(`data-lenis-prevent`)||i&&e.hasAttribute?.(`data-lenis-prevent-touch`)||a&&e.hasAttribute?.(`data-lenis-prevent-wheel`))))return;if(this.isStopped||this.isLocked){r.preventDefault();return}if(!(this.options.syncTouch&&i||this.options.smoothWheel&&a)){this.isScrolling=`native`,this.animate.stop(),r.lenisStopPropagation=!0;return}let d=n;this.options.gestureOrientation===`both`?d=Math.abs(n)>Math.abs(t)?n:t:this.options.gestureOrientation===`horizontal`&&(d=t),(!this.options.overscroll||this.options.infinite||this.options.wrapper!==l&&(this.animatedScroll>0&&this.animatedScroll<this.limit||this.animatedScroll===0&&n>0||this.animatedScroll===this.limit&&n<0))&&(r.lenisStopPropagation=!0),r.preventDefault();let f=i&&this.options.syncTouch,p=i&&r.type===`touchend`&&Math.abs(d)>5;p&&(d=this.velocity*this.options.touchInertiaMultiplier),this.scrollTo(this.targetScroll+d,{programmatic:!1,...f?{lerp:p?this.options.syncTouchLerp:1}:{lerp:this.options.lerp,duration:this.options.duration,easing:this.options.easing}})};resize(){this.dimensions.resize(),this.animatedScroll=this.targetScroll=this.actualScroll,this.emit()}emit(){this.emitter.emit(`scroll`,this)}onNativeScroll=()=>{if(this._resetVelocityTimeout!==null&&(clearTimeout(this._resetVelocityTimeout),this._resetVelocityTimeout=null),this._preventNextNativeScrollEvent)this._preventNextNativeScrollEvent=!1;else if(this.isScrolling===!1||this.isScrolling===`native`){let e=this.animatedScroll;this.animatedScroll=this.targetScroll=this.actualScroll,this.lastVelocity=this.velocity,this.velocity=this.animatedScroll-e,this.direction=Math.sign(this.animatedScroll-e),this.isStopped||(this.isScrolling=`native`),this.emit(),this.velocity!==0&&(this._resetVelocityTimeout=setTimeout(()=>{this.lastVelocity=this.velocity,this.velocity=0,this.isScrolling=!1,this.emit()},400))}};reset(){this.isLocked=!1,this.isScrolling=!1,this.animatedScroll=this.targetScroll=this.actualScroll,this.lastVelocity=this.velocity=0,this.animate.stop()}start(){this.isStopped&&=(this.reset(),!1)}stop(){this.isStopped||=(this.reset(),!0)}raf=e=>{let t=e-(this.time||e);this.time=e,this.animate.advance(t*.001),this.options.autoRaf&&(this.__rafID=requestAnimationFrame(this.raf))};scrollTo(e,{offset:t=0,immediate:n=!1,lock:r=!1,duration:i=this.options.duration,easing:a=this.options.easing,lerp:o=this.options.lerp,onStart:s,onComplete:c,force:u=!1,programmatic:d=!0,userData:f}={}){if(!this.isStopped&&!this.isLocked||u){if(typeof e==`string`&&[`top`,`left`,`start`].includes(e))e=0;else if(typeof e==`string`&&[`bottom`,`right`,`end`].includes(e))e=this.limit;else{let n;if(typeof e==`string`?n=document.querySelector(e):e instanceof HTMLElement&&e?.nodeType&&(n=e),n){if(this.options.wrapper!==l){let e=this.rootElement.getBoundingClientRect();t-=this.isHorizontal?e.left:e.top}let r=n.getBoundingClientRect();e=(this.isHorizontal?r.left:r.top)+this.animatedScroll}}if(typeof e==`number`){if(e+=t,e=Math.round(e),this.options.infinite?d&&(this.targetScroll=this.animatedScroll=this.scroll):e=m(0,e,this.limit),e===this.targetScroll){s?.(this),c?.(this);return}if(this.userData=f??{},n){this.animatedScroll=this.targetScroll=e,this.setScroll(this.scroll),this.reset(),this.preventNextNativeScrollEvent(),this.emit(),c?.(this),this.userData={};return}d||(this.targetScroll=e),this.animate.fromTo(this.animatedScroll,e,{duration:i,easing:a,lerp:o,onStart:()=>{r&&(this.isLocked=!0),this.isScrolling=`smooth`,s?.(this)},onUpdate:(e,t)=>{this.isScrolling=`smooth`,this.lastVelocity=this.velocity,this.velocity=e-this.animatedScroll,this.direction=Math.sign(this.velocity),this.animatedScroll=e,this.setScroll(this.scroll),d&&(this.targetScroll=e),t||this.emit(),t&&(this.reset(),this.emit(),c?.(this),this.userData={},this.preventNextNativeScrollEvent())}})}}}preventNextNativeScrollEvent(){this._preventNextNativeScrollEvent=!0,requestAnimationFrame(()=>{this._preventNextNativeScrollEvent=!1})}get rootElement(){return this.options.wrapper===l?document.documentElement:this.options.wrapper}get limit(){return this.options.__experimental__naiveDimensions?this.isHorizontal?this.rootElement.scrollWidth-this.rootElement.clientWidth:this.rootElement.scrollHeight-this.rootElement.clientHeight:this.dimensions.limit[this.isHorizontal?`x`:`y`]}get isHorizontal(){return this.options.orientation===`horizontal`}get actualScroll(){return this.isHorizontal?this.rootElement.scrollLeft:this.rootElement.scrollTop}get scroll(){return this.options.infinite?_(this.animatedScroll,this.limit):this.animatedScroll}get progress(){return this.limit===0?1:this.scroll/this.limit}get isScrolling(){return this._isScrolling}set isScrolling(e){this._isScrolling!==e&&(this._isScrolling=e,this.updateClassName())}get isStopped(){return this._isStopped}set isStopped(e){this._isStopped!==e&&(this._isStopped=e,this.updateClassName())}get isLocked(){return this._isLocked}set isLocked(e){this._isLocked!==e&&(this._isLocked=e,this.updateClassName())}get isSmooth(){return this.isScrolling===`smooth`}get className(){let e=`lenis`;return this.isStopped&&(e+=` lenis-stopped`),this.isLocked&&(e+=` lenis-locked`),this.isScrolling&&(e+=` lenis-scrolling`),this.isScrolling===`smooth`&&(e+=` lenis-smooth`),e}updateClassName(){this.cleanUpClassName(),this.rootElement.className=`${this.rootElement.className} ${this.className}`.trim()}cleanUpClassName(){this.rootElement.className=this.rootElement.className.replace(/lenis(-\w+)?/g,``).trim()}}})))()};D();return E})()
 const smooth=window.__lenis=new Lenis({lerp:.095,wheelMultiplier:.94,smoothWheel:true,syncTouch:false})
 let frame
 function tick(time){smooth.raf(time);frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick)
 window.addEventListener('pagehide',event=>{if(!event.persisted){cancelAnimationFrame(frame);smooth.destroy();window.__lenis=null}})
 }
 document.addEventListener('DOMContentLoaded',initMotion,{once:true})
 reduced.addEventListener('change',()=>location.reload())
})();

// Same-tab handoff keeps the founder's draft out of URLs and request logs.
function openBrief(brief){
  try{
    sessionStorage.setItem('yk.brief',JSON.stringify(brief))
    location.assign('/founder')
  }catch{
    const status=document.querySelector('.bp-status, #transfer [role="status"]')
    if(status)status.textContent='Storage is blocked. Copy the idea, then open Founder from the menu.'
    else location.assign('/founder')
  }
}
document.addEventListener('DOMContentLoaded',()=>{
  const toggle=document.querySelector('html[data-view=detail] header button')
  if(toggle){
    const menu=document.querySelector('nav')
    const set=open=>{menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.firstChild.data=open?'Close ':'Menu '}
    toggle.addEventListener('click',()=>set(menu.hidden))
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){set(false);toggle.focus()}})
  }
  const form=document.getElementById('transfer')
  if(form)form.onsubmit=e=>{e.preventDefault();openBrief(Object.fromEntries(new FormData(form)))}
  if(location.hash==='#blueprint')setTimeout(()=>document.querySelector('#blueprint')?.scrollIntoView(),460)
  const skip=document.createElement('a')
  skip.href='/founder';skip.className='yk-skip';skip.textContent='Open Founder workspace'
  document.body.prepend(skip)
  const menuTrigger=document.querySelector('[aria-label="Open menu"]:not(button):not(a)')
  if(menuTrigger){
    menuTrigger.setAttribute('role','button')
    menuTrigger.tabIndex=0
    menuTrigger.addEventListener('keydown',evt=>{
      if(evt.key==='Enter'||evt.key===' '){evt.preventDefault();menuTrigger.click()}
    })
  }
})
addEventListener('click',e=>{
  const link=e.target.closest('a[href]')
  if(!link||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
  if(link.classList.contains('use-concept')){
    e.preventDefault();e.stopImmediatePropagation()
    const title=document.querySelector('main h1').textContent.trim()
    const idea=document.querySelector('main section p').textContent.trim()
    openBrief({idea:title+' — '+idea})
    return
  }
  let h=link.getAttribute('href')
  if(!h||link.hasAttribute('download'))return
  if(link.closest('#pricing,#faq')||h.startsWith('mailto:')||h.includes('06WhD2x'))h='/founder'
  let u=new URL(h,location.href)
  if(u.origin!==location.origin)return
  if(u.pathname==='/founder'&&!u.hash){e.preventDefault();e.stopImmediatePropagation();location.assign('/founder');return}
  if(u.hash&&u.pathname===location.pathname){
    const node=document.getElementById(u.hash.slice(1))
    if(!node)return
    e.preventDefault();e.stopImmediatePropagation();history.pushState(null,'',u.hash)
    if(window.__lenis)window.__lenis.scrollTo(node);else node.scrollIntoView()
  }else{
    e.preventDefault();e.stopImmediatePropagation();location.assign(u.href)
  }
},true)
if(location.hash.startsWith('#/')){
 const routes={"/projects":"/concepts","/journal":"/insights","/projects/social-feed":"/concepts/tutorloop","/projects/frayme":"/concepts/frameflow","/projects/nostalgia-computer":"/concepts/retrodesk","/projects/canvas":"/concepts/briefboard","/projects/minimaze":"/concepts/studypath","/projects/sunday-studio":"/concepts/sunday-club","/projects/studio-mallow":"/concepts/makerdesk","/projects/folioir":"/concepts/proofkit","/projects/kopje":"/concepts/cupqueue","/projects/corte":"/concepts/cutlocal","/projects/viga":"/concepts/siteledger","/journal/why-your-logo-doesn’t-need-to-explain-everything":"/insights/give-your-ai-team-a-useful-brief","/journal/our-favourite-framer-tricks-for-small-business-sites":"/insights/what-belongs-in-a-first-release","/journal/packaging-people-keep-on-the-shelf":"/insights/test-demand-before-writing-code","/journal/what-a-brand-sprint-actually-looks-like":"/insights/how-ai-agents-share-a-product-brief","/journal/naming-your-business-without-losing-your-mind":"/insights/a-simple-test-for-a-startup-name","/journal/the-case-for-a-slower-launch":"/insights/launch-with-one-audience","/journal/how-many-colours-does-a-brand-really-need":"/insights/design-a-clear-first-screen","/journal/what-to-put-on-your-homepage":"/insights/write-a-homepage-for-one-decision","/journal/your-about-page-is-not-about-you":"/insights/research-the-hidden-competitor","/journal/what-a-good-unboxing-feels-like":"/insights/design-the-first-useful-minute","/journal/lovely-packaging-on-a-small-budget":"/insights/pick-a-pricing-hypothesis","/journal/how-to-give-feedback-your-designer-can-use":"/insights/review-an-ai-built-prototype"};
  const [,slug,section]=location.hash.split('#')
  if(slug.startsWith('/')&&!slug.startsWith('//')){
    const next=new URL(slug,location.origin)
    if(next.origin===location.origin)location.replace((routes[slug]?slug:Object.keys(routes).find(k=>routes[k]===slug)||slug)+(section?'#'+section:''))
  }
}
