import Settings from './Settings.jsx'
import {Barista} from './Orders.jsx'
import Products from './Products.jsx'
import React,{useEffect,useState} from 'react'

async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok) throw r.status
 return r.json()
}
function Form({mode,t,done}){
 const [error,set]=useState(null),[busy,wait]=useState(false)
 const staff=mode==='staff', setup=mode==='setup'
 const title=staff?t('Add employee','បន្ថែមបុគ្គលិក'):setup?t('Create owner account','បង្កើតគណនីម្ចាស់ហាង'):t('Staff sign in','ចូលប្រើប្រាស់')
 async function submit(e){
  e.preventDefault()
  const form=e.currentTarget
  const data=Object.fromEntries(new FormData(form))
  if(setup&&data.confirm!==data.pin) return set(t('PINs do not match','លេខ PIN មិនដូចគ្នា'))
  delete data.confirm
  wait(true)
  set(null)
  try{
   const result=await api(mode,data)
   form.reset()
   done(result)
  }catch(code){
   set(code===429?t('Try again in one minute.','សូមព្យាយាមម្ដងទៀតក្នុងមួយនាទី។'):
    code===409?t('Account already exists.','មានគណនីនេះរួចហើយ។'):
    code===401?t('Incorrect username or PIN.','ឈ្មោះ ឬ PIN មិនត្រឹមត្រូវ។'):
    t('Could not save. Check your connection and username.','សូមពិនិត្យការតភ្ជាប់ និងឈ្មោះ។'))
  }finally{wait(false)}
 }
 return <form className="access grid gap-4" onSubmit={submit}>
 <h1 className="text-2xl font-bold">{title}</h1>
 {setup&&<p>{t('Choose a private PIN for this shop. Keep it somewhere safe.','សូមជ្រើសរើសលេខ PIN សម្ងាត់សម្រាប់ហាងនេះ។')}</p>}
 <label>{t('Username','ឈ្មោះអ្នកប្រើ')}<input name="username" autoComplete={staff?'off':'username'} required minLength={2} maxLength={32} placeholder={t('2–32 characters, no spaces','២–៣២ តួអក្សរ គ្មានដកឃ្លា')}/></label>
 {staff&&<label>{t('Role','តួនាទី')}<select name="role"><option value="cashier">{t('Cashier','អ្នកគិតលុយ')}</option><option value="barista">{t('Barista','អ្នកឆុងកាហ្វេ')}</option></select></label>}
 {(setup?['pin','confirm']:['pin']).map(name=><label key={name}>{name==='pin'?t('6-digit PIN','លេខ PIN ៦ ខ្ទង់'):t('Confirm PIN','បញ្ជាក់លេខ PIN')}
 <input name={name} required type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete={mode==='login'?'current-password':'new-password'}/></label>)}
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 <button disabled={busy} className="bg-emerald-900 text-white rounded-xl">{busy?'…':title}</button>
 </form>
}
function Staff({t}){
 const [rows,list]=useState([]),[error,fail]=useState(false)
 const [edit,choose]=useState(null),[busy,wait]=useState(false),[saved,notice]=useState('')
 const roles={
  owner:[t('Owner','ម្ចាស់ហាង'),t('Use the POS, manage products and prices, manage employees and assign roles.','ប្រើ POS គ្រប់គ្រងផលិតផល តម្លៃ បុគ្គលិក និងតួនាទី។')],
  cashier:[t('Cashier','អ្នកគិតលុយ'),t('View the menu, customize drinks and manage orders and record payments. No staff or product settings.','មើលម៉ឺនុយ ជ្រើសរើសជម្រើសភេសជ្ជៈ និងគ្រប់គ្រងការបញ្ជាទិញ។')],
  barista:[t('Barista','អ្នកឆុងកាហ្វេ'),t('View tickets and mark drinks preparing or ready.','មើលបញ្ជីភេសជ្ជៈ និងកែស្ថានភាព។')]
 }
 const load=()=>api('staff').then(list).catch(()=>fail(true))
 useEffect(()=>{load()},[])
 async function update(row,patch){
  wait(true);fail(false);notice('')
  try{
   await api('staff/'+row.id,patch)
   choose(null)
   await load()
   notice(row.username+' · '+(patch.role?roles[patch.role][0]:patch.active?t('Enabled','បានបើក'):t('Disabled','បានបិទ')))
  }catch{fail(true)}finally{wait(false)}
 }
 return <section className="grid md:grid-cols-2 gap-6 items-start">
 <div className="grid gap-5">
 <div className="bg-white rounded-2xl p-6"><Form mode="staff" done={load} t={t}/></div>
 <section className="rounded-2xl bg-emerald-50 p-5">
 <h2 className="font-bold text-xl">{t('Role permissions','សិទ្ធិតាមតួនាទី')}</h2>
 {Object.entries(roles).map(([key,[name,desc]])=><p key={key} className="mt-3 text-sm"><strong className="block">{name}</strong>{desc}</p>)}
 </section></div>
 <div><h2 className="text-xl font-bold">{t('Staff accounts','គណនីបុគ្គលិក')}</h2>
 {error&&<p role="alert">{t('Refresh and sign in again.','សូមចូលម្តងទៀត។')}</p>}
 <p role="status">{saved}</p>
 {rows.map(r=><div key={r.id} className="border-b border-stone-300 py-3">
 <div className="flex flex-wrap gap-3 items-center">
 <div className="break-all mr-auto"><strong>{r.username}</strong><br/>{roles[r.role][0]} {!r.active&&t('· Disabled','· បានបិទ')}</div>
 {r.role!=='owner'&&<>
 <button disabled={busy} className="rounded-xl px-3 bg-white" onClick={()=>{notice('');choose(r)}}>{t('Change role','ប្តូរតួនាទី')}</button>
 <button disabled={busy} className="px-2" onClick={()=>update(r,{active:!r.active})}>{r.active?t('Disable','បិទ'):t('Enable','បើក')}</button></>}
 </div>
 {edit?.id===r.id&&<div className="access mt-3 bg-white rounded-xl p-4">
 <label>{t('Role','តួនាទី')}<select disabled={busy} value={edit.role} onChange={e=>choose({...edit,role:e.target.value})}>
 {['cashier','barista'].map(role=><option key={role} value={role}>{roles[role][0]}</option>)}</select></label>
 <p className="py-3">{roles[edit.role][1]}</p>
 <small>{t('Saving signs this employee out on all devices.','បន្ទាប់ពីរក្សាទុក បុគ្គលិកនេះត្រូវចូលម្តងទៀត។')}</small>
 <div className="flex gap-4 mt-3"><button disabled={busy} onClick={()=>choose(null)}>{t('Cancel','បោះបង់')}</button>
 <button className="bg-emerald-900 text-white rounded-xl px-4 disabled:opacity-40" disabled={busy||edit.role===r.role} onClick={()=>update(r,{role:edit.role})}>{t('Save role','រក្សាទុកតួនាទី')}</button></div>
 </div>}
 </div>)}</div></section>
}
export default function Access({Menu}){
 const [session,set]=useState(null),[kh,lang]=useState(false),[staff,show]=useState(false)
 const t=(en,km)=>kh?km:en
 const user=session?.user
 const [brand,branding]=useState(null)
 useEffect(()=>{
  let active=true
  if(user)api('brand').then(data=>{if(active)branding(data)}).catch(()=>{})
  return ()=>{active=false}
 },[user?.id])
 useEffect(()=>{
  let alive=true
  const check=()=>api('session').then(data=>{
   if(alive){set(data);if(!data.user)show(false)}
  }).catch(()=>{if(alive)set({error:true})})
  check()
  const id=setInterval(check,30000)
  window.addEventListener('focus',check)
  return ()=>{alive=false;clearInterval(id);window.removeEventListener('focus',check)}
 },[user?.id])
 return <div className="max-w-7xl mx-auto p-5 md:p-10" lang={kh?'km':'en'}>
 <header className="flex flex-wrap items-center gap-3 mb-8"><strong className="text-2xl mr-auto flex items-center gap-3 min-w-0">
 {brand?.logo&&<img src={brand.logo} alt="" className="max-w-24 max-h-14 object-contain"/>}
 <span className="break-all">{brand?.name||'CoffeePOS'}</span></strong>
 {user&&<span>{user.username}</span>}
 {user?.role==='owner'&&<button onClick={()=>show(staff==='settings'?false:'settings')}>{staff==='settings'?t('Menu','ម៉ឺនុយ'):t('Shop settings','ការកំណត់ហាង')}</button>}
 {user?.role==='owner'&&<button onClick={()=>show(staff==='products'?false:'products')}>{staff==='products'?t('Menu','ម៉ឺនុយ'):t('Products','ផលិតផល')}</button>}
 {user?.role==='owner'&&<button onClick={()=>show(staff===true?false:true)}>{staff===true?t('Menu','ម៉ឺនុយ'):t('Employees','បុគ្គលិក')}</button>}
 <button className="bg-white rounded-full px-4" onClick={()=>lang(!kh)}>{t('ភាសាខ្មែរ','English')}</button>
 {user&&<button onClick={()=>api('logout',{}).then(()=>{set({});show(false)}).catch(()=>alert(t('Sign out failed. Retry.','សូមព្យាយាមម្តងទៀត។')))}>{t('Sign out','ចាកចេញ')}</button>}</header>
 {!session?'…':session.error?<button onClick={()=>location.reload()}>{t('Reconnect','ភ្ជាប់ឡើងវិញ')}</button>:
 !user?<section className="mx-auto max-w-md bg-white shadow-sm rounded-3xl overflow-hidden">
 <div className="h-36 bg-cover bg-center" style={{backgroundImage:'url(/menu/3.webp)'}}/>
 <div className="p-7"><Form key={String(session.setup)} mode={session.setup?'setup':'login'} t={t} done={set}/></div></section>:
 user.role==='barista'?<Barista api={api} t={t}/>:  staff==='settings'&&user.role==='owner'?<Settings api={api} t={t} onSave={branding}/>:staff==='products'&&user.role==='owner'?<Products api={api} t={t}/>:staff&&user.role==='owner'?<Staff t={t}/>:<Menu api={api} key={user.id} user={user} kh={kh}/>}
 </div>
}
