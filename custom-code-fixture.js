'use strict'
// Test fixture only. Never used to generate a customer project.
module.exports={
 html:'<main><h1>Session planner</h1><button id="add">Add session</button><p id="count">0</p><button id="fail">Test failure</button></main>',
 css:'main { max-width: 720px; margin: auto; padding: 24px; font: 18px sans-serif; color: #182342; } button { padding: 12px; }',
 js:`const count=document.getElementById('count');
 async function refresh(){const r=await Yuktam.records();count.textContent=String(r.rows[0].length);return r;}
 document.getElementById('add').onclick=async()=>{const r=await refresh();await Yuktam.change({rev:r.rev,collection:0,op:'add',values:['Physics',30,'2026-12-28','Planned']});await refresh();};
 document.getElementById('fail').onclick=()=>{throw Error('fixture failure')};
 refresh().catch(e=>{count.textContent=e.message});`
}
