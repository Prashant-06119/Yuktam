'use strict'
/* Yuktam 12-role procedural particle renderer. WebGL is preferred; the canvas
   fallback keeps the same controls and no external animation dependencies. */
;(()=>{
const COUNT=3600, TAU=2*Math.PI, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const rand=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const dist=(x,y,a,b,c,d)=>{const dx=c-a,dy=d-b,t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1));return Math.hypot(x-a-dx*t,y-b-dy*t)}
const seg=(x,y,a,b,c,d,w=.10)=>dist(x,y,a,b,c,d)<w
const path=(x,y,pts,w=.10)=>pts.slice(1).some((p,i)=>seg(x,y,...pts[i],...p,w))
const ring=(x,y,r,cx=0,cy=0,w=.10)=>Math.abs(Math.hypot(x-cx,y-cy)-r)<w
const disk=(x,y,cx,cy,r)=>Math.hypot(x-cx,y-cy)<r
const rect=(x,y,x0,y0,x1,y1)=>x>=x0&&x<=x1&&y>=y0&&y<=y1
const poly=(x,y,pts)=>{let v=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
 const [a,b]=pts[i],[c,d]=pts[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)v=!v
}return v}
const hex=[[0,-.96],[.83,-.48],[.83,.48],[0,.96],[-.83,.48],[-.83,-.48],[0,-.96]]
const shield=[[0,-.94],[.78,-.61],[.67,.24],[.43,.60],[0,.94],[-.43,.60],[-.67,.24],[-.78,-.61],[0,-.94]]
const forms=[
 // Compass: the central decision core and six oriented spokes.
 (x,y)=>ring(x,y,.79,0,0,.105)||disk(x,y,0,0,.23)||Array.from({length:6},(_,i)=>seg(x,y,0,0,.70*Math.cos(i*TAU/6),.70*Math.sin(i*TAU/6),.083)).some(Boolean),
 // Research: solid magnifying glass, lens and information highlight.
 (x,y)=>ring(x,y,.52,-.17,-.19,.12)||seg(x,y,.23,.21,.76,.75,.13)||disk(x,y,-.17,-.19,.12),
 // Competitors: two interlocked rounded rings and link.
 (x,y)=>ring(x,y,.45,-.42,0,.11)||ring(x,y,.45,.42,0,.11)||seg(x,y,-.45,0,.45,0,.09),
 // Strategy: three filled bars and upward line.
 (x,y)=>rect(x,y,-.87,.27,-.54,.81)||rect(x,y,-.33,-.08,0,.81)||rect(x,y,.22,-.49,.55,.81)||path(x,y,[[-.85,-.05],[-.42,-.42],[-.1,-.30],[.73,-.85]],.085)||path(x,y,[[.33,-.85],[.73,-.85],[.73,-.47]],.085),
 // Product: isometric box, with separated faces.
 (x,y)=>path(x,y,hex,.095)||path(x,y,[[-.83,-.48],[0,0],[.83,-.48]],.095)||seg(x,y,0,0,0,.96,.10)||seg(x,y,-.41,-.72,.41,-.24,.085),
 // Design: rounded browser/window and layout blocks.
 (x,y)=>((rect(x,y,-.82,-.68,.82,.68)&&!rect(x,y,-.68,-.53,.68,.53)))||rect(x,y,-.82,-.52,.82,-.36)||rect(x,y,-.56,-.20,-.10,.42)||rect(x,y,.04,-.20,.54,-.04)||rect(x,y,.04,.10,.54,.40),
 // Engineering: code chevrons rendered as thick extruded glyphs.
 (x,y)=>path(x,y,[[-.25,-.67],[-.86,0],[-.25,.67]],.12)||path(x,y,[[.25,-.67],[.86,0],[.25,.67]],.12)||seg(x,y,.14,-.76,-.14,.76,.105),
 // QA: a substantial check mark and outer inspection ring.
 (x,y)=>ring(x,y,.79,0,0,.10)||path(x,y,[[-.48,-.02],[-.13,.34],[.52,-.39]],.13),
 // Security: beveled shield outline and inner lock.
 (x,y)=>path(x,y,shield,.115)||ring(x,y,.18,0,-.13,.081)||rect(x,y,-.22,.02,.22,.37),
 // DevOps: continuous two-loop deployment path.
 (x,y)=>{let d=Infinity;for(let i=0;i<52;i++){const a=i*TAU/52,b=(i+1)*TAU/52;d=Math.min(d,dist(x,y,.84*Math.sin(a),.92*Math.sin(a)*Math.cos(a),.84*Math.sin(b),.92*Math.sin(b)*Math.cos(b)))}return d<.115},
 // Marketing: megaphone body and three signal arcs.
 (x,y)=>poly(x,y,[[-.86,-.21],[-.35,-.21],[.31,-.65],[.31,.66],[-.35,.21],[-.86,.21]])||path(x,y,[[-.62,.18],[-.37,.73],[-.10,.73],[-.25,.20]],.095)||([.42,.66,.89].some(r=>x>.36&&Math.abs(Math.hypot(x-.22,y)-r)<.054&&Math.abs(y)<r*.64)),
 // Growth: rising line, arrow head and baseline.
 (x,y)=>path(x,y,[[-.83,.59],[-.43,.05],[-.09,.28],[.78,-.79]],.11)||path(x,y,[[.32,-.79],[.78,-.79],[.78,-.34]],.11)||path(x,y,[[-.86,-.62],[-.86,.79],[.80,.79]],.065)
]
function geometry(index){
 const random=rand(7171+index*7919),form=forms[index],points=[]
 // A visible regular surface lattice, with actual depth rather than a fuzzy line.
 const step=.035
 for(let y=-1.01;y<=1.01;y+=step)for(let x=-1.01;x<=1.01;x+=step){
   if(!form(x,y))continue
   const edge=!form(x-step,y)||!form(x+step,y)||!form(x,y-step)||!form(x,y+step)
   const bevel=edge?.11:.185
   points.push([x,y,bevel],[x,y,-bevel])
   if(edge){points.push([x,y,-.065],[x,y,.015],[x,y,.080])}
 }
 // Stable vertical ordering makes the top-to-bottom transformation read clearly.
 points.sort((a,b)=>a[1]-b[1]||a[0]-b[0]||a[2]-b[2])
 const out=new Float32Array(COUNT*3)
 for(let i=0;i<COUNT;i++){
   const f=(i+.5)/COUNT*points.length,k=Math.min(points.length-1,Math.floor(f)),p=points[k]
   const j=points.length<COUNT?.010:0
   out[i*3]=p[0]+(random()-.5)*j;out[i*3+1]=p[1]+(random()-.5)*j;out[i*3+2]=p[2]+(random()-.5)*j
 }
 return out
}
const models=forms.map((_,i)=>geometry(i))
const seeds=new Float32Array(COUNT*3),random=rand(61807)
for(let i=0;i<seeds.length;i++)seeds[i]=random()
const vertex=`
attribute vec3 source;
attribute vec3 destination;
attribute vec3 seed;
uniform float progress, time, hover, yaw, pitch, ratio, size, rippleAge, pointScale, reduced;
uniform vec2 pointer, rippleOrigin;
varying mediump float lightness, opacity, tone;
float smooth5(float x){x=clamp(x,0.,1.);return x*x*x*(10.+x*(-15.+6.*x));}
void main(){
  float delay=clamp((source.y+1.)*.5,0.,1.)*.27+seed.x*.08;
  float t=smooth5((progress-delay)/.65);
  vec3 point=mix(source,destination,t);
  float lift=sin(t*3.14159265);
  float spin=lift*(.78+seed.y*.65);
  point.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*point.xz;
  point+=normalize(point+vec3(.001))*lift*.16;
  point+=((seed-.5)*lift*.28)*pointScale;
  point.z+=sin(point.x*4.8-time*2.5)*.042*(1.-reduced);
  // Rotate the actual three-dimensional object, preserving point depth.
  point.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*point.xz;
  point.yz=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*point.yz;
  // Local repulsion, scattered sparks, and elastic return on pointer exit.
  float near=1.-smoothstep(.06,1.35,distance(point.xy,pointer));
  float spark=step(.87,seed.z);
  vec3 drift=normalize(seed-vec3(.49,.51,.53)+vec3(.004));
  point+=drift*hover*(.12+near*.26+spark*.57);
  point.z+=hover*(seed.x-.5)*.36;
  // A radial click wave travels across the surface and then decays.
  vec2 delta=point.xy-rippleOrigin;
  float radius=length(delta);
  float wave=(radius-rippleAge*1.85)/.12;
  float band=exp(-wave*wave);
  float impulse=band*exp(-rippleAge*1.8)*step(0.,rippleAge)*step(rippleAge,1.5);
  point.xy+=normalize(delta+vec2(.001))*impulse*.16;
  point.z+=impulse*.28;
  float perspective=3.3/(3.3-point.z);
  vec2 placed=point.xy*perspective*.79;
  gl_Position=vec4(placed.x*min(1.,1./ratio),-placed.y*min(1.,ratio),0.,1.);
  float depth=clamp(.62+point.z*.69,.32,1.);
  gl_PointSize=max(1.1,size*perspective*(.82+seed.y*.25)*(1.+spark*hover*.33));
  lightness=depth+impulse*.38;
  opacity=clamp(.56+depth*.30+impulse*.25-hover*spark*.15,0.,1.);
  tone=seed.x;
}
`
const fragment=`
precision mediump float;
varying mediump float lightness,opacity,tone;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float alpha=1.-smoothstep(.69,1.,d);
  vec3 gold=mix(vec3(.70,.47,.23),vec3(1.,.89,.65),clamp(lightness*.84+.12,0.,1.));
  vec3 ivory=vec3(1.,.98,.91);
  vec3 color=mix(gold,ivory,smoothstep(.68,.96,tone)*.75);
  gl_FragColor=vec4(color*(.82+lightness*.28),alpha*opacity);
}
`
function buildGL(canvas){
 let gl
 try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false})}catch{}
 if(!gl)return null
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Invalid shader');return s}
 try{
   const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment)
   gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Invalid program')
   gl.useProgram(program);gl.deleteShader(vs);gl.deleteShader(fs)
   const buffers={}
   for(const name of ['source','destination','seed']){
     const buffer=gl.createBuffer(),loc=gl.getAttribLocation(program,name)
     gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,name==='seed'?seeds:models[0],name==='seed'?gl.STATIC_DRAW:gl.DYNAMIC_DRAW)
     gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);buffers[name]=buffer
   }
   const u=Object.fromEntries(['progress','time','hover','yaw','pitch','ratio','size','rippleAge','pointScale','reduced','pointer','rippleOrigin'].map(n=>[n,gl.getUniformLocation(program,n)]))
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0)
   return {
     type:'webgl',
     models(a,b){for(const [name,data] of [['source',a],['destination',b]]){gl.bindBuffer(gl.ARRAY_BUFFER,buffers[name]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)}},
     draw(s){gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program)
       for(const n of ['progress','time','hover','yaw','pitch','ratio','size','rippleAge','pointScale','reduced']) gl.uniform1f(u[n],s[n])
       gl.uniform2f(u.pointer,...s.pointer);gl.uniform2f(u.rippleOrigin,...s.rippleOrigin);gl.drawArrays(gl.POINTS,0,COUNT)
     }
   }
 }catch(err){console.warn('Yuktam particle WebGL initialization failed; switching to Canvas 2D.',err.message);return null}
}
const smooth5=v=>{v=clamp(v);return v*v*v*(10+v*(-15+6*v))}
function build2D(canvas){
 const ctx=canvas.getContext('2d');if(!ctx)return null
 let a=models[0],b=a
 return {type:'canvas2d',models(x,y){a=x;b=y},draw(s){
   const w=canvas.width,h=canvas.height,scale=Math.min(w,h)*.395
   ctx.setTransform(1,0,0,1,w*.5,h*.5);ctx.clearRect(-w*.5,-h*.5,w,h)
   const co=Math.cos(s.yaw),si=Math.sin(s.yaw),cp=Math.cos(s.pitch),sp=Math.sin(s.pitch)
   for(let i=0;i<COUNT;i++){
     const j=i*3,r=seeds[j],v=seeds[j+1],zeta=seeds[j+2],t=smooth5((s.progress-clamp((a[j+1]+1)*.5)*.27-r*.08)/.65)
     let x=a[j]+(b[j]-a[j])*t,y=a[j+1]+(b[j+1]-a[j+1])*t,z=a[j+2]+(b[j+2]-a[j+2])*t
     const arc=Math.sin(t*Math.PI),angle=arc*(.78+v*.65),xx=x*Math.cos(angle)-z*Math.sin(angle);z=x*Math.sin(angle)+z*Math.cos(angle);x=xx
     x*=1+arc*.16;y*=1+arc*.16;z+=Math.sin(x*4.8-s.time*2.5)*.042*(1-s.reduced)
     const X=x*co-z*si,Z=x*si+z*co,Y=y*cp-Z*sp,D=y*sp+Z*cp
     x=X;y=Y;z=D
     const near=1-clamp(Math.hypot(x-s.pointer[0],y-s.pointer[1])/1.35),drift=s.hover*(.12+near*.26+(zeta>.87?.57:0))
     x+=(r-.5)*drift*2;y+=(v-.5)*drift*2;z+=(zeta-.5)*drift
     const dx=x-s.rippleOrigin[0],dy=y-s.rippleOrigin[1],rr=Math.hypot(dx,dy)||.001,imp=s.rippleAge<1.5?Math.exp(-(((rr-s.rippleAge*1.85)/.12)**2))*Math.exp(-s.rippleAge*1.8):0
     x+=dx/rr*imp*.16;y+=dy/rr*imp*.16;z+=imp*.28
     const perspective=3.3/(3.3-z),depth=clamp(.62+z*.69,.32,1)
     ctx.fillStyle=r>.80?'#fff9ec':r>.35?'#edcf93':'#c79c54';ctx.globalAlpha=clamp(.36+depth*.59+imp*.25)
     ctx.beginPath();ctx.arc(x*scale*perspective,y*scale*perspective,Math.max(.6,s.size*.46*perspective*(.82+v*.25)),0,TAU);ctx.fill()
   }
   ctx.globalAlpha=1
 }}
}
function create(canvas){
 const visual=canvas.closest('.dot-visual'),motion=matchMedia('(prefers-reduced-motion:reduce)')
 let engine=buildGL(canvas)
 if(!engine){
   // A failed WebGL context must be replaced before a 2D context can be created.
   const replacement=canvas.cloneNode(true);canvas.replaceWith(replacement);canvas=replacement;engine=build2D(canvas)
 }
 if(!engine)return {select(){},scroll(){},kick(){}}
 visual.dataset.renderer=engine.type
 canvas.setAttribute('aria-label','Interactive three-dimensional agent particles. Drag to rotate, click to ripple, or use arrow keys and Enter.');canvas.tabIndex=0;canvas.removeAttribute('aria-hidden')
 let from=models[0],to=models[0],active=0,pair='0:0',transition=1,start=0,manual=false
 let visible=false,raf=0,last=0,time=0,yaw=-.20,pitch=.13,velocity=0,hover=0,wantHover=0,pointer=[0,0],ripple=[0,0],rippleAge=9,drag=null
 engine.models(from,to)
 function kick(){if(visible&&!document.hidden&&!raf)raf=requestAnimationFrame(draw)}
 function snapshot(){
   if(transition>=1)return to
   const p=new Float32Array(from.length)
   for(let i=0;i<COUNT;i++){
     const j=i*3,t=smooth5((transition-clamp((from[j+1]+1)*.5)*.27-seeds[j]*.08)/.65)
     for(let k=0;k<3;k++)p[j+k]=from[j+k]+(to[j+k]-from[j+k])*t
   }return p
 }
 function select(i){
   i=clamp(i,0,11);if(i===active&&manual)return
   from=snapshot();to=models[i];active=i;pair='manual:'+i
   transition=motion.matches?1:0;start=performance.now();manual=true;engine.models(from,to);kick()
 }
 function scroll(progress){
   if(motion.matches){select(Math.round(progress));return}
   const i=clamp(Math.floor(progress),0,11),j=Math.min(11,i+1),key=i+':'+j
   if(key!==pair){from=models[i];to=models[j];engine.models(from,to);pair=key}
   active=Math.round(progress);transition=i===j?1:clamp((progress-i-.12)/.76);manual=false;kick()
 }
 function draw(now){
   raf=0;if(!visible||document.hidden)return
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
   const d=Math.min(devicePixelRatio||1,2),dt=last?Math.min(50,now-last):16;last=now
   const width=Math.round(w*d),height=Math.round(h*d);if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   const reduce=motion.matches
   if(!reduce){time+=dt*.001;rippleAge+=dt*.001;hover+=(wantHover-hover)*(1-Math.exp(-dt/155));if(!drag){yaw+=velocity*dt;velocity*=Math.pow(.94,dt/16)}}else{hover=0;rippleAge=9}
   if(manual&&transition<1)transition=reduce?1:clamp((now-start)/1050)
   engine.draw({progress:transition,time:reduce?0:time,hover:reduce?0:hover,yaw:yaw+(reduce?0:Math.sin(time*.45)*.12),pitch:pitch+(reduce?0:Math.cos(time*.48)*.055),ratio:w/h,size:Math.max(2.05,Math.min(4.3,Math.min(w,h)*.0073))*d,rippleAge,pointScale:1,reduced:reduce?1:0,pointer,rippleOrigin:ripple})
   if(!reduce||manual&&transition<1)kick()
 }
 const locate=e=>{const r=canvas.getBoundingClientRect(),s=Math.min(r.width,r.height)*.395;return [(e.clientX-r.left-r.width*.5)/s,(e.clientY-r.top-r.height*.5)/s]}
 const mouseMove=e=>{
   pointer=locate(e)
   if(drag&&drag.id===e.pointerId){
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     yaw+=dx*.011;pitch=clamp(pitch+dy*.009,-1.2,1.2);velocity=dx*.00028;drag.x=e.clientX;drag.y=e.clientY;drag.distance+=Math.hypot(dx,dy);wantHover=0
   }else if(e.pointerType!=='touch')wantHover=Math.hypot(...pointer)<1.45?1:0
   kick()
 }
 canvas.addEventListener('pointermove',mouseMove)
 canvas.addEventListener('pointerenter',e=>{pointer=locate(e);wantHover=e.pointerType==='touch'?0:1;kick()})
 canvas.addEventListener('pointerleave',()=>{wantHover=0;kick()})
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0};velocity=0;wantHover=0;canvas.setPointerCapture(e.pointerId);visual.classList.add('is-dragging');kick()})
 const pulse=pos=>{if(motion.matches)return;ripple=pos;rippleAge=0;visual.dataset.ripple='active';setTimeout(()=>delete visual.dataset.ripple,1500);kick()}
 function release(e,cancel=false){
   if(!drag){if(!cancel&&e.pointerType==='touch')pulse(locate(e));return}
   if(!cancel&&drag.distance<6)pulse(locate(e));drag=null;visual.classList.remove('is-dragging');wantHover=0;kick()
 }
 canvas.addEventListener('pointerup',e=>release(e));canvas.addEventListener('pointercancel',e=>release(e,true));canvas.addEventListener('lostpointercapture',e=>release(e,true))
 canvas.addEventListener('keydown',e=>{
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)){e.preventDefault()
     if(e.key==='Enter'||e.key===' ')pulse([0,0]);else{yaw+=e.key==='ArrowRight'?.24:e.key==='ArrowLeft'?-.24:0;pitch=clamp(pitch+(e.key==='ArrowDown'?.20:e.key==='ArrowUp'?-.20:0),-1.2,1.2)}kick()
   }
 })
 new ResizeObserver(kick).observe(canvas)
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;if(visible)kick();else{cancelAnimationFrame(raf);raf=0}}).observe(canvas)
 motion.addEventListener('change',()=>{if(motion.matches){hover=0;transition=1;rippleAge=9}kick()})
 document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else kick()})
 return {select,scroll,kick}
}
window.YuktamPointCloud={create}
})()
