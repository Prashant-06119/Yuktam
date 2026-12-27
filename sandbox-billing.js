'use strict'
// The public Vercel deployment never accepts a live payment credential.
const {createHmac,timingSafeEqual,randomUUID}=require('node:crypto')
const {request,fail}=require('./cloud')
function sandbox(env,rest){
  const {RAZORPAY_KEY_ID:key,RAZORPAY_KEY_SECRET:secret,RAZORPAY_PLAN_ID:plan,RAZORPAY_WEBHOOK_SECRET:wh}=env
  const enabled=!!(env.BETA_EMAILS?.trim()&&env.BILLING_MODE==='test'&&key?.startsWith('rzp_test_')&&secret&&wh&&/^plan_[a-zA-Z0-9]+$/.test(plan))
  const table='yuktam_test_plans'
  const lookup=async where=>(await rest(table+'?'+where+'&limit=1'))[0]
  const get=owner=>lookup('owner=eq.'+owner)
  async function account(owner,used){
    const p=enabled?await get(owner):null
    const paid=p?.state==='active'&&p.until_ts>Date.now()/1000
    return {enabled,used,paid,live:false,state:p?.state||'none',link:p?.state==='created'?p.link:null,limit:paid?30:3}
  }
  async function change(owner,action,expected){
    if(!enabled)fail('Test checkout unavailable.',403)
    const p=await get(owner)
    if(expected&&p?.sub!==expected)return
    const where=rev=>table+'?owner=eq.'+owner+'&rev=eq.'+rev
    const create=action==='subscribe'&&(!p||['expired','cancelled','completed'].includes(p.state))
    const cancel=action==='cancel'
    let rev=p?.rev
    if(create){
      const reservation={owner,rev:randomUUID(),state:'reconcile',sub:null,until_ts:0,link:null}
      // A lost provider response leaves a durable reconciliation marker.
      const result=p?await rest(where(rev),'PATCH',reservation):await rest(table,'POST',reservation)
      if(!result.length)fail('Subscription changed. Please refresh.',409)
      rev=reservation.rev
    }else if(!p?.sub||!/^sub_[a-zA-Z0-9]+$/.test(p.sub))fail('Check test checkout in the operator dashboard.',409)
    const url='https://api.razorpay.com/v1/subscriptions'+(create?'':'/'+p.sub+(cancel?'/cancel':''))
    const data=create?{plan_id:plan,total_count:12,quantity:1,customer_notify:0,notes:{yuktam_owner:owner}}:cancel?{cancel_at_cycle_end:0}:undefined
    const sub=await request(url,data?'POST':'GET',{Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64')},data)
    if(!/^sub_[a-zA-Z0-9]+$/.test(sub.id)||sub.plan_id!==plan||!create&&sub.id!==p.sub||typeof sub.status!=='string')fail('Invalid test checkout response.',502)
    const link=/^https:\/\/(?:rzp\.io|rzp\.in|(?:[a-z]+\.)?razorpay\.com)\//.test(sub.short_url)?sub.short_url:null
    const row={rev:randomUUID(),state:sub.status,sub:sub.id,until_ts:sub.paid_count>0?Number(sub.current_end)||0:0,link}
    if(!(await rest(where(rev),'PATCH',row)).length)fail('Subscription changed. Please refresh.',409)
  }
  async function webhook(req){
    const sig=req.headers['x-razorpay-signature']
    if(!enabled||!/^([a-f0-9]{64})$/i.test(sig))fail('Invalid signature.',401)
    let size=0
    const chunks=[]
    for await(const b of req){size+=b.length;if(size>262144)fail('Request too large.',413);chunks.push(b)}
    const raw=Buffer.concat(chunks)
    if(!timingSafeEqual(createHmac('sha256',wh).update(raw).digest(),Buffer.from(sig,'hex')))fail('Invalid signature.',401)
    const id=JSON.parse(raw).payload?.subscription?.entity?.id
    if(!/^sub_[a-zA-Z0-9]+$/.test(id))return {ignored:true}
    const p=await lookup('sub=eq.'+id)
    // Replays refresh authoritative provider status. They cannot add credits.
    if(p)await change(p.owner,'refresh',id)
    return {ok:true}
  }
  return {enabled,change,account,webhook}
}
module.exports=sandbox
