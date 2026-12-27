'use strict'
;(async()=>{
  const standalone=document.documentElement.dataset.standalone==='true'
  const id=standalone?'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa':new URLSearchParams(location.search).get('id')
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))throw Error('Open the complete product link shared by its founder.')
  const base='/api/apps/'+id
  async function request(path='',body){
    const response=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Founder':'founder-v1'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
    const data=await response.json()
    if(!response.ok)throw Object.assign(Error(data.error||'Product service unavailable.'),{status:response.status})
    return data
  }
  const product=await request()
  const node=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e}
  let section,message
  function attach(){
    section=node('section');section.hidden=true;section.style.cssText='max-width:540px;margin:24px auto'
    const title=node('h2','Access your private workspace'),form=node('form'),email=node('input'),password=node('input')
    message=node('p');message.setAttribute('role','status')
    email.type='email';email.required=true;email.autocomplete='email';email.maxLength=254
    password.type='password';password.required=true;password.minLength=standalone?10:8;password.maxLength=200;password.autocomplete='current-password'
    const elabel=node('label','Email address'),plabel=node('label','Password');elabel.append(email);plabel.append(password)
    const submit=node('button','Sign in');submit.type='submit';submit.className='primary'
    const create=node('button','Create account');create.type='button'
    const cancel=node('button','Back to product');cancel.type='button'
    let signup=false
    function mode(){submit.textContent=signup?'Create account':'Sign in';create.textContent=signup?'Already have an account? Sign in':'Create account';password.autocomplete=signup?'new-password':'current-password';message.textContent=signup?'Your email is used for authentication. Product records are private to your account.':'Use your registered email and password.'}
    create.onclick=()=>{signup=!signup;mode()}
    cancel.onclick=()=>{section.hidden=true;document.getElementById('home').hidden=false;password.value=''}
    form.onsubmit=async e=>{
      e.preventDefault();submit.disabled=true;create.disabled=true
      try{
        const data=await request('/auth/'+(signup?'signup':'login'),{email:email.value.trim(),password:password.value})
        password.value=''
        if(data.confirm){signup=false;mode();message.textContent='Check your email to confirm your account, then return to this product link and sign in.';return}
        section.hidden=true;document.getElementById('home').hidden=false
        document.getElementById('open').click()
      }catch(e){message.textContent=e.message}
      finally{submit.disabled=false;create.disabled=false;password.value=''}
    }
    form.append(elabel,plabel,node('p',standalone?'Independent product account. Email is an unverified login identifier.':'Shared Yuktam sign-in. Each product keeps separate private records.'),message,submit,create,cancel)
    section.append(title,form)
    document.querySelector('main').prepend(section);mode()
  }
  function feedbackForm(){
    const section=node('section'),title=node('h2','Help improve this pilot'),form=node('form')
    const rating=node('select'),note=node('input'),consent=node('input'),ai=node('input'),submit=node('button','Share feedback'),status=node('p')
    const rl=node('label','How useful was this?'),nl=node('label','What should improve? (optional)'),cl=node('label','Share this rating and note with the product founder.')
    for(let i=1;i<=5;i++){const option=node('option',i+' / 5');option.value=String(i);rating.append(option)}
    rating.value='4';note.maxLength=400;note.placeholder='Avoid personal or sensitive details';consent.type='checkbox';consent.required=true;consent.style.width='auto';cl.append(consent);rl.append(rating);nl.append(note)
    const aiLabel=node('label','Also allow this feedback to be analyzed by the founder’s configured AI providers for product improvements (optional).')
    ai.type='checkbox';ai.style.width='auto';aiLabel.append(ai)
    submit.type='submit';submit.className='primary';status.setAttribute('role','status')
    form.onsubmit=async e=>{
      e.preventDefault();submit.disabled=true
      try{await request('/feedback',{rating:Number(rating.value),note:note.value,consent:consent.checked,aiConsent:ai.checked});status.textContent='Feedback shared. Submitting again replaces your previous feedback.'}
      catch(e){status.textContent=e.message}
      finally{submit.disabled=false}
    }
    form.append(rl,nl,cl,aiLabel,node('p','Optional. Only the rating and note are shown to the founder.'),submit,status)
    section.append(title,form);document.getElementById('workspace').append(section)
  }
  function error(text){
    section.hidden=false;document.getElementById('home').hidden=true;message.textContent=text;section.scrollIntoView()
  }
  const hosted={standalone,
    attach(){attach();feedbackForm()},error,
    async load(){
      try{return await request('/records')}catch(e){if(e.status===401){error('Sign in or create a free pilot account.');return null}throw e}
    },
    change:body=>request('/records',body),
    logout:()=>request('/auth/logout',{})
  }
  document.querySelector('link[rel=stylesheet]')?.remove()
  Venture.mount(product.spec,product.id,hosted)
  if(product.offer){
    const box=node('section'),heading=node('h2',product.offer.label),link=node('a','Continue to external checkout ↗')
    // Never inject untrusted URLs, even if an administrator modified the database.
    try{const u=new URL(product.offer.link);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!u.search&&['buy.stripe.com','rzp.io','rzp.in'].includes(u.hostname)){
      link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';link.className='primary';link.style.color='var(--accent)'
      box.append(heading,node('p','Checkout is managed by the product founder and payment provider. Workspace access is not tied to payment.'),link)
      document.getElementById('home').append(box)
    }}catch{}
  }
})().catch(e=>{const status=document.getElementById('app-status');if(status)status.textContent=e.message||'Product unavailable.'})
