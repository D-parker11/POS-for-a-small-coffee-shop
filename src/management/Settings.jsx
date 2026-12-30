import {useFeedback,Loading} from '../components/Feedback.jsx'
import React,{useEffect,useState} from 'react'

async function readLogo(file){
 if(file.size>12000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error()
 const image=await createImageBitmap(file)
 try{
  const scale=Math.min(1,320/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/png')
 }finally{image.close()}
}

export default function Settings({api,t,onSave}){
 const {ask,success}=useFeedback()
 const [shop,set]=useState(null),[busy,wait]=useState(false)
 const [visible,reveal]=useState(false),[notice,status]=useState('')
 useEffect(()=>{api('settings').then(set).catch(()=>set(false))},[api])
 if(shop===null)return <Loading>{t('Loading settings…','កំពុងទាញការកំណត់…')}</Loading>
 if(!shop)return <p role="alert">{t('Reload to try again.','សូមផ្ទុកម្ដងទៀត។')}</p>
 function change(values){
  status('')
  set(old=>({...old,...values}))
 }
 function field(key){
  return {value:shop[key],onChange:e=>change({[key]:e.target.value})}
 }
 async function upload(e){
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  wait(true)
  try{change({logo:await readLogo(file)})}
  catch{status(t('Choose a JPG, PNG or WebP up to 12 MB.','សូមជ្រើស JPG, PNG ឬ WebP ត្រឹម 12 MB។'))}
  finally{wait(false)}
 }
 async function save(e){
  e.preventDefault()
  if(busy||!await ask({title:t('Save shop settings?','រក្សាទុកការកំណត់ហាង?'),
   body:shop.name+' · $1 = '+Number(shop.khr_per_usd).toLocaleString('en-US')+' ៛'+(shop.print_wifi?'\n'+t('Guest Wi-Fi details will appear on receipts and reprints.','ព័ត៌មាន Wi-Fi នឹងបង្ហាញលើបង្កាន់ដៃ។'):''),
   accept:t('Save settings','រក្សាទុក'),cancel:t('Go back','ត្រឡប់')}))return
  status('');wait(true)
  try{
   const saved=await api('settings',{...shop,khr_per_usd:Number(shop.khr_per_usd)})
   set(saved)
   reveal(false)
   onSave({name:saved.name,logo:saved.logo})
   success(t('Shop settings saved.','បានរក្សាទុកការកំណត់ហាង។'))
  }catch{status(t('Could not save. Check the fields and sign in again if needed.','រក្សាទុកមិនបាន។ សូមពិនិត្យទិន្នន័យ និងចូលម្ដងទៀត។'))}
  finally{wait(false)}
 }
 return <form onSubmit={save} className="max-w-4xl mx-auto">
 <h1 className="font-bold text-2xl mb-5">{t('Shop settings','ការកំណត់ហាង')}</h1>
 <fieldset disabled={busy} className="grid md:grid-cols-2 gap-5 min-w-0">
 <section className="access grid content-start gap-4 bg-white rounded-2xl p-5 min-w-0">
 <h2 className="text-lg font-bold">{t('Shop and receipt details','ព័ត៌មានហាង និងបង្កាន់ដៃ')}</h2>
 {shop.logo&&<div className="flex justify-between items-center">
 <img src={shop.logo} className="max-w-36 max-h-24 object-contain" alt={t('Shop logo','ឡូហ្គោហាង')}/>
 <button type="button" onClick={()=>change({logo:null})}>{t('Remove logo','លុបឡូហ្គោ')}</button></div>}
 <label className="min-w-0">{t('Logo','ឡូហ្គោ')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
 <label>{t('Shop name','ឈ្មោះហាង')}<input required maxLength={100} {...field('name')}/></label>
 <label>{t('Address','អាសយដ្ឋាន')}<textarea rows={3} className="block w-full border border-stone-300 rounded-xl p-3 mt-1" maxLength={300} {...field('address')}/></label>
 <label>{t('Phone number','លេខទូរស័ព្ទ')}<input type="tel" maxLength={50} {...field('phone')}/></label>
 </section>
 <div className="grid gap-5 content-start min-w-0">
 <section className="access bg-white rounded-2xl p-5">
 <h2 className="text-lg font-bold mb-3">{t('Exchange rate','អត្រាប្តូរប្រាក់')}</h2>
 <label>1 USD = KHR<input required type="number" inputMode="numeric" min={1} max={1000000} {...field('khr_per_usd')}/></label>
 <small>{t('Saved orders keep their rate. Riel prices stay fixed.','ការបញ្ជាទិញដែលបានរក្សាទុករក្សាអត្រាដើម។ តម្លៃរៀលនៅដដែល។')}</small>
 </section>
 <section className="bg-white rounded-2xl p-5 grid gap-4">
 <h2 className="text-lg font-bold">{t('Guest Wi-Fi','Wi-Fi សម្រាប់ភ្ញៀវ')}</h2>
 <div className="access grid gap-4">
 <label>{t('Network name','ឈ្មោះបណ្ដាញ')}<input maxLength={64} {...field('wifi_name')}/></label>
 <label>{t('Wi-Fi password','ពាក្យសម្ងាត់ Wi-Fi')}<input required={shop.print_wifi} autoComplete="new-password" type={visible?'text':'password'} maxLength={128} {...field('wifi_password')}/></label>
 </div>
 <button type="button" className="justify-self-start underline" onClick={()=>reveal(!visible)}>{visible?t('Hide password','លាក់ពាក្យសម្ងាត់'):t('Show password','បង្ហាញពាក្យសម្ងាត់')}</button>
 <label className="flex gap-3 items-center"><input className="size-5 shrink-0 accent-emerald-900" type="checkbox" checked={shop.print_wifi} onChange={e=>change({print_wifi:e.target.checked})}/>{t('Show Wi-Fi name and password on receipts and reprints','បង្ហាញឈ្មោះ និងពាក្យសម្ងាត់ Wi-Fi លើបង្កាន់ដៃ')}</label>
 <small>{t('Use your guest network only. This does not change your router settings.','ប្រើតែបណ្ដាញភ្ញៀវ។ វាមិនប្តូរការកំណត់រ៉ោតទ័រទេ។')}</small>
 </section></div>
 </fieldset>
 <div className="mt-5 flex items-center justify-end gap-4">
 {notice&&<p role="alert">{notice}</p>}
 <button className="primary" disabled={busy||!shop.name.trim()||(shop.print_wifi&&!shop.wifi_password.trim())}>{busy?<Loading>{t('Processing…','កំពុងដំណើរការ…')}</Loading>:t('Save settings','រក្សាទុកការកំណត់')}</button>
 </div></form>
}
