const {check}=require('./lab')
const input={description:'Test fixture',source:'function compute(input) { return input * 3 }',tests:[0,1,2].map(input=>({input,expected:3*input}))}
check(input,new AbortController().signal).then(out=>{
  require('node:assert/strict').deepEqual(out,[true,true,true])
  console.log('Docker feature test passed.')
}).catch(e=>{console.error(e.message);process.exitCode=1})
