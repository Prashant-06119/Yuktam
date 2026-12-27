const fs=require('node:fs')
function read(file){return fs.readFileSync(file,'utf8')}
fs.writeFileSync('product-export.js',require('./product-pack')())
let html=read('index.html').replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+read('style.css')+'</style>')
for(const js of ['engine.js','builder.js','starter.js','venture.js','product-export.js','ui.js'])html=html.replace('<script src="/'+js+'"></script>',()=>'<script>'+read(js)+'</script>')
fs.writeFileSync(process.argv[2]||'YUKTAM-Founder.html',html)
