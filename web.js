'use strict'
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib')
const {pipeline}=require('node:stream')
const root=path.join(__dirname,'studio')
const types={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.mp4':'video/mp4','.jpg':'image/jpeg','.png':'image/png'}
function website(origin){
 const files=new Map(),redirect=new Map(Object.entries(require('./studio/aliases.json')))
 function register(route,filename){
   const ext=path.extname(filename),type=types[ext]
   if(!type)return
   const stat=fs.statSync(filename)
   let buffer
   if(ext==='.html'&&origin&&!['/sandbox-preview','/code-studio'].includes(route)){
     const canonical=origin+encodeURI(route)
     const meta='<link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'"><meta property="og:image" content="'+origin+'/media/poster.jpg">'
     buffer=Buffer.from(fs.readFileSync(filename,'utf8').replace('</head>',meta+'</head>'))
   }
   files.set(route,{filename,type,buffer,size:buffer?.length||stat.size,etag:'W/"'+stat.size+'-'+Math.floor(stat.mtimeMs)+'"'})
 }
 for(const file of fs.readdirSync(root,{recursive:true})){
   const f=file.split(path.sep).join('/')
   if(f==='workforce-ui.js'||f==='workforce.html'||/^(projects|journal)\//.test(f))continue
   if(f.endsWith('.html'))register(f==='home.html'?'/':f==='index.html'?'/studio':'/'+f.slice(0,-5),path.join(root,file))
   else if(/^(media|js)\//.test(f))register('/'+f,path.join(root,file))
   else if(/\.(css|js)$/.test(f))register('/studio/'+f,path.join(root,file))
 }
 for(const item of ['ui.js','starter.js','venture.js','builder.js','engine.js','style.css','index.html'])register(item==='index.html'?'/founder':'/'+item,path.join(__dirname,item))
 const pack=Buffer.from(require('./product-pack')())
 files.set('/product-export.js',{type:'text/javascript',buffer:pack,size:pack.length,etag:'W/"'+require('node:crypto').createHash('sha256').update(pack).digest('hex')+'"'})
 files.set('/workforce',files.get('/founder'))
 const paths=[...files].filter(([p,d])=>d.type==='text/html'&&p!=='/founder'&&p!=='/workforce'&&!['/studio','/login','/signup','/dashboard','/settings','/product-preview','/product-studio','/code-studio','/sandbox-preview','/app'].includes(p)).map(([p])=>p)
 const extra={
   '/robots.txt':['text/plain',origin?'User-agent: *\nDisallow: /api/\nDisallow: /product-studio\nDisallow: /code-studio\nDisallow: /sandbox-preview\nDisallow: /founder\nDisallow: /workforce\nSitemap: '+origin+'/sitemap.xml':'User-agent: *\nDisallow: /'],
   '/sitemap.xml':['application/xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(p=>'<url><loc>'+(origin||'http://127.0.0.1:4178')+encodeURI(p)+'</loc></url>').join('')+'</urlset>']
 }
 return function serve(req,res,pathname){
   let route
   try{route=decodeURIComponent(pathname)}catch{return false}
   if(route==='/index.html')route='/'
   if(route.length>1)route=route.replace(/\/$/,'')
   if(redirect.has(route)){res.writeHead(308,{Location:encodeURI(redirect.get(route))});res.end();return true}
   if(Object.hasOwn(extra,route)){
     const [type,body]=extra[route];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(body);return true
   }
   const d=files.get(route);if(!d)return false
   const text=d.type.startsWith('text/')
   const headers={
    'Content-Type':d.type+(text?'; charset=utf-8':''),
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Cache-Control':d.type==='text/html'?'no-store':text?'public, max-age=0, must-revalidate':'public, max-age=86400',
    ETag:d.etag,Vary:'Accept-Encoding'
   }
   if(route==='/sandbox-preview'){
     headers['Content-Security-Policy']="sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'; frame-ancestors 'self'"
     headers['X-Frame-Options']='SAMEORIGIN'
   }
   if(origin)headers['Strict-Transport-Security']='max-age=31536000'
   if(req.headers['if-none-match']===d.etag&&d.type!=='text/html'){res.writeHead(304,headers);res.end();return true}
   let start=0,end=d.size-1,status=200
   if(d.type==='video/mp4'){
     headers['Accept-Ranges']='bytes'
     if(req.headers.range){
       const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
       if(m&&m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
       else if(m&&m[2])start=Math.max(0,d.size-Number(m[2]))
       else start=d.size
       if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+d.size});res.end();return true}
       status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+d.size
     }
   }
   const accept=req.headers['accept-encoding']||''
   const codec=text&&d.size>900&&['br','gzip'].find(c=>accept.split(',').some(v=>v.trim()===c))
   if(codec)headers['Content-Encoding']=codec
   else headers['Content-Length']=end-start+1
   res.writeHead(status,headers)
   if(req.method==='HEAD'){res.end();return true}
   const source=d.buffer?require('node:stream').Readable.from([d.buffer]):fs.createReadStream(d.filename,{start,end})
   const streams=[source]
   if(codec)streams.push(codec==='br'?z.createBrotliCompress({params:{[z.constants.BROTLI_PARAM_QUALITY]:4}}):z.createGzip())
   pipeline(...streams,res,err=>{if(err&&!res.destroyed)res.destroy()})
   return true
 }
}
module.exports={website}
