/* Versioned product drafts are data, not executable AI code. */
const StudioCore=(()=>{
  const V=typeof module!=='undefined'?require('../../venture'):Venture
  const plain=(x,max,optional=false)=>{
    if(typeof x!=='string'||x.length>max||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x)||(!optional&&!x.trim()))throw Error('Check the text length and use plain text.')
    return x.trim()
  }
  const gates=[
    ['interviews','Interviewed potential customers'],
    ['demand','Recorded evidence of demand'],
    ['pricing','Tested pricing assumptions'],
    ['workflow','Manually tested core workflow'],
    ['mobile','Checked mobile accessibility'],
    ['privacy','Reviewed privacy and customer data handling'],
    ['security','Reviewed authentication and security'],
    ['operations','Reviewed hosting, costs and recovery']
  ]
  function memory(raw={}){
    const m={notes:plain(raw.notes??'',3000,true),hypothesis:plain(raw.hypothesis??'',500,true),result:plain(raw.result??'',500,true)}
    for(const key of ['customers','monthlyPrice','monthlyCosts','visitors','signups']){
      const n=raw[key]??0
      if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1e9||(['customers','visitors','signups'].includes(key)&&!Number.isInteger(n)))throw Error('Check the business metrics.')
      m[key]=n
    }
    if(m.signups>m.visitors)throw Error('Signups cannot exceed visitors.')
    m.gates=Object.fromEntries(gates.map(([k])=>[k,raw.gates?.[k]===true]))
    const experiments=raw.experiments??[]
    if(!Array.isArray(experiments)||experiments.length>12)throw Error('Keep up to 12 experiments.')
    m.experiments=experiments.map(x=>{
      if(!x||!['planned','running','validated','rejected','inconclusive'].includes(x.status)||typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date)throw Error('Check experiment details.')
      const result=plain(x.result??'',500,true)
      if(['validated','rejected','inconclusive'].includes(x.status)&&!result)throw Error('Record an observed result before completing an experiment.')
      return {date:x.date,hypothesis:plain(x.hypothesis,250),metric:plain(x.metric,180),status:x.status,result}
    })
    return m
  }
  function economics(raw){
    const m=memory(raw),mrr=m.customers*m.monthlyPrice
    return {mrr,net:mrr-m.monthlyCosts,conversion:m.visitors?100*m.signups/m.visitors:null,breakEven:m.monthlyPrice?Math.ceil(m.monthlyCosts/m.monthlyPrice):null}
  }
  function checked(raw,id){
    const spec=V.validate(raw),checks=V.qa(spec,id)
    return {spec,checks}
  }
  function draft(run){
    if(!run?.venture)throw Error('Build a product first.')
    return run.studio||{...checked(run.venture,run.id),memory:memory(),history:[],sequence:0}
  }
  function save(run,raw,kind='manual',now=Date.now()){
    const previous=draft(run),next=checked(raw.spec,run.id),m=memory({...previous.memory,...raw.memory})
    const changed=JSON.stringify(previous.spec)!==JSON.stringify(next.spec)
    if(changed)for(const k of ['workflow','mobile','privacy','security','operations'])m.gates[k]=false
    const history=changed?[{spec:previous.spec,sequence:previous.sequence,at:now,kind},...(previous.history||[])].slice(0,4):previous.history||[]
    return {...next,memory:m,history,sequence:previous.sequence+(changed?1:0),updated:now,notice:kind==='ai'?'AI draft validated. Review before releasing.':'Draft saved. Original product unchanged.'}
  }
  function restore(run,sequence){
    const d=draft(run),old=d.history.find(x=>x.sequence===sequence)
    if(!old)throw Error('Revision unavailable.')
    return save(run,{spec:old.spec,memory:d.memory},'restore')
  }
  return {plain,memory,economics,checked,draft,save,restore,gates}
})()
if(typeof module!=='undefined')module.exports=StudioCore
