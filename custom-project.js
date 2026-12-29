'use strict'
// Bounded source projects. Only static frontend modules are accepted; compilation
// never executes model-generated code. The vetted product runtime owns the backend.
const {Script}=require('node:vm')
const pathPattern=/^(?:index\.html|styles\/[a-z][a-z0-9-]{0,39}\.css|scripts\/[a-z][a-z0-9-]{0,39}\.js)$/
const selector=/^#[a-zA-Z][a-zA-Z0-9_-]{0,63}$/
const keys=(v,allowed)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k))
function testPlan(raw){
  if(!Array.isArray(raw)||raw.length<2||raw.length>12)throw Error('Provide 2–12 browser test steps.')
  let actions=0,assertions=0,positiveRecordAssertion=false
  const tests=raw.map(t=>{
    if(!keys(t,['action','selector','value','collection','count']))throw Error('Invalid browser test step.')
    if(t.action==='expectRecords'){
      if(Object.keys(t).length!==3||!Number.isInteger(t.collection)||t.collection<0||t.collection>4||!Number.isInteger(t.count)||t.count<0||t.count>120)throw Error('Invalid record assertion.')
      assertions++;if(actions&&t.count>0)positiveRecordAssertion=true;return {action:t.action,collection:t.collection,count:t.count}
    }
    if(typeof t.selector!=='string'||!selector.test(t.selector)||!['click','fill','expectText','expectVisible'].includes(t.action))throw Error('Use bounded ID selectors for browser tests.')
    const withValue=['fill','expectText'].includes(t.action)
    if(Object.keys(t).length!==(withValue?3:2)||withValue&&(typeof t.value!=='string'||t.value.length>250||!t.value.trim()))throw Error('Invalid browser test value.')
    if(t.action.startsWith('expect'))assertions++;else actions++
    return {action:t.action,selector:t.selector,...(withValue?{value:t.value}:{})}
  })
  if(!actions||!assertions||!positiveRecordAssertion)throw Error('Test a user action and verify persisted record count.')
  return tests
}
function compile(raw){
  if(!keys(raw,['files','tests'])||!Array.isArray(raw.files)||raw.files.length<3||raw.files.length>10)throw Error('Expected a bounded multi-file project.')
  const seen=new Set(),files=[],groups={html:[],css:[],js:[]}
  let total=0
  for(const f of raw.files){
    if(!keys(f,['path','content'])||Object.keys(f).length!==2||typeof f.path!=='string'||!pathPattern.test(f.path)||seen.has(f.path)||typeof f.content!=='string'||!f.content.trim()||f.content.length>12000||f.content.includes('\0'))throw Error('Invalid or duplicate project source path or content.')
    const ext=f.path.split('.').at(-1),content=f.content.trim()
    total+=content.length
    if(total>42000)throw Error('Project source exceeds 42,000 characters.')
    seen.add(f.path);files.push({path:f.path,content});groups[ext].push(content)
  }
  if(!seen.has('index.html')||!groups.css.length||!groups.js.length)throw Error('Include index.html, styles and scripts.')
  const bundle={html:groups.html.join('\n'),css:groups.css.join('\n'),js:groups.js.join('\n;\n')}
  // Compile only. Avoid server-side evaluation and npm installation.
  const html=bundle.html,css=bundle.css,js=bundle.js
  if(!/<[a-z][^>]*>/i.test(html)||/<\/?\s*(?:script|style|iframe|object|embed|base|meta|link|html|head|body|svg|math|template)\b|\bon[a-z]+\s*=|javascript\s*:/i.test(html))throw Error('HTML must be a body fragment without embedded executable content.')
  if(/@import|url\s*\(/i.test(css))throw Error('CSS must be self-contained.')
  try{new Script(js)}catch{throw Error('JavaScript syntax check failed.')}
  if(!/\bYuktam\.(?:records|change)\s*\(/.test(js))throw Error('Connect at least one workflow to the supplied records API.')
  return {files:bundle,project:{files,tests:testPlan(raw.tests)}}
}
module.exports={compile,testPlan,pathPattern}
