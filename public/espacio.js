// Vincula las acciones a la pestaña original aunque otra cambie la cookie de sesión.
(()=>{
 const {espacio,modo}=document.currentScript.dataset
 const enviar=window.fetch.bind(window)
 window.fetch=(url,opts={})=>{
  if(typeof url==='string'&&url.startsWith('/api')){
   const headers=new Headers(opts.headers)
   headers.set('X-Espacio',espacio)
   return enviar(url,{...opts,headers}).then(r=>{
    if(r.status===401||r.status===412)location.replace('/inicio')
    return r
   })
  }
  return enviar(url,opts)
 }
 if(modo==='lab')document.addEventListener('click',e=>{
  const enlace=e.target.closest('a.labGo')
  if(!enlace)return
  e.preventDefault()
  const form=document.createElement('form')
  form.action='/dev/lado'
  form.method='post'
  const lado=document.createElement('input')
  lado.name='a'
  lado.value=new URL(enlace.href).searchParams.get('a')
  form.append(lado)
  document.body.append(form)
  form.submit()
 })
})()
