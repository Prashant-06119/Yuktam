const test=require('node:test'),assert=require('node:assert/strict'),P=require('./providers');
test('configured routes only',()=>{assert.deepEqual(P.routes({GROQ_API_KEY:'x',GROQ_MODEL:'m',NVIDIA_MODEL:'n'}).map(x=>x.provider),['GROQ'])});
test('fallback',async()=>{assert.equal(await P.fallback([1,2],async p=>{if(p===1)throw Error('quota');return p}),2)});
