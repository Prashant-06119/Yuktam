'use strict'
// Independent exported app only. Same-origin authenticated, validated product records API.
;(()=>{
 const base='/api/apps/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
 async function request(path,body){
  const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Founder':'founder-v1'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
  const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed.');return data
 }
 window.Yuktam=Object.freeze({schema:async()=>(await request('')).spec,records:()=>request('/records'),change:body=>request('/records',body),signIn:()=>location.assign('/workspace')})
})()
