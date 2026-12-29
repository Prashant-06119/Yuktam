'use strict'
// Run in a disposable, network-isolated environment WITHOUT API keys.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {tasks,plan,context}=require('./benchmark-models'),Custom=require('./custom-code')
const {run}=require('./browser-acceptance'),create=require('./product-server')
async function main(){
 const root=path.resolve(process.env.BENCHMARK_OUTPUT||'benchmark-results'),results=JSON.parse(fs.readFileSync(path.join(root,'results.json'),'utf8'))
 for(const row of results){
  if(!row.valid||!/^model-[0-4]-task-[01]$/.test(row.id))continue
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yuktam-bench-'))
  try{
   const project=Custom.normalize(JSON.parse(fs.readFileSync(path.join(root,row.id+'.json'),'utf8')))
   const task=tasks[Number(row.id.at(-1))]
   const files={'product.json':JSON.stringify(context(task).product),'custom.html':'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/custom.css"></head><body>'+project.files.html+'<script src="/yuktam-api.js"></script><script src="/custom.js"></script></body></html>','custom.css':project.files.css,'custom.js':project.files.js,'yuktam-api.js':fs.readFileSync(path.join(__dirname,'custom-api.js'),'utf8'),'browser-plan.json':JSON.stringify(plan)}
   for(const [name,content] of Object.entries(files))fs.writeFileSync(path.join(dir,name),content)
   row.browser=await run({assets:dir,create,screenshotPrefix:path.join(root,row.id)})
  }catch{row.browser={passed:false}}
  finally{fs.rmSync(dir,{recursive:true,force:true})}
 }
 fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2))
 if(!results.some(row=>row.browser?.passed===true))throw Error('No generated project passed the browser benchmark.')
}
if(require.main===module)main().catch(()=>{console.error('Benchmark browser evaluation could not finish.');process.exitCode=1})
