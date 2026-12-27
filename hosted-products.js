'use strict'
const {randomUUID}=require('node:crypto')
const {fail,safeId}=require('./cloud')
const V=require('./venture')
const maxRecords=120
const empty=spec=>spec.collections.map(()=>[])
// Never publish the original idea, source notes, agent outputs or private launch plan.
function snapshot(venture){
  const spec=V.validate(venture)
  return {...spec,launch:Object.fromEntries(Object.keys(spec.launch).map(k=>[k,'Private founder information']))}
}
function metadata(p,metrics){return p?{id:p.id,active:p.active,created_at:p.created_at,offer:p.offer||null,canRollback:!!p.previous_copy,...metrics}:null}
function service(rest){
  const catalog='yuktam_products'
  async function own(owner,id){
    return (await rest(catalog+'?owner=eq.'+owner+'&run_id=eq.'+id+'&select=id,active,created_at,offer,previous_copy&limit=1'))[0]
  }
  async function status(owner,id){
    const p=await own(owner,id)
    if(!p)return null
    const metrics=await rest('rpc/yuktam_product_metrics','POST',{p_owner:owner,p_app:p.id})
    return metadata(p,metrics)
  }
  async function publish(owner,r){
    if(r.mode==='Offline'||r.status!=='complete'||!r.venture)fail('Finish a cloud product build before publishing.',409)
    const spec=snapshot(r.venture)
    try{require('./venture-service').releaseChecks(spec,r.id)}catch{fail('Product failed release validation. Keep it private until repaired.',409)}
    const id=await rest('rpc/yuktam_publish','POST',{p_owner:owner,p_run:r.id,p_id:randomUUID(),p_spec:spec})
    if(!safeId(id))fail('Publishing requires a completed product and an available hosting slot (maximum 3).',409)
    return await status(owner,r.id)
  }
  async function pause(owner,id){
    const p=await own(owner,id)
    if(!p)fail('Product not published.',404)
    await rest(catalog+'?owner=eq.'+owner+'&run_id=eq.'+id,'PATCH',{active:false})
    return status(owner,id)
  }
  async function product(id){
    if(!safeId(id))fail('Product unavailable.',404)
    const p=(await rest(catalog+'?id=eq.'+id+'&active=eq.true&select=id,spec,offer&limit=1'))[0]
    if(!p||!safeId(p.id))fail('Product unavailable or paused.',404)
    return {id:p.id,spec:V.validate(p.spec),offer:p.offer||null}
  }
  async function read(p,user){
    const x=(await rest('yuktam_product_data?app_id=eq.'+p.id+'&user_id=eq.'+user+'&select=rev,records&limit=1'))[0]
    return x?{rev:x.rev,rows:x.records}:{rev:null,rows:empty(p.spec)}
  }
  async function change(p,user,body){
    if(body.rev!==null&&!safeId(body.rev)||!Number.isInteger(body.collection)||body.collection<0||body.collection>=p.spec.collections.length||!['add','edit','delete','import'].includes(body.op))fail('Check record details.')
    const current=await read(p,user)
    if(current.rev!==body.rev)fail('Records changed. Refresh the workspace before editing.',409)
    const i=body.collection,rows=current.rows[i]
    if(!Array.isArray(rows))fail('Workspace unavailable.',503)
    const id=body.op==='add'?randomUUID():body.id
    if(!['add','import'].includes(body.op)&&(!safeId(id)||!rows.some(r=>r.id===id)))fail('Record unavailable.',404)
    if(body.op==='add'&&rows.length>=maxRecords)fail('Pilot limit reached: 120 records per section.',409)
    let all,imported
    try{if(body.op==='import'){imported=V.importRows(p.spec,current.rows,i,body.values,randomUUID,maxRecords);all=imported.rows}else all=V.applyChange(p.spec,current.rows,i,body.op,id,body.values,randomUUID,maxRecords)}catch(e){fail(e.message)}
    const rev=randomUUID()
    if(Buffer.byteLength(JSON.stringify(all))>245000)fail('Workspace is full. Export and remove older records first.',409)
    if(await rest('rpc/yuktam_product_write','POST',{p_app:p.id,p_user:user,p_old:current.rev,p_new:rev,p_records:all})!==true)fail('Workspace changed or publishing paused. Reload before editing.',409)
    return {rev,rows:all,...(imported?{added:imported.added,skipped:imported.skipped}:{})}
  }
  async function feedback(p,user){
    return (await rest('yuktam_product_feedback?app_id=eq.'+p.id+'&user_id=eq.'+user+'&select=rating,note&limit=1'))[0]||null
  }
  async function share(p,user,b){
    if(b.consent!==true||!Number.isInteger(b.rating)||b.rating<1||b.rating>5||typeof b.note!=='string'||b.note.length>400)fail('Choose a rating and consent to share feedback.')
    if(await rest('rpc/yuktam_share_feedback_v2','POST',{p_app:p.id,p_user:user,p_rating:b.rating,p_note:b.note.trim(),p_ai:b.aiConsent===true})!==true)fail('Product is paused.',409)
    return feedback(p,user)
  }
  async function founderFeedback(owner,id){
    const p=await own(owner,id)
    if(!p)fail('Publish a product before collecting feedback.',404)
    const rows=await rest('yuktam_product_feedback?app_id=eq.'+p.id+'&select=rating,note,updated_at&order=updated_at.desc&limit=50')
    return rows.map(r=>({rating:r.rating,note:r.note,updated_at:r.updated_at}))
  }
  async function growthMaterial(owner,id,cursor=0){
    const p=await own(owner,id)
    if(!p?.active)return []
    const rows=await rest('yuktam_product_feedback?app_id=eq.'+p.id+'&ai_consent=eq.true&updated_at=gt.'+encodeURIComponent(new Date(cursor).toISOString())+'&select=rating,note,updated_at&order=updated_at.asc&limit=20')
    return rows.map(x=>({rating:x.rating,note:x.note,updated_at:x.updated_at}))
  }
  async function offer(owner,id,body){
    const p=await own(owner,id)
    if(!p)fail('Publish before setting a payment link.',409)
    let value=null
    if(body.remove!==true){
      const label=typeof body.label==='string'?body.label.trim():'',link=typeof body.link==='string'?body.link.trim():''
      let url
      try{url=new URL(link)}catch{fail('Use a valid checkout link.')}
      if(!label||label.length>80||link.length>400||url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!['buy.stripe.com','rzp.io','rzp.in'].includes(url.hostname)||url.pathname==='/'||url.search)fail('Use an official Stripe or Razorpay checkout link with a short price label.')
      value={label,link:url.href}
    }
    await rest(catalog+'?owner=eq.'+owner+'&run_id=eq.'+id,'PATCH',{offer:value})
    return status(owner,id)
  }
  return {publish,pause,status,own,product,read,change,feedback,share,founderFeedback,growthMaterial,offer}
}
module.exports={service,snapshot}
