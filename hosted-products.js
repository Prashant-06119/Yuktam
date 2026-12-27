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
function metadata(p,metrics){return p?{id:p.id,active:p.active,created_at:p.created_at,...metrics}:null}
function service(rest){
  const catalog='yuktam_products'
  async function own(owner,id){
    return (await rest(catalog+'?owner=eq.'+owner+'&run_id=eq.'+id+'&select=id,active,created_at&limit=1'))[0]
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
    const p=(await rest(catalog+'?id=eq.'+id+'&active=eq.true&select=id,spec&limit=1'))[0]
    if(!p||!safeId(p.id))fail('Product unavailable or paused.',404)
    return {id:p.id,spec:V.validate(p.spec)}
  }
  async function read(p,user){
    const x=(await rest('yuktam_product_data?app_id=eq.'+p.id+'&user_id=eq.'+user+'&select=rev,records&limit=1'))[0]
    return x?{rev:x.rev,rows:x.records}:{rev:null,rows:empty(p.spec)}
  }
  async function change(p,user,body){
    if(body.rev!==null&&!safeId(body.rev)||!Number.isInteger(body.collection)||body.collection<0||body.collection>=p.spec.collections.length||!['add','edit','delete'].includes(body.op))fail('Check record details.')
    const current=await read(p,user)
    if(current.rev!==body.rev)fail('Records changed. Refresh the workspace before editing.',409)
    const i=body.collection,rows=current.rows[i]
    if(!Array.isArray(rows))fail('Workspace unavailable.',503)
    const id=body.op==='add'?randomUUID():body.id
    if(body.op!=='add'&&(!safeId(id)||!rows.some(r=>r.id===id)))fail('Record unavailable.',404)
    if(body.op==='add'&&rows.length>=maxRecords)fail('Pilot limit reached: 120 records per section.',409)
    let next
    try{next=V.mutate(p.spec.collections[i],rows,body.op,id,body.values)}catch(e){fail(e.message)}
    const all=current.rows.map((r,j)=>j===i?next:r),rev=randomUUID()
    if(Buffer.byteLength(JSON.stringify(all))>245000)fail('Workspace is full. Export and remove older records first.',409)
    if(await rest('rpc/yuktam_product_write','POST',{p_app:p.id,p_user:user,p_old:current.rev,p_new:rev,p_records:all})!==true)fail('Workspace changed or publishing paused. Reload before editing.',409)
    return {rev,rows:all}
  }
  async function feedback(p,user){
    return (await rest('yuktam_product_feedback?app_id=eq.'+p.id+'&user_id=eq.'+user+'&select=rating,note&limit=1'))[0]||null
  }
  async function share(p,user,b){
    if(b.consent!==true||!Number.isInteger(b.rating)||b.rating<1||b.rating>5||typeof b.note!=='string'||b.note.length>400)fail('Choose a rating and consent to share feedback.')
    if(await rest('rpc/yuktam_share_feedback','POST',{p_app:p.id,p_user:user,p_rating:b.rating,p_note:b.note.trim()})!==true)fail('Product is paused.',409)
    return feedback(p,user)
  }
  async function founderFeedback(owner,id){
    const p=await own(owner,id)
    if(!p)fail('Publish a product before collecting feedback.',404)
    const rows=await rest('yuktam_product_feedback?app_id=eq.'+p.id+'&select=rating,note,updated_at&order=updated_at.desc&limit=50')
    return rows.map(r=>({rating:r.rating,note:r.note,updated_at:r.updated_at}))
  }
  return {publish,pause,status,own,product,read,change,feedback,share,founderFeedback}
}
module.exports={service,snapshot}
