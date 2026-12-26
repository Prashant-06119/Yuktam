const $=x=>document.querySelector(x), D=$('dialog'), body=$('#body'), c=$('canvas'),ctx=c.getContext('2d'), low=matchMedia('(prefers-reduced-motion:reduce)').matches
let reel=0,px=0,py=0
function openPanel(html){body.innerHTML=html;D.showModal();D.scrollTop=0}
$('#close').onclick=()=>D.close()
D.onclose=()=>{$('#stage').prepend(c);reel=0;body.replaceChildren();dirty=true}
$('#menu').onclick=()=>openPanel(['about','work','team','process','pricing','journal','faq'].map((x,i)=>'<a href="#'+x+'">'+['About','Projects','AI team','Process','Pricing','Journal','FAQ'][i]+'</a>').join('')+'<a href="/founder">Open Founder</a>')
body.addEventListener('click',e=>{if(e.target.closest('a'))D.close()})
$('#play').onclick=()=>{openPanel('<div id="movie"><h2></h2><div></div></div>');$('#movie').prepend(c);reel=performance.now()}
// {px=e.offsetX/c.clientWidth-.5;py=e.offsetY/c.clientHeight-.5}
let last=0
function draw(now){
requestAnimationFrame(draw)
if(now-last<30||(!reel&&(D.open||scrollY>innerHeight*1.5)))return
last=now
let elapsed=Math.max(0,now-reel)/1000,k=reel?Math.floor(elapsed/4):0
if(k>3){D.close();return}
if(reel){$('#movie h2').textContent=['Find the problem.','Choose one feature.','Build a prototype.','Test it with users.'][k];$('#movie div').textContent='YUKTAM   /   '+(k+1)+' of 4'}
if(!reel&&paused&&!dirty)return;let w=c.clientWidth,h=c.clientHeight,r=Math.min(w/6.8,h/4.8),d=Math.min(2,devicePixelRatio)
if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,w*d/2,h*d/2);ctx.clearRect(-w/2,-h/2,w,h)
if(!reel){sculpt(w,h,now);return}
let t=low?0:now*.00035, A=t*.6+px*.6, B=.6+Math.cos(t)*.35+py*.5
for(let j=0;j<36;j++){
ctx.fillStyle='hsl('+(31+12*Math.cos(j*.17+t)+k*45)+' 100% '+(65+20*Math.sin(j*.17+t))+'%)'
ctx.beginPath()
for(let i=0;i<270;i++){
let a=i*Math.PI/135,b=j*Math.PI/18+a*3+t,R=1.63+.51*Math.cos(3*a+t)+.31*Math.cos(b),x=R*Math.cos(2*a+A),y=R*Math.sin(2*a+A),z=.92*Math.sin(3*a+t)+.42*Math.sin(b),v=y*Math.cos(B)-z*Math.sin(B),depth=y*Math.sin(B)+z*Math.cos(B),s=r*(1+.06*depth),size=Math.max(.32,(1.25+.48*depth)*r/92)
ctx.moveTo(x*s*1.29+size,v*s);ctx.arc(x*s*1.29,v*s,size,0,6.284)
}ctx.fill()}
}requestAnimationFrame(draw)
const data=[['Founder workspace','Website','Agencies lose days chasing missing files.','Give each client a single checklist for content, logos and approvals.','Measure time from invitation to complete brief.'],['Learning companion','App','Students lose study time switching between apps.','Connect a weekly study plan with focused work sessions.','Compare planned and completed sessions each week.'],['Local services platform','Website','Finding a reliable local professional takes too many calls.','Compare availability and request a booking in one place.','Track requests that turn into confirmed visits.']]
const poster=i=>'<div class="poster p'+i+'">'+data[i][0]+'</div>'
function filter(f){$('#filters').innerHTML=['All','Website','App'].map(x=>'<button class="'+(f===x?'on':'')+'">'+x+'</button>').join(' ');$('#projects').innerHTML=data.map(([n,g],i)=>f==='All'||f===g?'<button class="work" data-i="'+i+'">'+poster(i)+'<small>'+g+'　 /　 Explore concept ↗</small></button>':'').join('')}
filter('All')
$('#filters').onclick=e=>{if(e.target.tagName==='BUTTON')filter(e.target.textContent)}
$('#layout').onclick=e=>e.target.textContent=$('#projects').classList.toggle('list')?'Grid view ⠿':'List view ☰'
$('#projects').onclick=e=>{let a=e.target.closest('button');if(!a)return;let i=a.dataset.i,x=data[i];openPanel(poster(i)+'<p>Brief — '+x[2]+'</p><p>Approach — '+x[3]+'</p><p>Success measure — '+x[4]+'</p><button id="next">Next project →</button>');$('#next').onclick=()=>{D.close();setTimeout(()=>{filter('All');document.querySelectorAll('.work')[(+i+1)%3].click()},100)}}
const agents=[['Project lead','Breaks your brief into tasks and asks you to approve the scope.'],['Research','Compares alternatives and records sources for market claims.'],['Business strategy','Turns assumptions into pricing tests and interview questions.'],['Design','Maps the core user journey and designs the screens.'],['Development','Creates project files and runs builds in isolation.'],['Quality assurance','Checks the main user journey and lists reproducible failures.'],['Deployment','Prepares the release for your approval.'],['Growth','Plans launch experiments and tracks customer feedback.']]
$('#agents').innerHTML=agents.map(([a,b])=>'<details><summary>'+a+'</summary><p>'+b+'</p></details>').join('')
function cards(id,items){$(id).innerHTML=items.map(([a,b])=>'<article><h3>'+a+'</h3><p>'+b+'</p></article>').join('')}
cards('#steps',[['Discover','Identify one group of customers and the problem they keep running into.'],['Validate','Interview real buyers and test an offer before committing to a build.'],['Build','Design one complete workflow and test it in a private preview.'],['Launch','Review test results, approve the release and collect feedback.']])
cards('#plans',[['Explorer','Use the offline templates to scope a pilot.'],['Founder','Connect AI models, research an idea and export a tracker app.'],['Founder test plan','Try a sandbox subscription with a higher daily AI run limit when billing is enabled.']])
let posts=[['Research','Ask about last Tuesday','Start with a recent incident','Ask a founder to walk through the last time a client missed a deadline. What file was missing? Who sent the reminder? How much work had to move?','Look for a workaround','Ask to see the spreadsheet or message they use today. A repeated workaround gives you a concrete starting point for a prototype.'],['Building','The smallest useful demo','Choose a finish line','For ClientFlow, start with a designer requesting a logo. End when the designer can open the uploaded file.','Break the flow','Try an expired link, an empty file and a second account. Record each result before adding another feature.']]
function journal(){let f=$('#topic').value;$('#posts').innerHTML=posts.map(([g,n],i)=>f==='All topics'||f===g?'<button class="work" data-i="'+i+'"><h3>'+n+' ↗</h3></button>　':'').join('')}
journal();$('#topic').onchange=journal
$('#posts').onclick=e=>{let b=e.target.closest('button');if(b)location.hash='article-'+b.dataset.i}
function route(){let m=location.hash.match(/^#article-([01])$/);if(m){let [,a,b,c,d,e]=posts[m[1]];openPanel('<h2>'+a+'</h2>Yuktam editorial · 1 min read<p>'+b+' / '+d+'</p><h3>'+b+'</h3><p>'+c+'</p><h3>'+d+'</h3><p>'+e+'</p><button id="share">Share article</button>');$('#share').onclick=async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent='Link copied'}catch{prompt('Copy link',location.href)}}}else if(D.open)D.close()}
D.addEventListener('close',()=>{if(location.hash.startsWith('#article'))history.replaceState(null,'','#journal')})
onhashchange=route;route()
$('form').onsubmit=e=>{e.preventDefault();let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['YUKTAM / Startup brief\n\n'+Array.from(new FormData(e.target),x=>x.join(': ')).join('\n')+'\n\nNext step: Interview three potential customers about their latest experience.']));a.download='Yuktam-brief.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
if(!low){let observer=new IntersectionObserver(entries=>entries.forEach(x=>{if(x.isIntersecting){x.target.animate([{opacity:0,transform:'translateY(28px)'},{opacity:1,transform:'none'}],{duration:600});observer.unobserve(x.target)}}));document.querySelectorAll('section h2').forEach(x=>observer.observe(x))}
function mosaic(w,h,t){
ctx.save();ctx.translate(-w/2,-h/2);ctx.scale(w/600,h/340)
for(let j=0;j<6;j++)for(let i=0;i<6;i++){
let n=j*6+i,x=i*100,y=j*68-((t*4+(i%2)*24)%68),light=(n*17%23)<12
ctx.save();ctx.translate(x,y);ctx.fillStyle=light?'#f4f2e9':'#222323';ctx.fillRect(1,1,98,66)
ctx.fillStyle=light?'#161616':'#eee';ctx.fillRect(6,7,18,3);ctx.fillRect(77,7,15,3)
let accent=['#ff5300','#5695fc','#cfb297','#b0d4a1','#e4e4e1'][n%5]
if(n%4===0){ctx.font='bold 16px Arial';ctx.fillText(['Build.','Ideas.','Launch.'][j%3],6,35);ctx.fillStyle=accent;ctx.fillRect(7,45,35,9)}
else if(n%4===1){ctx.fillRect(9,17,82,42);ctx.fillStyle=accent;for(let b=0;b<9;b++)ctx.fillRect(13+b*8,55,6,-18-12*Math.sin(t+b*.8+n))}
else if(n%4===2){for(let l=0;l<3;l++){ctx.fillRect(6+l*30,17,27,39);ctx.fillStyle=accent;ctx.beginPath();ctx.arc(19+l*30,32,9,0,7);ctx.fill();ctx.fillStyle=light?'#222':'#eee'}}
else{ctx.fillRect(14,15,71,44);ctx.translate(50,37);ctx.rotate(t*.6+n);ctx.fillStyle=accent;for(let a=0;a<9;a++){ctx.rotate(.7);ctx.fillRect(-3,0,6,20)}}
ctx.restore()}ctx.restore()}
const stages=[['Discover and validate','Research the market, compare competitors and define the first customer.','Research · Business strategy · Product planning'],['Design the product','Turn the customer problem into a clear product brief and interface.','Brand identity · UI design · Requirements'],['Build and test','Develop a working flow and check the result against the brief.','Development · Functional tests · Bug review'],['Prepare to launch','Review deployment choices and plan your first customer conversations.','Deployment · Marketing · Growth']]
function stageView(i){let [a,b,c]=stages[i];$('#tabpanel').innerHTML='<i>0'+(i+1)+' / 04　 Planned capability</i><h3>'+a+'</h3><p>'+b+'</p><br>'+c;document.querySelectorAll('#tabs button').forEach((e,j)=>e.classList.toggle('on',i===j))}
stages.forEach(([a],i)=>{let el=document.createElement('button');el.textContent=a;el.onclick=()=>stageView(i);$('#tabs').append(el)});stageView(0)
document.querySelectorAll('#plans article').forEach(a=>a.append($('.buttons a').cloneNode(true)))
$('#answers').innerHTML=[['What is YUKTAM?','A founder workspace where AI agents share a brief to help founders research, design and build digital products.'],['Can I use it today?','Open Founder and try the local workflow or connect a model.'],['Do I need to code?','The workflow is designed for founders who want to review product decisions in plain language.'],['What can I build?','We’re exploring websites, apps and online services. The concepts above illustrate potential use cases.'],['How do agents collaborate?','The workflow shares research, feature choices and pricing across roles. The developer tool builds small tracker prototypes after your approval.'],['Who is it for?','Solo founders, indie developers, students and small teams.'],['How much will it cost?','Offline tools run locally. Optional model and search providers may charge for usage. Billing is in test mode.'],['Does it guarantee success?','No. Testing demand with real customers remains essential.']].map(([q,a],i)=>'<details '+(i?'':'open')+'><summary>'+q+'</summary><p>'+a+'</p></details>').join('')
let paused=low,dirty=true,angle=0,tilt=0,drag=null,clock=0,stamp=0,hoverX=0,hoverY=0
const pause=$('#pause')
function pauseUI(){pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Resume motion':'Pause motion')}
pauseUI()
pause.onclick=()=>{paused=!paused;pauseUI();dirty=true}
c.onpointerdown=e=>{if(reel)return;drag=[e.clientX,e.clientY,angle,tilt];c.setPointerCapture(e.pointerId)}
c.onpointermove=e=>{if(reel)return;if(drag){angle=drag[2]+(e.clientX-drag[0])*.012;tilt=drag[3]+(e.clientY-drag[1])*.012}else{hoverX=e.offsetX/c.clientWidth-.5;hoverY=e.offsetY/c.clientHeight-.5}dirty=true}
c.onpointerup=c.onpointercancel=()=>drag=null
c.onpointerleave=()=>{hoverX=hoverY=0;dirty=true}
c.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();angle+=e.key==='ArrowRight'?.23:e.key==='ArrowLeft'?-.23:0;tilt+=e.key==='ArrowUp'?-.23:e.key==='ArrowDown'?.23:0;dirty=true}}
window.addEventListener('resize',()=>dirty=true)
const TAU=Math.PI*2
function sculpt(w,h,now){
dirty=false
if(!paused&&!drag)clock+=Math.min(45,now-stamp)*.00033
stamp=now
let scroll=low?0:Math.min(1,scrollY/innerHeight),a=clock+angle+hoverX*.55+scroll*2,b=.38+tilt+hoverY*.6+Math.sin(clock)*.22
let co=Math.cos(a),si=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),scale=Math.min(w/7.9,h/5.5),points=[]
ctx.translate(0,-h*.047)
for(let i=0;i<440;i++){
let u=i*TAU/440,x=Math.sin(u)+2*Math.sin(2*u),y=Math.cos(u)-2*Math.cos(2*u),z=-Math.sin(3*u),X=x*co-y*si,Y=x*si+y*co,Z=Y*sb+z*cb,f=scale*8/(10-Z)
points.push([X*f*1.38,(Y*cb-z*sb)*f*.82,Z,f*.65,u])
}
points.sort((x,y)=>x[2]-y[2])
for(let [x,y,z,r,u] of points){
let hot=Math.sin(u*3-clock*1.7)>.63,glow=ctx.createLinearGradient(x-r*.7,y-r*.7,x+r*.7,y+r*.7)
let colors=hot?['#4f1100','#ff5000','#ffb27b','#ff620d','#a82900','#ff5306','#581600']:['#252324','#968e87','#fffdf6','#8e8b89','#201f22','#dad8d2','#3b3837']
colors.forEach((v,i)=>glow.addColorStop([0,.14,.28,.45,.69,.92,1][i],v))
ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.strokeStyle='rgba(0,0,0,.46)';ctx.lineWidth=.85;ctx.stroke()
}
}
if(!low){
addEventListener('scroll',()=>{let f=Math.min(1,scrollY/innerHeight);$('#stage').style.setProperty('--zoom',1+f*.44);dirty=true},{passive:true})
$('#projects').onpointermove=e=>{let p=e.target.closest('.poster');if(!p)return;let r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;p.style.cssText='--rx:'+((.5-y)*14)+'deg;--ry:'+((x-.5)*16)+'deg;--mx:'+x*100+'%;--my:'+y*100+'%';p.onpointerleave=()=>p.style.cssText=''}
$('#tabs').addEventListener('click',()=>$('#tabpanel').animate([{opacity:.2,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:360}))
}
