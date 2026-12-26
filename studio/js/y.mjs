const {dict,slugs,cases,articles,journalSlugs,heading}=window.Y
const path=location.pathname.replace(/\/$/,'')||'/',index=['/studio','/projects','/journal'].indexOf(path)
const pageTitle=heading[index],seen=new WeakMap()
function adapt(n){
 if(!n.parentElement||n.parentElement.closest('script,style,noscript,svg'))return
 const orig=n.data,s=orig.trim()
 if(!s||seen.get(n)===orig)return
 let t=dict[s]
 if(s==='Studio'&&n.parentElement.closest('#pricing'))t='Studio'
 if(/^202[0-6]$/.test(s)&&n.parentElement.closest('#work,main a[href*="projects/"]'))t='Concept'
 if(index===2&&['Branding','Websites','Packaging'].includes(s))t={Branding:'Strategy',Websites:'Product',Packaging:'Research'}[s]
 if(index===2&&s==='Local')t='Strategy'
 if(index===2&&/^[A-Z][a-z]+ \d+, 2026$/.test(s))t='Founder notes';if(s==='@')t='·'
 if(t&&t!==s){seen.set(n,orig.replace(s,t));n.data=seen.get(n)}
}
function scan(root){
 if(root.nodeType===3)return adapt(root)
 if(root.nodeType!==1)return
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())adapt(w.currentNode)
 for(const a of [root,...root.querySelectorAll('a[href]')]){
 if(a.tagName!=='A')continue
 let h=a.getAttribute('href')||''
 if(a.closest('#pricing,#faq')||h.startsWith('mailto:')||h.includes('06WhD2x'))h='/founder'
 else if(dict[h])h=dict[h]
 if(h.startsWith('/')){a.removeAttribute('target');a.setAttribute('href',h)}
 const u=new URL(h,location.origin+'/'),key=decodeURIComponent(u.pathname.split('/').pop())
 let i=u.pathname.startsWith('/projects/')?slugs.indexOf(key):u.pathname.startsWith('/journal/')?journalSlugs.indexOf(key):-1
 if(i>=0){
 let isPost=u.pathname.startsWith('/journal/')
 a.querySelectorAll('img').forEach(img=>{img.removeAttribute('srcset');img.src='/media/'+(i+(isPost?11:0))+'.jpg';img.alt=isPost?articles[i][0]:cases[i][0]})
 }
 }
}
scan(document.body)
new MutationObserver(ms=>{for(let m of ms)if(m.type==='characterData')adapt(m.target);else for(let n of m.addedNodes)scan(n)}).observe(document.body,{childList:true,subtree:true,characterData:true})
document.title=pageTitle
new MutationObserver(()=>{if(document.title!==pageTitle)document.title=pageTitle}).observe(document.head,{childList:true,subtree:true,characterData:true})

