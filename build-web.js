'use strict'
const fs=require('node:fs')
const path=require('node:path')
function build(dir,origin=''){
  if(origin&&!/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin))throw Error('Invalid site URL')
  const links=[]
  const put=(name,data)=>{
    const dest=path.join(dir,name)
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.writeFileSync(dest,data)
  }
  function page(route,file,index=true){
    let html=fs.readFileSync(file,'utf8')
    if(index){
      links.push(encodeURI(route))
      if(origin)html=html.replace('</head>','<link rel="canonical" href="'+origin+encodeURI(route)+'"><meta property="og:url" content="'+origin+encodeURI(route)+'"><meta property="og:image" content="'+origin+'/media/poster.jpg"></head>')
    }
    put(route==='/'?'index.html':route.slice(1)+'.html',html)
  }
  for(const folder of ['projects','journal'])fs.rmSync(path.join(dir,folder),{recursive:true,force:true})
  for(const f of fs.readdirSync('studio',{recursive:true}).map(x=>x.split(path.sep).join('/'))){
    if(f==='workforce.html'||f==='workforce-ui.js'||/^(projects|journal)\//.test(f))continue
    if(f.endsWith('.html'))page(f==='home.html'?'/':f==='index.html'?'/studio':'/'+f.slice(0,-5),'studio/'+f,!['index.html','login.html','signup.html','dashboard.html','settings.html','product-preview.html','product-studio.html','code-studio.html','sandbox-preview.html','app.html'].includes(f))
    else if(/^(js|media)\/.+\.(m?js|woff2|mp4|jpg|png)$/.test(f))put(f,fs.readFileSync('studio/'+f))
    else if(/^[\w-]+\.(js|css)$/.test(f))put('studio/'+f,fs.readFileSync('studio/'+f))
  }
  for(const f of ['ui.js','engine.js','builder.js','starter.js','venture.js','style.css'])put(f,fs.readFileSync(f))
  put('product-export.js',require('./product-pack')())
  for(const url of ['/founder','/workforce'])page(url,'index.html',false)
  put('robots.txt',origin?'User-agent: *\nDisallow: /api/\nDisallow: /product-studio\nDisallow: /code-studio\nDisallow: /sandbox-preview\nDisallow: /founder\nDisallow: /workforce\nDisallow: /dashboard\nDisallow: /settings\nSitemap: '+origin+'/sitemap.xml':'User-agent: *\nDisallow: /')
  put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+(origin?links.map(p=>'<url><loc>'+origin+p+'</loc></url>').join(''):'')+'</urlset>')
  put('404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · Yuktam</title><link rel="stylesheet" href="/style.css"><main><h1>Page not found.</h1><a href="/">Return to Yuktam →</a></main></html>')
}
if(require.main===module){
  const host=process.env.VERCEL_PROJECT_PRODUCTION_URL
  build('public',process.env.VERCEL_ENV==='production'?(process.env.PUBLIC_ORIGIN||(host?'https://'+host:'')):'')
}
module.exports=build
