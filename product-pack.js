'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
function source(){
  const files={
    'server.js':read('product-server.js'),
    'yuktam-api.js':read('custom-api.js'),
    'custom-project.js':read('custom-project.js'),
    'browser-acceptance.js':read('browser-acceptance.js'),
    'venture.js':read('venture.js'),
    'hosted-product.js':read('studio/js/hosted-product.js'),
    'index.html':read('studio/app.html').replace('<html lang="en"','<html lang="en" data-standalone="true"'),
    'style.css':read('style.css'),
    'privacy.html':'<!doctype html><html lang="en"><meta charset="utf-8"><title>Data use</title><main><h1>Data use</h1><p>This independent pilot stores your email as a login identifier (not verified), password hash, private workspace records and optional feedback in the operator’s database. Contact the operator for access or deletion. Do not enter sensitive information. No payment is collected.</p><a href="/">Return</a></main></html>',
    'package.json':JSON.stringify({name:'generated-product',private:true,engines:{node:'>=24'},scripts:{start:'node server.js',test:'node --test'}},null,2),
    'app.test.js':read('product-acceptance.js'),
    '.gitignore':'*.sqlite*\n.env*\nfounder-report.txt\n',
    'README.md':'# Independent full-stack pilot\n\nNode 24+. Run npm test (isolated account, CRUD, import, stale revision and tenant-isolation acceptance tests) then npm start, open http://127.0.0.1:5050. No API keys or package installs. Login email is an unverified identifier; passwords are hashed, sessions expire after one hour, data is isolated per user in SQLite. This is a bounded single-server pilot (100 accounts, 120 rows per collection). Never commit the database. Back it up while stopped. For internet hosting, use a persistent disk, TLS reverse proxy, exact PUBLIC_ORIGIN and DB_PATH; retain rate limits, configure email verification and recovery, privacy/contact details and security review before commercial release. Do not deploy on ephemeral serverless storage. No automated customer charges/outreach.\n'
  }
  return 'const ProductPack='+JSON.stringify(files).replace(/</g,'\\u003c')+';\n'
}
if(require.main===module)fs.writeFileSync('product-export.js',source())
module.exports=source
