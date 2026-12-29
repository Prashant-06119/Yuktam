'use strict'
// Uses synthetic data only, never live inference.
const assert=require('node:assert/strict'),http=require('node:http'),{once}=require('node:events')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const {website}=require('./web'),V=require('./venture'),W=require('./workspace-flow')
const modular=require('./custom-project').compile(require('./custom-project-fixture'))
const spec=V.sample({brief:{idea:'Study planner',audience:'Students'}})
async function main(){
 let run,submitted,revision=0
 const serve=website('')
 const server=http.createServer(async(req,res)=>{
   const pathname=new URL(req.url,'http://localhost').pathname
   if(pathname.startsWith('/api/')){
     res.setHeader('Content-Type','application/json')
     let b={};if(req.method==='POST'){let raw='';for await(const part of req)raw+=part;b=JSON.parse(raw||'{}')}
     if(pathname==='/api/config')return res.end(JSON.stringify({serverless:true,cloud:true,email:'test@example.org',profile:'fixture',token:'founder-v1',provider:'Fixture',model:'Fixture'}))
     if(pathname==='/api/runs'&&req.method==='POST'){submitted=b;run=W.create(b);run.rev=crypto.randomUUID()}
     if(pathname.endsWith('/advance')){
       if(!run.venture){run.venture=spec;run.ventureChecks=['Fixture validation'];run.ventureBuilding=false;run.status='complete';W.queue(run,run.brief.idea);run.customPending=run.brief.idea;run.status='running'}
       else{revision++;run.custom={...modular,spec,revision,history:[],checks:['Fixture']};run.status='complete';delete run.customPending;W.finish(run,'saved')}
       run.rev=crypto.randomUUID()
     }
     if(pathname.endsWith('/custom-build')){assert.equal(b.rev,run.rev);assert.equal(b.confirm,true);W.queue(run,b.instruction);run.status='running';run.customPending=b.instruction;run.rev=crypto.randomUUID()}
     return res.end(JSON.stringify(run))
   }
   if(!serve(req,res,pathname)){res.statusCode=404;res.end()}
 })
 let browser
 try{
   server.listen(0,'127.0.0.1');await once(server,'listening')
   const url='http://127.0.0.1:'+server.address().port
   browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage']})
   const page=await browser.newPage({viewport:{width:1440,height:900}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+'/workforce')
   await page.locator('#mode').filter({hasText:'AI connected'}).waitFor()
   await page.locator('#idea').fill('Build a study session planner with a responsive dashboard')
   await page.locator('#start').click()
   await page.locator('#revision-label').filter({hasText:'Revision 1'}).waitFor()
   assert.equal(submitted.directBuild,true);assert.match(submitted.audience,/unconfirmed/)
   const f=page.frameLocator('#workspace-preview')
   await f.getByRole('heading',{name:'Session planner'}).waitFor()
   assert.equal(await f.locator('body').evaluate(()=>window.origin),'null')
   await f.getByRole('button',{name:'Add session'}).click()
   await f.locator('#count').filter({hasText:'1'}).waitFor()
   await page.locator('#code-tab').click();assert.ok(await page.locator('#source-file option').count()>=5)
   await page.locator('#schema-tab').click();await page.locator('#schema-view h3').waitFor()
   await page.locator('#followup').fill('Improve the mobile layout')
   await page.locator('#send-followup').click()
   await page.locator('#revision-label').filter({hasText:'Revision 2'}).waitFor()
   await page.locator('#conversation').getByText('Improve the mobile layout').waitFor()
   await page.reload();await page.locator('#revision-label').filter({hasText:'Revision 2'}).waitFor()
   await page.locator('#conversation').getByText('Improve the mobile layout').waitFor()
   await page.setViewportSize({width:375,height:850})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
   await page.locator('#reset').click();await page.locator('#full').click()
   await page.locator('#count').filter({hasText:'12 roles'}).waitFor()
   assert.deepEqual(errors,[])
   console.log('PASS: prompt-only build, opaque preview, source/data tabs, saved follow-up, reload, mobile and 12-agent mode')
 }finally{await browser?.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
