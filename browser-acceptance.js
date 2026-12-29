'use strict'
// Optional independent acceptance runner for exported applications. Never use
// production credentials/data. Run in a disposable machine/container with network
// isolation. This test harness does not execute generated JS in Node.
const fs=require('node:fs'),path=require('node:path'),{once}=require('node:events')
const {testPlan}=require('./custom-project')
const assert=require('node:assert/strict')
const ID='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
async function run({assets=__dirname,create=require('./server'),chromium,executablePath,fixtureNoSandbox=false,screenshotPrefix}={}){
  const plan=testPlan(JSON.parse(fs.readFileSync(path.join(assets,'browser-plan.json'),'utf8')))
  const app=create({assets,file:':memory:'});let browser
  try{
    app.listen(0,'127.0.0.1');await once(app,'listening')
    const origin='http://127.0.0.1:'+app.address().port,base=origin+'/api/apps/'+ID
    chromium=chromium||require(process.env.PLAYWRIGHT_MODULE||'playwright-core').chromium
    browser=await chromium.launch({executablePath:executablePath||process.env.CHROMIUM,chromiumSandbox:!fixtureNoSandbox,timeout:12000})
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}})
    await context.route('**/*',r=>{try{if(new URL(r.request().url()).origin===origin)return r.continue()}catch{}return r.abort()})
    if(typeof context.routeWebSocket==='function')await context.routeWebSocket('**/*',ws=>ws.close())
    const signup=await context.request.post(base+'/auth/signup',{data:{email:'browser-test@example.test',password:'synthetic-browser-test-1234'},headers:{Origin:origin,'X-Founder':'founder-v1','Content-Type':'application/json'}})
    assert.equal(signup.status(),200,'Synthetic account creation failed')
    const page=await context.newPage();page.setDefaultTimeout(4000)
    let errors=0;page.on('pageerror',()=>errors++)
    await page.goto(origin+'/custom',{timeout:8000,waitUntil:'domcontentloaded'})
    const counts=new Map()
    async function records(){const response=await context.request.get(base+'/records',{timeout:3000});assert.equal(response.status(),200);return response.json()}
    async function expectRecords(collection,count){for(let k=0;k<30;k++){const state=await records();if(state.rows[collection]?.length===count)return;await new Promise(r=>setTimeout(r,100))}throw Error('Persisted record count did not match')}
    for(const [i,t] of plan.entries()){
      try{
        if(t.action==='expectRecords'){await expectRecords(t.collection,t.count);counts.set(t.collection,t.count);continue}
        const loc=page.locator(t.selector)
        if(t.action==='click')await loc.click()
        else if(t.action==='fill')await loc.fill(t.value)
        else if(t.action==='expectVisible')await loc.waitFor({state:'visible'})
        else await loc.filter({hasText:t.value}).waitFor({state:'visible'})
      }catch{throw Error('Browser acceptance failed at step '+(i+1))}
    }
    for(const [collection,count] of counts)await expectRecords(collection,count)
    await page.reload({timeout:8000,waitUntil:'domcontentloaded'})
    for(const [collection,count] of counts)await expectRecords(collection,count)
    const second=await browser.newContext({serviceWorkers:'block'})
    assert.equal((await second.request.get(base+'/records')).status(),401)
    const other=await second.request.post(base+'/auth/signup',{data:{email:'other-browser-test@example.test',password:'synthetic-other-account-1234'},headers:{Origin:origin,'X-Founder':'founder-v1','Content-Type':'application/json'}})
    assert.equal(other.status(),200)
    const isolated=await (await second.request.get(base+'/records')).json()
    assert.ok(isolated.rows.every(c=>c.length===0),'Tenant isolation failed')
    assert.equal(errors,0,'Browser reported uncaught errors')
    if(screenshotPrefix){
      const desktop=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
      await page.screenshot({path:screenshotPrefix+'-desktop.png',timeout:8000})
      await page.setViewportSize({width:375,height:850})
      const mobile=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)
      await page.screenshot({path:screenshotPrefix+'-mobile.png',timeout:8000})
      return {passed:true,steps:plan.length,persistence:true,isolation:true,desktopFits:desktop,mobileFits:mobile}
    }
    return {steps:plan.length,persistence:true,isolation:true}
  }finally{await browser?.close();app.close()}
}
module.exports={run}
if(require.main===module){
 const deadline=setTimeout(()=>{console.error('Browser acceptance timed out.');process.exit(1)},90000)
 run().then(r=>console.log('Browser acceptance passed:',r)).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>clearTimeout(deadline))
}
