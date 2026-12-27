'use strict'
try{
  const saved=JSON.parse(sessionStorage.getItem('yuktam-preview')||'null')
  if(!saved)throw Error('No product selected. Build a product in Founder first.')
  // Remove the founder workspace stylesheet to preserve the generated app theme.
  document.querySelector('link[rel=stylesheet]')?.remove()
  Venture.mount(saved.spec,saved.id)
}catch(e){
  document.getElementById('preview-status').textContent='Preview unavailable. Return to Founder and reopen a generated product.'
}
