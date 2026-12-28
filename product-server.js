'use strict'
// Standalone generated product runtime. No AI credentials or third-party packages.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {randomUUID,randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto')
const {promisify}=require('node:util')
const V=require('./venture')
const derive=promisify(scrypt),digest=s=>createHash('sha256').update(s).digest('hex')
const ID='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const validId=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s)
function create({spec,file='product.sqlite',origin='',assets=__dirname}={}){
  spec=V.validate(spec||JSON.parse(fs.readFileSync(path.join(assets,'product.json'),'utf8')))
  if(origin&&(!/^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(origin)||new URL(origin).origin!==origin))throw Error('PUBLIC_ORIGIN must be an exact HTTPS origin.')
  const db=new DatabaseSync(file)
  db.exec(`pragma foreign_keys=on;
    create table if not exists users(id text primary key,email text unique not null,salt text not null,hash text not null);
    create table if not exists sessions(token text primary key,user_id text references users(id) on delete cascade,expires integer not null);
    create table if not exists workspaces(user_id text primary key references users(id) on delete cascade,rev text not null,records text not null);
    create table if not exists feedback(user_id text primary key references users(id) on delete cascade,rating integer not null,note text not null);`)
  // Bound authentication work globally and per process; single-server pilot, not distributed auth.
  let activeAuth=0,attempts=0,windowStart=Date.now()
  const error=(status,message)=>{throw Object.assign(Error(message),{status})}
  const read=user=>{
    const r=db.prepare('select rev,records from workspaces where user_id=?').get(user)
    return r?{rev:r.rev,rows:JSON.parse(r.records)}:{rev:null,rows:spec.collections.map(()=>[])}
  }
  const app=http.createServer(async(req,res)=>{
    const send=(status,data,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"+(origin?'; upgrade-insecure-requests':'')})
      res.end(type==='application/json'?JSON.stringify(data):data)
    }
    try{
      const expected=origin||'http://127.0.0.1:'+app.address().port
      if(req.headers.host!==new URL(expected).host||req.headers.origin&&req.headers.origin!==expected||req.headers['sec-fetch-site']==='cross-site')error(403,'Request origin refused.')
      const url=new URL(req.url,expected),route=url.pathname,get=req.method==='GET',post=req.method==='POST'
      const paths={'/':fs.existsSync(path.join(assets,'custom.html'))?'custom.html':'index.html','/workspace':'index.html','/custom':'custom.html','/custom.css':'custom.css','/custom.js':'custom.js','/yuktam-api.js':'yuktam-api.js','/venture.js':'venture.js','/js/hosted-product.js':'hosted-product.js','/style.css':'style.css','/privacy':'privacy.html'}
      if(get&&Object.hasOwn(paths,route)){
        const f=paths[route],type=f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html'
        if(!fs.existsSync(path.join(assets,f)))error(404,'Not found.')
        return send(200,fs.readFileSync(path.join(assets,f)),type)
      }
      if(get&&route==='/health')return send(200,{ok:true})
      const prefix='/api/apps/'+ID
      if(route!==prefix&&!route.startsWith(prefix+'/'))error(404,'Not found.')
      const action=route.slice(prefix.length)
      if(get&&!action)return send(200,{id:ID,spec,standalone:true})
      if(!get&&(!post||req.headers.origin!==expected||req.headers['x-founder']!=='founder-v1'||req.headers['content-type']!=='application/json'))error(403,'Request refused.')
      let body={}
      if(post){
        const chunks=[];let size=0
        for await(const x of req){size+=x.length;if(size>36000)error(413,'Request too large.');chunks.push(x)}
        try{body=JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{error(400,'Invalid JSON.')}
        if(!body||typeof body!=='object'||Array.isArray(body))error(400,'Invalid body.')
      }
      const name=origin?'__Host-yk-local':'yk-local'
      const raw=req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(name+'='))?.slice(name.length+1)
      const token=typeof raw==='string'&&/^[a-f0-9]{64}$/.test(raw)?digest(raw):''
      const user=token&&db.prepare('select user_id from sessions where token=? and expires>?').get(token,Date.now())?.user_id
      const cookie=(value,seconds)=>res.setHeader('Set-Cookie',name+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(origin?'; Secure':''))
      if(post&&action==='/auth/logout'){if(token)db.prepare('delete from sessions where token=?').run(token);cookie('',0);return send(200,{ok:true})}
      if(post&&['/auth/login','/auth/signup'].includes(action)){
        if(Date.now()-windowStart>60000){windowStart=Date.now();attempts=0}
        if(attempts++>=30||activeAuth>=2)error(429,'Too many authentication attempts. Try again in a minute.')
        const email=typeof body.email==='string'?body.email.trim().toLowerCase():'',password=body.password
        if(email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<10||password.length>200)error(400,'Use an email address and a password of 10–200 characters.')
        let account=db.prepare('select * from users where email=?').get(email),signup=action.endsWith('signup')
        const salt=signup?randomBytes(16).toString('hex'):account?.salt||'00000000000000000000000000000000'
        activeAuth++
        let key
        try{key=await derive(password,salt,64)}finally{activeAuth--}
        if(signup){
          if(account||db.prepare('select count(*) n from users').get().n>=100)error(409,'Registration unavailable. Sign in or contact the operator.')
          account={id:randomUUID(),email,salt,hash:key.toString('hex')}
          try{db.prepare('insert into users values(?,?,?,?)').run(account.id,email,salt,account.hash)}catch{error(409,'Registration unavailable.')}
        }else if(!account||!timingSafeEqual(key,Buffer.from(account.hash,'hex')))error(401,'Invalid credentials.')
        db.prepare('delete from sessions where expires<=?').run(Date.now())
        if(token)db.prepare('delete from sessions where token=?').run(token)
        const session=randomBytes(32).toString('hex')
        db.prepare('insert into sessions values(?,?,?)').run(digest(session),account.id,Date.now()+3600000)
        cookie(session,3600);return send(200,{ok:true})
      }
      if(!user)error(401,'Sign in to your workspace.')
      if(action==='/records'&&get)return send(200,read(user))
      if(action==='/records'&&post){
        const current=read(user),i=body.collection
        if(body.rev!==current.rev)error(409,'Workspace changed. Refresh before editing.')
        if(!Number.isInteger(i)||!spec.collections[i]||!['add','edit','delete','import'].includes(body.op))error(400,'Invalid record action.')
        const id=body.op==='add'?randomUUID():body.id
        if(!['add','import'].includes(body.op)&&(!validId(id)||!current.rows[i].some(r=>r.id===id)))error(404,'Record not found.')
        let rows,imported
        try{if(body.op==='import'){imported=V.importRows(spec,current.rows,i,body.values,randomUUID,120);rows=imported.rows}else rows=V.applyChange(spec,current.rows,i,body.op,id,body.values,randomUUID,120)}catch(e){error(400,e.message)}
        const json=JSON.stringify(rows)
        if(Buffer.byteLength(json)>245000)error(409,'Workspace limit reached.')
        const rev=randomUUID()
        let result
        if(current.rev===null)result=db.prepare('insert into workspaces values(?,?,?) on conflict do nothing').run(user,rev,json)
        else result=db.prepare('update workspaces set rev=?,records=? where user_id=? and rev=?').run(rev,json,user,current.rev)
        if(!result.changes)error(409,'Workspace changed. Refresh.')
        return send(200,{rev,rows,...(imported?{added:imported.added,skipped:imported.skipped}:{})})
      }
      if(action==='/feedback'&&get)return send(200,{feedback:db.prepare('select rating,note from feedback where user_id=?').get(user)||null})
      if(action==='/feedback'&&post){
        if(body.consent!==true||!Number.isInteger(body.rating)||body.rating<1||body.rating>5||typeof body.note!=='string'||body.note.length>400)error(400,'Check rating and consent.')
        db.prepare('insert into feedback values(?,?,?) on conflict(user_id) do update set rating=excluded.rating,note=excluded.note').run(user,body.rating,body.note.trim())
        return send(200,{ok:true})
      }
      error(404,'Not found.')
    }catch(e){if(!res.headersSent)send(e.status||500,{error:e.status?e.message:'Service unavailable.'});else res.end()}
  })
  app.requestTimeout=15000;app.headersTimeout=10000
  app.on('close',()=>db.close())
  return app
}
module.exports=create
if(require.main===module){
  const origin=process.env.PUBLIC_ORIGIN||'',port=Number(process.env.PORT||5050)
  create({origin,file:process.env.DB_PATH||'product.sqlite'}).listen(port,origin?'0.0.0.0':'127.0.0.1',()=>console.log('Product ready at '+(origin||'http://127.0.0.1:'+port)))
}
