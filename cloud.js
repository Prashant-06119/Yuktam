'use strict'
const { randomUUID,createHmac,timingSafeEqual }=require('node:crypto')
const safeId=s=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s)
function fail(message,status=400){throw Object.assign(Error(message),{publicMessage:message,status})}
async function request(url,method,headers,data){
  const response=await fetch(url,{method,headers:{...headers,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,redirect:'error',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Object.assign(Error('External service request failed'),{status:response.status})
  if(response.status===204)return {}
  let size=0
  const chunks=[]
  for await(const chunk of response.body||[]){
    size+=chunk.length
    if(size>16000000)throw Error('Cloud response too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')
}
function supabase(env){
  const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:pub,SUPABASE_SECRET_KEY:secret}=env
  const enabled=!!(url||pub||secret)
  const base=url?.replace(/\/$/,'')
  if(enabled&&(!pub||!secret||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)))throw Error('Complete all three Supabase settings or leave all three empty.')
  const auth=(path,data,token)=>request(base+'/auth/v1/'+path,'POST',{apikey:pub,...(token?{Authorization:'Bearer '+token}:{})},data)
  const rest=(path,method='GET',body)=>request(base+'/rest/v1/yuktam_runs'+path,method,
    {apikey:secret,...(secret?.startsWith('eyJ')?{Authorization:'Bearer '+secret}:{}),Prefer:'resolution=merge-duplicates,return=minimal'},body)
  const sessions=new Map()
  const sid=req=>req.headers.cookie?.match(/(?:^|; *)yk=([a-f0-9-]+)/)?.[1]
  function user(req){
    if(!enabled)return {id:'local'}
    const s=sessions.get(sid(req))
    if(s&&s.exp>Date.now())return s
    sessions.delete(sid(req))
  }
  async function login(action,data,req,res){
    if(!enabled)fail('Cloud account mode is off.')
    const attrs='; Path=/; HttpOnly; SameSite=Strict'+(env.PUBLIC_ORIGIN?'; Secure':'')
    const old=user(req)
    if(action==='logout'){
      sessions.delete(sid(req));res.setHeader('Set-Cookie','yk=; Max-Age=0'+attrs)
      if(old)await auth('logout?scope=local',null,old.access).catch(()=>{})
      return {ok:true}
    }
    if(!['signup','login'].includes(action)||!/^\S+@\S+\.\S+$/.test(data.email)||typeof data.password!=='string'||data.password.length<8||data.password.length>200)fail('Use a valid email and a password of 8–200 characters.')
    let result
    try{result=await auth(action==='signup'?'signup':'token?grant_type=password',{email:data.email.trim(),password:data.password})}
    catch{fail('Account request failed. Check your details, email confirmation and Supabase setup.',401)}
    if(!result.access_token&&action==='signup')return {confirm:true}
    if(!result.access_token||!safeId(result.user?.id))fail('Sign in failed.',401)
    const id=randomUUID(),ttl=Math.min(3600,Number(result.expires_in)||3600)
    for(const [key,s] of sessions)if(s.exp<=Date.now())sessions.delete(key)
    sessions.delete(sid(req))
    sessions.set(id,{id:result.user.id,email:result.user.email,access:result.access_token,exp:Date.now()+ttl*1000})
    res.setHeader('Set-Cookie','yk='+id+'; Max-Age='+ttl+attrs)
    return {ok:true}
  }
  return {enabled,user,login,
    async save(owner,r){
      if(!enabled)return
      await rest('?on_conflict=owner,id','POST',{owner,id:r.id,title:r.brief.idea.slice(0,100),created_at:new Date(r.created).toISOString(),body:{...r,sync:'synced'}})
    },
    async list(owner){
      if(!enabled)return []
      return (await rest('?owner=eq.'+owner+'&select=body&order=created_at.desc&limit=30')).map(row=>row.body)
    },
    async remove(owner,id){
      if(enabled&&safeId(id))await rest('?owner=eq.'+owner+'&id=eq.'+id,'DELETE')
    }}
}
function billing(env,db,auth){
  const {RAZORPAY_KEY_ID:key,RAZORPAY_KEY_SECRET:secret,RAZORPAY_WEBHOOK_SECRET:wh,RAZORPAY_PLAN_ID:plan}=env
  const enabled=!!(key||secret||wh||plan)
  const live=env.BILLING_MODE==='live'
  const price=Number(env.MONTHLY_PRICE_PAISE)
  if(live&&(!enabled||env.NODE_ENV!=='production'||!env.PUBLIC_ORIGIN||env.ENABLE_LIVE_BILLING!=='yes'||!Number.isSafeInteger(price)||price<100||!/^https:\/\/[^\s]+$/.test(env.BILLING_TERMS_URL||'')))throw Error('Live billing requires separate production settings, explicit activation, monthly price and terms.')
  if(enabled&&(!auth||!key?.startsWith(live?'rzp_live_':'rzp_test_')||!secret||!wh||!/^plan_[a-zA-Z0-9]+$/.test(plan)))throw Error('Billing requires Supabase, matching key pair, plan and webhook secret.')
  const headers={Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64')}
  async function checkPlan(){
    const data=await request('https://api.razorpay.com/v1/plans/'+plan,'GET',headers)
    if(data.id!==plan||data.period!=='monthly'||data.interval!==1||data.item?.currency!=='INR'||data.item?.amount!==price)fail('Billing configuration mismatch. Checkout is unavailable.',503)
  }
  db.exec('CREATE TABLE IF NOT EXISTS plans(owner TEXT PRIMARY KEY, sub TEXT UNIQUE, state TEXT, until_ts INTEGER, link TEXT);CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY);CREATE TABLE IF NOT EXISTS credits(owner TEXT,day TEXT,used INTEGER,PRIMARY KEY(owner,day))')
  db.exec('CREATE TABLE IF NOT EXISTS billing_mode(mode TEXT PRIMARY KEY)')
  if(enabled){
    const saved=db.prepare('SELECT mode FROM billing_mode').get()?.mode
    const kind=live?'live':'test'
    if(saved&&saved!==kind||!saved&&live&&db.prepare('SELECT owner FROM plans LIMIT 1').get())throw Error('Use separate databases for live and test billing.')
    db.prepare('INSERT OR IGNORE INTO billing_mode VALUES(?)').run(kind)
  }
  const get=owner=>db.prepare('SELECT * FROM plans WHERE owner=?').get(owner)
  const pay=(path,body)=>request('https://api.razorpay.com/v1/subscriptions'+path,body?'POST':'GET',{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64')},body)
  const day=()=>new Date().toISOString().slice(0,10)
  function account(owner){
    const p=get(owner)
    const paid=enabled&&p?.state==='active'&&p.until_ts>Date.now()/1000
    const limit=owner==='local'?null:(paid?30:3)
    const used=db.prepare('SELECT used FROM credits WHERE owner=? AND day=?').get(owner,day())?.used||0
    return {enabled,live,price:live?price:null,terms:live?env.BILLING_TERMS_URL:null,limit,used,paid:!!paid,state:p?.state||'none',link:enabled&&p?.state==='created'?p.link:null}
  }
  function reserve(owner){
    if(owner==='local')return
    const {limit,used}=account(owner)
    if(used>=limit)fail('Daily AI run allowance reached. Resets at midnight UTC.',429)
    db.prepare('INSERT INTO credits VALUES(?,?,1) ON CONFLICT(owner,day) DO UPDATE SET used=used+1').run(owner,day())
  }
  function store(owner,p){
    if(!/^sub_[a-zA-Z0-9]+$/.test(p.id)||p.plan_id!==plan||typeof p.status!=='string')fail('Invalid subscription response.',502)
    const link=/^https:\/\/(?:rzp\.io|rzp\.in|(?:[a-z]+\.)?razorpay\.com)\//.test(p.short_url)?p.short_url:null
    db.prepare('INSERT OR REPLACE INTO plans VALUES(?,?,?,?,?)').run(owner,p.id,p.status,p.paid_count>0?Number(p.current_end)||0:0,link)
  }
  const locks=new Set()
  async function change(owner,action){
    if(!enabled)fail('Checkout disabled.')
    if(locks.has(owner))fail('Billing operation in progress.',409)
    locks.add(owner)
    try{
      const p=get(owner)
      if(action==='subscribe'&&(!p||['expired','cancelled','completed'].includes(p.state))){
        if(live)await checkPlan()
        // Reserve before POST so a lost response never silently creates a duplicate.
        db.prepare("INSERT OR REPLACE INTO plans VALUES(?,NULL,'reconcile',0,NULL)").run(owner)
        const sub=await pay('',{plan_id:plan,total_count:12,quantity:1,customer_notify:0,notes:{yuktam_owner:owner}})
        store(owner,sub)
      }else if(p?.sub){
        if(action==='cancel'&&!['created','authenticated','active','pending','halted','paused'].includes(p.state))fail('Subscription is no longer cancellable.')
        const sub=await pay('/'+p.sub+(action==='cancel'?'/cancel':''),action==='cancel'?{cancel_at_cycle_end:0}:undefined)
        if(sub.id!==p.sub)fail('Unexpected subscription.',502)
        store(owner,sub)
      }else fail('Contact support to reconcile the previous checkout before retrying.',409)
      return account(owner)
    }finally{locks.delete(owner)}
  }
  async function webhook(raw,headers){
    const sig=headers['x-razorpay-signature']
    if(!enabled||!/^([a-f0-9]{64})$/i.test(sig)||!timingSafeEqual(createHmac('sha256',wh).update(raw).digest(),Buffer.from(sig,'hex')))fail('Invalid signature.',401)
    const id=headers['x-razorpay-event-id']||sig
    if(db.prepare('SELECT id FROM events WHERE id=?').get(id))return {duplicate:true}
    const sub=JSON.parse(raw).payload?.subscription?.entity
    if(!sub?.id)return {ignored:true}
    const p=db.prepare('SELECT owner FROM plans WHERE sub=?').get(sub.id)
    if(!p)return {ignored:true}
    await change(p.owner,'refresh')
    db.prepare('INSERT OR IGNORE INTO events VALUES(?)').run(id)
    return {ok:true}
  }
  return {account,reserve,change,webhook,price:live?price:null}
}
module.exports={supabase,billing,fail,safeId,request}
