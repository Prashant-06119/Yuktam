'use strict'
const fs=require('node:fs')
function source(){
  const files={
    'server.js':fs.readFileSync('product-server.js','utf8'),
    'venture.js':fs.readFileSync('venture.js','utf8'),
    'hosted-product.js':fs.readFileSync('studio/js/hosted-product.js','utf8'),
    'index.html':fs.readFileSync('studio/app.html','utf8').replace('<html lang="en"','<html lang="en" data-standalone="true"'),
    'style.css':fs.readFileSync('style.css','utf8'),
    'privacy.html':'<!doctype html><html lang="en"><meta charset="utf-8"><title>Data use</title><main><h1>Data use</h1><p>This independent pilot stores your email as a login identifier (not verified), password hash, private workspace records and optional feedback in the operator’s database. Contact the operator for access or deletion. Do not enter sensitive information. No payment is collected.</p><a href="/">Return</a></main></html>',
    'package.json':JSON.stringify({name:'generated-product',private:true,engines:{node:'>=24'},scripts:{start:'node server.js',test:'node --test'}},null,2),
    'app.test.js':"const test=require('node:test'),assert=require('node:assert/strict');const make=require('./server');test('Product backend responds',async t=>{const a=make({file:':memory:'});await new Promise(ok=>a.listen(0,'127.0.0.1',ok));t.after(()=>a.close());assert.equal((await fetch('http://127.0.0.1:'+a.address().port+'/health')).status,200)})",
    '.gitignore':'*.sqlite*\n.env*\nfounder-report.txt\n',
    'README.md':'# Independent full-stack pilot\n\nNode 24+. Run npm test then npm start, open http://127.0.0.1:5050. No API keys or package installs. Login email is an unverified identifier; passwords are hashed, sessions expire after one hour, data is isolated per user in SQLite. This is a bounded single-server pilot (100 accounts, 120 rows per collection). Never commit the database. Back it up while stopped. For internet hosting, use a persistent disk, TLS reverse proxy, exact PUBLIC_ORIGIN and DB_PATH; retain rate limits, configure email verification and recovery, privacy/contact details and security review before commercial release. Do not deploy on ephemeral serverless storage. No automated customer charges/outreach.\n'
  }
  return 'const ProductPack='+JSON.stringify(files).replace(/</g,'\\u003c')+';\n'
}
if(require.main===module)fs.writeFileSync('product-export.js',source())
module.exports=source
