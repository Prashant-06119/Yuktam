'use strict'
const {fail}=require('./cloud')
const {isIP}=require('node:net')

function operations(env,db,active){
  db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE INDEX IF NOT EXISTS recent ON runs(owner,created DESC); CREATE TABLE IF NOT EXISTS activity(at INTEGER,kind TEXT,owner TEXT);CREATE INDEX IF NOT EXISTS events_at ON activity(at)")
  const admins=new Set((env.ADMIN_USER_IDS||'').split(',').map(s=>s.trim()).filter(Boolean))
  const allowed=new Set((env.BETA_EMAILS||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean))
  const max=Number(env.MAX_DAILY_RUNS||100)
  if(!Number.isSafeInteger(max)||max<1)throw Error('Invalid daily run limit')
  const buckets=new Map()
  function rate(key,limit){
    const min=Math.floor(Date.now()/60000)
    if(buckets.size>2048)for(const [k,v] of buckets)if(v.min!==min)buckets.delete(k)
    if(!buckets.has(key)&&buckets.size>=10000)fail('Server busy. Please retry later.',429)
    let bucket=buckets.get(key)
    if(bucket?.min!==min){bucket={min,count:0};buckets.set(key,bucket)}
    if(++bucket.count>limit)fail('Too many requests. Please retry in a minute.',429)
  }
  function check(req,kind,id){
    const ip=req.headers['x-real-ip']
    const client=env.TRUST_PROXY==='yes'&&isIP(ip||'')?ip:req.socket.remoteAddress
    if(kind==='login')rate('auth:'+client,20)
    if(kind==='write')rate('write:'+id,60)
    if(kind==='read')rate('read:'+id,240)
  }
  const admin=id=>!!id&&id!=='local'&&admins.has(id)
  function access(email){
    if(allowed.size&&!allowed.has(String(email||'').trim().toLowerCase()))fail('This beta is invitation only.',403)
  }
  function audit(kind,owner){
    db.prepare('INSERT INTO activity VALUES(?,?,?)').run(Date.now(),kind,owner)
  }
  function reserve(owner,pay,save){
    db.exec('BEGIN IMMEDIATE')
    try{
      if(owner!=='local'){
        const since=Math.floor(Date.now()/86400000)*86400000
        const {n}=db.prepare("SELECT count(*) n FROM activity WHERE at>=? AND kind='started'").get(since)
        if(n>=max)fail('Daily site capacity reached. Try again tomorrow.',429)
      }
      pay.reserve(owner)
      save()
      audit('started',owner)
      db.prepare('DELETE FROM activity WHERE at<?').run(Date.now()-30*86400000)
      db.exec('COMMIT')
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function stats(owner){
    if(!admin(owner))fail('Admin access required.',403)
    const rows=db.prepare("SELECT kind,count(*) n FROM activity WHERE at>=? GROUP BY kind").all(Date.now()-86400000)
    return {active:active.size,events:Object.fromEntries(rows.map(x=>[x.kind,x.n])),dailyLimit:max,
      users:db.prepare('SELECT count(distinct owner) n FROM runs').get().n,
      unsynced:db.prepare("SELECT count(*) n FROM runs WHERE json_extract(body,'$.sync')='failed'").get().n}
  }
  return {check,access,audit,reserve,admin,stats}
}
module.exports=operations

