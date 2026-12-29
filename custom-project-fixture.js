'use strict'
// Synthetic modular fixture, never used for production generation.
const fixture=require('./custom-code-fixture')
const lines=fixture.js.split('\n')
module.exports={files:[
 {path:'index.html',content:fixture.html},
 {path:'styles/theme.css',content:fixture.css},
 {path:'styles/responsive.css',content:'@media(max-width:600px){main{padding:16px}}'},
 {path:'scripts/data.js',content:lines.slice(0,2).join('\n')},
 {path:'scripts/actions.js',content:lines.slice(2).join('\n')}
],tests:[{action:'expectVisible',selector:'#add'},{action:'click',selector:'#add'},{action:'expectText',selector:'#count',value:'1'},{action:'expectRecords',collection:0,count:1}]}
