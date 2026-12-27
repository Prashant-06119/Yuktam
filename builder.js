/* A restricted app compiler. The model describes data and transitions, never scripts. */
const Builder=(()=>{
  const prompt='Build a tiny single-user browser app for the chosen first feature. One central workflow with a list of records, editable status, filters, a numeric total and a goal. Choose positive concrete labels and an appropriate target. Return only this JSON shape with short strings, three unique sequential stages, and a positive number for goal: {"name":"Study tracker","item":"Assignment","metric":"Minutes","goal":120,"stages":["Planned","Studying","Done"],"action":"Add session","color":"teal"}. Color must be teal, blue, amber or violet. No HTML, code or placeholders.'
  function validate(raw){
    const str=x=>{
      if(typeof x!=='string'||!x.trim()||x.length>75||/[<>\u0000-\u001f]/.test(x))throw Error('Use short plain labels.')
      return x.trim()
    }
    if(!Array.isArray(raw?.stages)||raw.stages.length!==3||new Set(raw.stages.map(str)).size!==3)throw Error('Provide three different stages.')
    if(!Number.isFinite(raw.goal)||raw.goal<=0||raw.goal>1e9)throw Error('Provide a positive numeric goal.')
    return {name:str(raw.name),item:str(raw.item),metric:str(raw.metric),goal:raw.goal,stages:raw.stages.map(str),action:str(raw.action),color:['blue','amber','violet','teal'].includes(raw.color)?raw.color:'teal'}
  }
  function sample(r){
    const study=/student|study|exam/i.test(r.brief.idea+' '+r.brief.audience)
    const desc=r.brief.idea
    if(!study){
      const choices=[
        [/booking|appointment|tutor|waitlist|reservation/i,'Booking desk','Customer','Seats',25,['Requested','Confirmed','Attended'],'Add booking','teal'],
        [/invoice|client|freelanc|sales|leads/i,'Client pipeline','Client','Deal value (INR)',50000,['Inquiry','Proposal','Won'],'Add client','violet'],
        [/shop|inventory|stock|retail|reorder/i,'Stock room','Product','Units',250,['Low stock','Ordered','Received'],'Add product','blue'],
        [/pickup|restaurant|café|cafe|meal/i,'Pickup queue','Order','Items',100,['Queued','Ready','Collected'],'Add order','amber']
      ]
      const match=choices.find(([pattern])=>pattern.test(desc))
      if(match){
        const [,name,item,metric,goal,stages,action,color]=match
        return validate({name,item,metric,goal,stages,action,color})
      }
    }
    return validate(study?{name:'Study sessions',item:'Assignment',metric:'Minutes',goal:120,stages:['Planned','Studying','Finished'],action:'Add session',color:'teal'}:
      {name:r.brief.idea.replace(/[<>\u0000-\u001f]/g,' ').trim().slice(0,52)||'Pilot board',item:'Pilot task',metric:'Effort in hours',goal:20,stages:['Planned','In progress','Done'],action:'Add task',color:'blue'})
  }
  function transition(rows,op,id,value){
    if(op==='add'){
      if(!value.label.trim()||!Number.isFinite(value.n)||value.n<0||value.n>1e9)throw Error('Check your values.')
      return [...rows,{id,label:value.label.trim(),n:value.n,stage:0}]
    }
    if(op==='delete')return rows.filter(x=>x.id!==id)
    if(op==='move')return rows.map(x=>x.id===id?{...x,stage:(x.stage+1)%3}:x)
    if(op==='total')return rows.reduce((s,x)=>s+(x.stage===2?x.n:0),0)
  }
  async function runtime(spec,change,key,backend){
    const $=x=>document.getElementById(x)
    const make=(k,t)=>{const e=document.createElement(k);e.textContent=t;return e}
    let rows=[]
    let version=0,busy=false
    if(backend){
      $('create').disabled=true
      try{
        const data=await(await fetch('/records')).json()
        rows=data.rows;version=data.version
        $('create').disabled=false
      }catch{$('notice').textContent='Start the local server, then reload.';return}
    }else try{rows=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(rows))rows=[]}catch{}
    document.title=$('name').textContent=spec.name
    document.documentElement.style.setProperty('--accent',({blue:'#bad4ff',amber:'#ffda93',teal:'#88e8c8',violet:'#d0baff'})[spec.color])
    $('item').textContent=spec.item;$('metric').textContent=spec.metric;$('create').textContent=spec.action
    for(const stage of spec.stages)$('filter').append(make('option',stage))
    function draw(){
      $('list').replaceChildren()
      const total=change(rows,'total')
      $('progress').textContent=+total.toFixed(2)+' / '+spec.goal+' '+spec.metric+' · '+spec.stages[2]
      $('bar').value=Math.min(total/spec.goal,1)
      const visible=rows.filter(x=>(!$('filter').selectedIndex||$('filter').selectedIndex===x.stage+1)&&x.label.toLowerCase().includes($('search').value.toLowerCase()))
      for(const x of visible){
        const row=make('article',''),label=make('div',''),move=make('button','Move to '+spec.stages[(x.stage+1)%3]),del=make('button','Remove')
        label.append(make('strong',x.label),make('small',spec.stages[x.stage]+' · '+x.n+' '+spec.metric))
        move.onclick=()=>update('move',x.id)
        del.onclick=()=>{if(confirm('Remove this entry?'))update('delete',x.id)}
        row.append(label,move,del);$('list').append(row)
      }
      if(!visible.length)$('list').append(make('p',rows.length?'No matching entries.':'Create your first entry above.'))
    }
    async function update(op,id,data){
      if(busy)return
      const next=change(rows,op,id,data)
      if(backend){
        busy=true;$('create').disabled=true
        try{
          const res=await fetch('/records',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version,rows:next})})
          if(!res.ok)throw Error(res.status===409?'Changed in another tab. Reload before editing.':'Could not save. Check your entry and retry.')
          version=(await res.json()).version
          $('notice').textContent='Saved to your local database.'
        }catch(e){$('notice').textContent=e.message;return}
        finally{busy=false;$('create').disabled=false}
      }
      rows=next
      if(!backend)try{localStorage.setItem(key,JSON.stringify(rows))}catch{$('notice').textContent='Session only. Browser storage is disabled.'}
      draw();return true
    }
    $('form').onsubmit=async e=>{
      e.preventDefault()
      if(!$('title').value.trim())return
      $('filter').selectedIndex=0;$('search').value=''
      if(await update('add',Date.now(),{label:$('title').value,n:$('amount').valueAsNumber}))e.target.reset()
    }
    $('search').oninput=$('filter').onchange=draw
    draw()
  }
  function compile(raw,id,backend=false){
    const spec=validate(raw)
    if(!/^[a-z0-9-]+$/i.test(id))throw Error('Invalid app ID')
    const src='('+runtime.toString()+')('+JSON.stringify(spec)+','+transition.toString()+','+JSON.stringify('yk-app-'+id)+','+!!backend+')'
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';connect-src 'self';script-src 'unsafe-inline';style-src 'unsafe-inline';base-uri 'none';form-action 'none'"><title>Pilot</title>
<style>*{box-sizing:border-box}body{margin:auto;padding:7vh 5%;max-width:990px;background:#0d1725;color:#f8fbff;font:16px/1.5 system-ui;overflow-wrap:anywhere}h1{font-size:clamp(36px,6vw,68px);line-height:1.06;letter-spacing:-.045em;margin:20px 0}small{color:var(--accent);display:block}form,article,nav{display:flex;gap:12px;flex-wrap:wrap;align-items:end}form,article{background:#172539;padding:20px;border-radius:16px;margin:20px 0}label,article div,nav input{flex:1;min-width:140px}input,button,select{background:#0b1420;color:white;padding:12px;border:1px solid #41516a;border-radius:9px;font:inherit;max-width:100%}label input{width:100%;margin-top:6px}button{cursor:pointer}button:first-of-type{background:var(--accent);color:#0d1725}progress{width:100%;accent-color:var(--accent)}article{align-items:center}</style>
<small>PERSONAL WORKSPACE</small><h1 id="name"></h1><p id="progress"></p><progress max="1" id="bar"></progress>
<form id="form"><label><span id="item"></span><input id="title" required maxlength="160"></label><label><span id="metric"></span><input id="amount" type="number" step="0.01" min="0" max="1000000000" required></label><button id="create"></button></form>
<nav><input id="search" placeholder="Search" aria-label="Search"><select id="filter" aria-label="Filter"><option>All stages</option></select></nav><div id="list"></div><small id="notice">${backend?'Local SQLite storage':'Stored in this browser when available.'}</small><script>${src.replace(/<\/script/gi,'<\\/script')}<\/script></html>`
  }
  function qa(spec,id){
    const html=compile(spec,id)
    let rows=transition([],'add',1,{label:'Check',n:7})
    if(rows.length!==1||rows[0].stage!==0)throw Error('Creation failed')
    rows=transition(transition(rows,'move',1),'move',1)
    if(rows[0].stage!==2||transition(rows,'total')!==7||transition(rows,'delete',1).length)throw Error('Transition failed')
    if(!html.includes('id="form"'))throw Error('Build failed')
    return ['Create record','Move across stages','Calculate completed total','Remove record']
  }
  return {prompt,validate,compile,qa,sample}
})()
if(typeof module!=='undefined')module.exports=Builder
