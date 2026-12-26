'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {DatabaseSync,backup}=require('node:sqlite')
const {routes}=require('./providers')
const {createServer}=require('./server')

function preflight(env){
  if(env.NODE_ENV!=='production'||!env.PUBLIC_ORIGIN)throw Error('Set NODE_ENV=production and PUBLIC_ORIGIN.')
  if(!env.DB_PATH||!path.isAbsolute(env.DB_PATH))throw Error('Set DB_PATH on a private persistent volume.')
  if(!routes(env).length&&!env.MODEL_NAME)throw Error('Configure at least one model.')
  if(env.ENABLE_DOCKER_LAB==='yes')throw Error('Turn off the local lab for hosting.')
  fs.accessSync(path.dirname(env.DB_PATH),fs.constants.W_OK|fs.constants.X_OK)
  if(fs.existsSync(env.DB_PATH)){
    if(!fs.statSync(env.DB_PATH).isFile())throw Error('DB_PATH must point to a file.')
    fs.accessSync(env.DB_PATH,fs.constants.R_OK|fs.constants.W_OK)
  }
  const app=createServer(env,':memory:')
  app.close()
}

async function snapshot(source,folder){
  const db=new DatabaseSync(source,{readOnly:true})
  let file,created=false
  try{
    db.prepare('SELECT id,owner,body FROM runs LIMIT 0').all()
    fs.mkdirSync(folder,{recursive:true,mode:0o700})
    file=path.join(folder,'yuktam-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite')
    fs.closeSync(fs.openSync(file,'wx',0o600))
    created=true
    await backup(db,file)
    const copy=new DatabaseSync(file,{readOnly:true})
    try{
      if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup integrity check failed.')
    }finally{copy.close()}
    return file
  }catch(e){
    if(created)fs.rmSync(file,{force:true})
    throw e
  }finally{db.close()}
}
if(require.main===module){
  const source=process.env.DB_PATH||path.join(__dirname,'founder.sqlite')
  Promise.resolve().then(async()=>{
    if(process.argv[2]==='backup'){
      const folder=path.resolve(process.argv[3]||path.join(path.dirname(source),'backups'))
      console.log('Verified snapshot',await snapshot(source,folder))
    }else{
      preflight(process.env)
      console.log('Hosted settings and path permissions passed. Run npm run check:connections and test staging before launch.')
    }
  }).catch(e=>{console.error(e.message);process.exitCode=1})
}
module.exports={preflight,snapshot}
