'use strict'
// The model supplies data only. Server, UI and tests all come from checked templates.
const Starter=(()=>{
  function create(file='pilot.sqlite'){
    const {DatabaseSync}=require('node:sqlite')
    const fs=require('node:fs')
    const db=new DatabaseSync(file)
    db.exec(fs.readFileSync(__dirname+'/schema.sql','utf8'))
    const server=require('node:http').createServer(async(req,res)=>{
      function send(status,data,html=false){
        res.writeHead(status,{'Content-Type':html?'text/html; charset=utf-8':'application/json','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
        res.end(html?data:JSON.stringify(data))
      }
      const host='127.0.0.1:'+server.address().port
      if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host||req.headers['sec-fetch-site']==='cross-site')return send(403,{})
      if(req.method==='GET'&&req.url==='/')return send(200,fs.readFileSync(__dirname+'/index.html'),true)
      if(req.url!=='/records')return send(404,{})
      if(req.method==='GET'){
        const r=db.prepare('SELECT * FROM workspace WHERE id=1').get()
        return send(200,{version:r.version,rows:JSON.parse(r.body)})
      }
      if(req.method!=='PUT'||req.headers['content-type']!=='application/json')return send(400,{})
      try{
        const parts=[]
        let size=0
        for await(const part of req){
          size+=part.length
          if(size>512000)return send(413,{})
          parts.push(part)
        }
        const {rows,version}=JSON.parse(Buffer.concat(parts))
        if(!Number.isSafeInteger(version)||!Array.isArray(rows)||rows.length>1500||rows.some(x=>!Number.isSafeInteger(x.id)||typeof x.label!=='string'||!x.label.trim()||x.label.length>160||![0,1,2].includes(x.stage)||!Number.isFinite(x.n)||x.n<0||x.n>1e9)||new Set(rows.map(x=>x.id)).size!==rows.length)return send(400,{})
        const data=rows.map(({id,label,n,stage})=>({id,label,n,stage}))
        const result=db.prepare('UPDATE workspace SET body=?,version=version+1 WHERE id=1 AND version=?').run(JSON.stringify(data),version)
        return result.changes?send(200,{version:version+1}):send(409,{})
      }catch{return send(400,{})}
    })
    server.on('close',()=>db.close())
    return server
  }
  async function smoke(t){
    const assert=require('node:assert/strict')
    const app=require('./server')(':memory:')
    await new Promise(ok=>app.listen(0,'127.0.0.1',ok))
    t.after(()=>app.close())
    const url='http://127.0.0.1:'+app.address().port
    assert.equal((await fetch(url)).status,200)
    const put=rows=>fetch(url+'/records',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:0,rows})})
    assert.equal((await put([{}])).status,400)
    const rows=[{id:1,label:'Test item',n:4,stage:2}]
    assert.equal((await put(rows)).status,200)
    assert.equal((await put(rows)).status,409)
    assert.deepEqual((await(await fetch(url+'/records')).json()).rows,rows)
  }
  function files(spec,id,page,report){
    const compiler=typeof module!=='undefined'?require('./builder'):Builder
    return {
      'server.js':"'use strict'\n"+create.toString()+"\nmodule.exports=create\nif(require.main===module)create().listen(5050,'127.0.0.1',()=>console.log('Open http://127.0.0.1:5050'))\n",
      'app.test.js':"require('node:test')('Store records, validate data and reject stale edits',"+smoke.toString()+")",
      'package.json':JSON.stringify({name:'yuktam-pilot',private:true,scripts:{start:'node server.js',test:'node --test'},engines:{node:'>=24'}},null,2),
      'schema.sql':"CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY,version INTEGER,body TEXT);\nINSERT OR IGNORE INTO workspace VALUES(1,0,'[]');\n",
      'index.html':compiler.compile(spec,id,true),
      'landing.html':page,'report.txt':report,'.gitignore':'*.sqlite*\n.env*\nreport.txt\n',
      'README.md':'# Your pilot\n\nInstall Node 24 or later. Run npm test, then npm start. Open http://127.0.0.1:5050. No package downloads are required.\n\nThe tracker is a local single-user prototype with SQLite storage. Keep it on your device. Back up pilot.sqlite while the app is stopped. The landing page is a static draft. Review any claims and remove private material before sharing. Add authentication and hosting controls before exposing it to others.\n'
    }
  }
  // Store-only ZIP with a fixed set of UTF-8 text files.
  function archive(...args){return zip(files(...args))}
  function zip(entries){
    const enc=new TextEncoder(),body=[],directory=[]
    let offset=0
    function record(n,fields){
      const bytes=new Uint8Array(n),view=new DataView(bytes.buffer)
      for(const [pos,value,len] of fields)view[len===4?'setUint32':'setUint16'](pos,value,true)
      return bytes
    }
    for(const [name,value] of Object.entries(entries)){
      const label=enc.encode(name),bytes=enc.encode(value)
      let crc=-1
      for(const b of bytes){
        crc^=b
        for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
      }
      const fields=[[4,20],[6,2048],[12,33],[14,~crc,4],[18,bytes.length,4],[22,bytes.length,4],[26,label.length]]
      body.push(record(30,[[0,0x04034b50,4],...fields]),label,bytes)
      directory.push(record(46,[[0,0x02014b50,4],[4,20],...fields.map(([p,v,l])=>[p+2,v,l]),[42,offset,4]]),label)
      offset+=30+label.length+bytes.length
    }
    const count=directory.length/2,size=directory.reduce((n,x)=>n+x.length,0)
    return new Blob([...body,...directory,record(22,[[0,0x06054b50,4],[8,count],[10,count],[12,size,4],[16,offset,4]])],{type:'application/zip'})
  }
  return {files,archive,zip}
})()
if(typeof module!=='undefined')module.exports=Starter
