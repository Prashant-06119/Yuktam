'use strict'
// Optional release test: install playwright-core in a separate test environment,
// set PLAYWRIGHT_MODULE to its module path and CHROMIUM to a Chromium executable.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{once}=require('node:events')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const {website}=require('./web'),V=require('./venture'),fixture=require('./custom-code-fixture')
const modular=require('./custom-project').compile(require('./custom-project-fixture'))
const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',spec=V.sample({brief:{idea:'Study planner',audience:'Students'}})
async function main(){
 let run={id,rev:id,venture:spec,status:'complete',usage:[],custom:{files:fixture,spec,revision:1,checks:['Fixture source'],history:[]}}
 const serve=website('')
 const server=http.createServer((req,res)=>{
   if(req.url==='/api/config'||req.url.startsWith('/api/runs/')){
     res.setHeader('Content-Type','application/json')
     return res.end(JSON.stringify(req.url==='/api/config'?{profile:id,serverless:true,model:'test fixture',token:'founder-v1'}:run))
   }
   if(!serve(req,res,new URL(req.url,'http://localhost').pathname)){res.statusCode=404;res.end()}
 })
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'yk-custom-'))
 let browser,app
 try{
   server.listen(0,'127.0.0.1');await once(server,'listening')
   const url='http://127.0.0.1:'+server.address().port
   browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage']})
   const page=await browser.newPage({viewport:{width:1440,height:900}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+'/code-studio?id='+id)
   await page.getByRole('button',{name:'Run preview'}).click()
   const f=page.frameLocator('iframe')
   await f.getByRole('heading',{name:'Session planner'}).waitFor()
   assert.equal(await f.locator('body').evaluate(()=>window.origin),'null')
   assert.equal(await f.locator('body').evaluate(()=>{try{return parent.document.body?'leak':'none'}catch{return 'blocked'}}),'blocked')
   await f.getByRole('button',{name:'Add session'}).click()
   await f.locator('#count').filter({hasText:'1'}).waitFor()
   await page.setViewportSize({width:375,height:850})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
   await f.getByRole('button',{name:'Test failure'}).click()
   await page.getByRole('button',{name:'Ask AI to fix'}).isEnabled().then(v=>assert.equal(v,true))
   assert.match(await page.locator('#runtime').innerText(),/runtime error/)
   await page.getByRole('button',{name:'Stop',exact:true}).click()
   const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Full-stack ZIP'}).click()
   const download=await dl,zip=path.join(tmp,'product.zip');await download.saveAs(zip)
   require('node:child_process').execFileSync('unzip',['-oq',zip,'-d',tmp])
   assert.equal(fs.readFileSync(path.join(tmp,'custom.js'),'utf8'),fixture.js)
   // The exported app is independent and uses real SQLite, not fixture API responses.
   app=require(path.join(tmp,'server.js'))({assets:tmp,file:':memory:'})
   app.listen(0,'127.0.0.1');await once(app,'listening')
   const appUrl='http://127.0.0.1:'+app.address().port,account=await browser.newContext(),newPage=await account.newPage()
   const signup=await account.request.post(appUrl+'/api/apps/'+id+'/auth/signup',{data:{email:'test@example.test',password:'local-test-only-123'},headers:{Origin:appUrl,'X-Founder':'founder-v1','Content-Type':'application/json'}})
   assert.equal(signup.status(),200)
   await newPage.goto(appUrl+'/custom')
   await newPage.getByRole('button',{name:'Add session'}).click()
   await newPage.locator('#count').filter({hasText:'1'}).waitFor()
   await newPage.reload();await newPage.locator('#count').filter({hasText:'1'}).waitFor()
   const other=await browser.newContext(),denied=await other.request.get(appUrl+'/api/apps/'+id+'/records');assert.equal(denied.status(),401)
   const response=await other.request.post(appUrl+'/api/apps/'+id+'/auth/signup',{data:{email:'other@example.test',password:'local-test-only-456'},headers:{Origin:appUrl,'X-Founder':'founder-v1','Content-Type':'application/json'}})
   assert.equal(response.status(),200)
   const records=await other.request.get(appUrl+'/api/apps/'+id+'/records');assert.equal((await records.json()).rows[0].length,0)
   assert.ok(errors.every(e=>e==='fixture failure'),JSON.stringify(errors))
   // Exercise new project UI, synthetic test harness, modular export and
   // independent external browser acceptance using a real temporary SQLite app.
   run={...run,custom:{...modular,spec,revision:2,checks:['Modular fixture'],history:[]}}
   await page.goto(url+'/code-studio?id='+id)
   await page.getByRole('button',{name:'Run browser checks'}).click()
   await page.locator('#runtime').filter({hasText:'Synthetic preview checks reported passing'}).waitFor()
   assert.ok(await page.locator('#file option').count()>=5)
   const d2=page.waitForEvent('download');await page.getByRole('button',{name:'Full-stack ZIP'}).click()
   const zip2=path.join(tmp,'modular.zip');await (await d2).saveAs(zip2)
   const modularDir=path.join(tmp,'modular');fs.mkdirSync(modularDir)
   require('node:child_process').execFileSync('unzip',['-oq',zip2,'-d',modularDir])
   assert.equal(fs.readFileSync(path.join(modularDir,'src/styles/theme.css'),'utf8'),modular.project.files[1].content)
   const checked=await require(path.join(modularDir,'browser-acceptance.js')).run({assets:modularDir,chromium,executablePath:process.env.CHROMIUM,fixtureNoSandbox:true})
   assert.deepEqual(checked,{steps:4,persistence:true,isolation:true})
   console.log('PASS: multi-file editor, synthetic browser checks, modular ZIP, independent Playwright checks and persistence')
   console.log('PASS: opaque-origin preview, interactive temporary records, mobile layout, error detection, ZIP download, independent SQLite login, persistent records, tenant separation')
 }finally{await browser?.close();app?.close();server.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1})
