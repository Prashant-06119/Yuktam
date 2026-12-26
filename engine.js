/* Same orchestration contract for the offline browser and the Node worker. */
const Forge = (() => {
  const roles = [
    ['Researcher','Rank your sources and identify gaps.', 'Summarize the strongest problem signal and the biggest missing evidence. Cite an applicable supplied source ID like [S1] for each observed fact. Explicitly flag assumptions.'],
    ['Product lead','Scope one feature for the first release.', 'Based on the researcher, choose a narrow user job and one concrete feature. Supply a pass/fail test and an explicit exclusion.'],
    ['Pricing analyst','Calculate break-even and test a price.', 'Use the supplied computed economics as authoritative. Suggest a concrete paid experiment and a cost risk. Do not change the numbers or assume customers exist.'],
    ['Launch planner','Design a seven-day demand test.', 'Propose a seven-day manual pilot for the chosen feature. Specify recruitment, a non-leading question and a numerical decision rule. Do not claim the pilot happened.'],
    ['Copywriter','Draft a downloadable landing page.', 'Write credible landing page copy consistent with the approved plan. Use plain language and a short product-specific headline. Describe a pilot. Avoid unsupported claims, invented results and fake urgency.']
  ]
  const fields = [
    ['Assessment','Missing evidence'],['First feature','Acceptance test','Out of scope'],
    ['Price test','Cost risk'],['Recruitment','Interview question','Pilot','Decision rule'],
    ['Headline','Description','Invitation']
  ]
  const books = [
    ['study student students college school exam preparation revision JEE NEET focus study timetable learning homework distraction education पढ़ाई class lessons career syllabus productivity pomodoro',
      'a distraction-free study session','Turn one assignment into a timed focus session and record what was completed.','Start a 25-minute session, leave and return, then see the remaining time and one completion record.','App blocking and course recommendations','a class or exam preparation group','Finish one study session on three different days','Finish the study session you planned.'],
    ['invoice invoices freelance freelancers clients billing payment payments proposal agency crm client management projects leads outreach sales proposals followup followups cashflow',
      'a client follow-up','Show overdue client actions and draft the next follow-up for review.','Add a due date in the past, see the client in Overdue, and approve a draft without sending it.','Automated sending and payment collection','a freelance or agency owners’ group','Review at least two overdue items and use one draft','Keep client follow-ups from slipping.'],
    ['booking bookings appointment appointments salon clinics doctor dentist calendar patients schedule reservations reschedule yoga coaches slots',
      'an appointment request','Show one provider’s available slots and let a visitor request one.','Two visitors select the same time. Only one request reserves that slot.','Payments and external calendar sync','a local network of service providers','Process three appointment requests and count conflicts','Make the next booking easier.'],
    ['recycling waste eco garbage citizen litter civic cleanup municipal pollution complaint report trash plastic compost sustainability',
      'a local waste report','Collect one location description and waste type, then show a reference number with status.','Submit a report, update it as staff and see the new status under the same reference.','City-wide routing and reward points','a neighbourhood association','Track one report from submission to a confirmed update','See what happens after you report waste.'],
    ['inventory stock retail shop ecommerce store sellers orders products shopkeepers kirana supply sales groceries restaurant food items',
      'a stock check','List items below their reorder threshold and prepare a restock list.','Reduce one item below its threshold and verify it appears exactly once on the list.','Supplier integrations and automated purchasing','a local merchants’ group','Check the list before placing two real orders','Know what needs restocking.'],
    ['hiring hire jobs job resumes resume career interviews hiring recruiters candidates employment applications portfolio internship internships',
      'a job application','Turn a job description into a skills checklist linked to evidence in a résumé.','Paste one role and a résumé and confirm missing skills are marked as gaps, never invented.','Auto-applying and applicant scoring','a job seekers’ community','Review the checklist before submitting two applications','Find the gaps before you apply.'],
    ['founder founders startup startups saas entrepreneur entrepreneur validation business builder mvp competitor research market agent agents',
      'a startup validation decision','Turn one founder brief and source notes into a testable offer with a decision rule.','Submit a brief without evidence and confirm the report explicitly flags the missing evidence.','Autonomous deployment and paid advertising','a founder community','Run one experiment and return with a customer response','Test the idea before building the business.']
  ]
  const stop = new Set('an the to for and is by of on or that at a in with my our we who you this want build app platform ai based using help users helps can from your mobile tool how'.split(' '))
  function tokens(s){return s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}\p{M}]+/gu)?.filter(w=>w.length>1&&!stop.has(w))||[]}
  function select(brief){
    const words=new Set(tokens(brief.idea+' '+brief.audience))
    const top=books.map(b=>[tokens(b[0]).filter(t=>words.has(t)).length,b]).sort((a,b)=>b[0]-a[0])[0]
    const subject=brief.idea.slice(0,110)
    return top[0]?top[1].slice(1):['the proposed task','Offer a manual trial of “'+subject+'”. Collect one request, prepare the result by hand and let the requester rate it.','A participant submits one real request and can accept the result or specify one change.','Accounts, automation and integrations','an opt-in group for '+brief.audience,'Submit a real request and ask for a second result','Try a guided pilot for '+brief.audience.slice(0,55)+'.']
  }
  function evidence(b){
    const docs=b.notes.split(/\n/).map(x=>x.trim()).filter(Boolean).map((text,i)=>({id:'S'+(i+1),text,terms:tokens(text)}))
    const query=[...new Set(tokens(b.idea+' '+b.audience))]
    const df=query.map(t=>docs.filter(d=>d.terms.includes(t)).length)
    // BM25 ranking over the provided notes only. Never infer truth from relevance.
    const avg=docs.reduce((a,d)=>a+d.terms.length,0)/docs.length||1
    return docs.map(d=>({id:d.id,text:d.text,score:query.reduce((s,t,i)=>{
      const f=d.terms.filter(x=>x===t).length
      return s+Math.log(1+(docs.length-df[i]+.5)/(df[i]+.5))*f*2.2/(f+1.2*(.25+.75*d.terms.length/avg))
    },0)})).sort((x,y)=>y.score-x.score).filter(d=>d.score>0).slice(0,5).map(({id,text})=>({id,text}))
  }
  function money(b){
    const cash=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})
    const p=Math.round(b.price*100),v=Math.round(b.cost*100),f=Math.round(b.fixed*100),m=p-v
    return {'Monthly price':cash(p/100),'Contribution per customer':cash(m/100)+' after '+cash(v/100)+' variable cost',
      'Break-even':m>0?Math.ceil(f/m)+' paying customers at '+cash(f/100)+' fixed cost per month':'No positive contribution. Increase price or cut variable costs before scaling.'}
  }
  function validate(b){
    if(!b||typeof b!=='object')throw Error('Missing brief.')
    const clean={}
    for(const [key,min,max] of [['idea',10,750],['audience',2,150],['notes',0,5000]]){
      if(typeof b[key]!=='string'||b[key].trim().length<min||b[key].length>max)throw Error('Check '+key+' ('+min+'–'+max+' characters).')
      clean[key]=b[key].trim()
    }
    for(const key of ['price','cost','fixed']){
      const n=b[key]
      if(!Number.isFinite(n)||n<0||n>10000000||Math.abs(n*100-Math.round(n*100))>.00001)throw Error('Enter a valid monthly amount in rupees.')
      clean[key]=n
    }
    if(clean.price===0)throw Error('Enter a positive trial price.')
    return clean
  }
  function check(i,answer,refs){
    const keys=fields[i]
    if(!answer||typeof answer!=='object'||Object.keys(answer).length!==keys.length||keys.some(k=>typeof answer[k]!=='string'||!answer[k].trim()||answer[k].length>1200))throw Error('Agent output did not match the required fields.')
    const ids=Object.values(answer).join(' ').match(/\[S\d+\]/g)||[]
    if(ids.some(id=>!refs.some(r=>'['+r.id+']'===id))||(!i&&refs.length&&!ids.length))throw Error('Source references missing or unknown. Review notes and retry.')
    return Object.fromEntries(keys.map(k=>[k,answer[k].trim()]))
  }
  function local(i,b,refs,prior){
    const [job,feature,accept,cut,group,action,title]=select(b)
    const data=[
      [refs.length?'Review '+refs.map(x=>'['+x.id+']').join(', ')+' for evidence about '+job+'. Keyword overlap alone does not establish demand.':'No matching source notes. Treat the need for '+job+' as a hypothesis.',
       'Ask '+b.audience+' for the last example, the workaround used and its cost. Record a concrete commitment before assuming demand.'],
      [feature,accept,cut],
      ['Offer a manually delivered pilot to five people at '+money(b)['Monthly price']+' per month. Count paid commitments separately from expressions of interest.',
       b.price<=b.cost?'Each additional customer contributes zero or less. Try a smaller scope first.':'Track support time, model usage and payment fees per trial. Recalculate with observed costs.'],
      ['Days 1–2 · Recruit five volunteers from '+group+'. Ask permission before contacting anyone.',
       'Walk me through the last time you handled '+job+'. What did you do, how long did it take and what did you pay?',
       'Days 3–6 · '+(prior[1]?.['First feature']||feature)+' Success event — '+action.toLowerCase()+'.',
       'Day 7 · Continue only if 3 of 5 complete the task and 2 agree to pay '+money(b)['Monthly price']+' monthly. Otherwise revisit the audience or task. A small pilot is directional.'],
      [title,'A small pilot for '+b.audience+'. '+(prior[1]?.['First feature']||feature),
       'Interested in a trial at '+money(b)['Monthly price']+' a month? Tell us about the last time you handled '+job+'.']
    ][i]
    return Object.fromEntries(fields[i].map((k,n)=>[k,data[n]]))
  }
  // Only these two side-effect-free tools may be called, once per eligible role.
  function tool(i,request,ctx,b){
    if(i===0&&request.tool==='search_notes'&&typeof request.query==='string'&&request.query.trim()&&request.query.length<=160){
      const hits=evidence({...b,idea:request.query,audience:''})
      for(const hit of hits)if(!ctx.matchedNotes.some(x=>x.id===hit.id))ctx.matchedNotes.push(hit)
      return {tool:'search_notes',query:request.query,found:hits.map(x=>x.id)}
    }
    if(i===2&&request.tool==='compare_prices'&&Array.isArray(request.prices)&&request.prices.length>=1&&request.prices.length<=3){
      return {tool:'compare_prices',alternatives:request.prices.map(price=>money(validate({...b,price})))}
    }
    throw Error('Agent output requested an invalid tool or parameter.')
  }
  function create(brief,mode='Offline'){
    return {id:globalThis.crypto.randomUUID(),created:Date.now(),brief:validate(brief),mode,status:'running',steps:[],usage:[],error:''}
  }
  async function advance(run,ask){
    if(run.status!=='running')return
    const i=run.steps.length,b=run.brief,refs=evidence(b),prior=run.steps
    for(const x of run.web||[])refs.push(x)
    for(const x of run.sources||[])if(!refs.some(y=>y.id===x.id))refs.push(x)
    const context={brief:{...b,notes:undefined},matchedNotes:refs,prior,economics:money(b)}
    const result=ask?await ask(i,context):local(i,b,refs,prior)
    if(run.status!=='running')return
    const answer=check(i,result,refs)
    if(i===0){
      run.sources=refs
      answer['Evidence status']=refs.length?'Supplied or retrieved excerpts. Relevance ranked locally. Verify each claim.':'No relevant excerpts. Demand is unverified.'
      for(const r of refs)answer['['+r.id+']']=r.text
    }
    if(context.toolResult?.tool==='compare_prices'){
      answer['Alternative price scenarios']=context.toolResult.alternatives.map(row=>row['Monthly price']+' — '+row['Break-even']).join('\n')
    }
    prior.push(i===2?{...money(b),...answer}:answer)
    if(i===3)run.status='review'
    if(i===4)run.status='complete'
  }
  function report(r){
    return ['YUKTAM • Founder report',new Date(r.created).toISOString(),r.mode+' / '+r.status,r.brief.idea,'Audience — '+r.brief.audience,
      (r.researchStatus||'No live web search.')+' Proposed pilot only. No outreach or sales. Costs are assumptions. Check claims before sharing.',
      r.app?'Prototype — '+r.app.name+' · '+r.checks.join(', '):'',...(r.plan?r.sources||[]:[]).map(s=>'['+s.id+'] '+s.text),...r.steps.map((step,i)=>[(r.labels?.[i]||roles[i][0]).toUpperCase(),...Object.entries(step).map(([k,v])=>k+'\n'+v)].join('\n\n'))].join('\n\n')
  }
  return {tool,roles,fields,create,advance,report,check,money,evidence,validate}
})()
if(typeof module!=='undefined')module.exports=Forge
