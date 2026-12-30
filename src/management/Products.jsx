import {useFeedback,Loading} from '../components/Feedback.jsx'
import React,{useEffect,useState} from 'react'
import {Photo,money} from '../register/Drink.jsx'
import {unitPrice} from '../../shared/cart.js'

async function resize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000) throw Error()
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 const side=Math.min(image.width,image.height)
 canvas.width=canvas.height=Math.min(side,640)
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,canvas.width,canvas.height)
 image.close()
 return canvas.toDataURL('image/jpeg',0.84)
}

function Editor({item,t,categories,save,cancel}){
 const [category,setCategory]=useState(item.category_id)
 const [photo,setPhoto]=useState(item.photo)
 const {ask}=useFeedback()
 const [busy,wait]=useState(false),[error,fail]=useState('')
 async function upload(e){
  const file=e.target.files[0]
  if(!file)return
  wait(true);fail('')
  try{setPhoto(await resize(file))}
  catch{fail(t('Choose a JPG, PNG or WebP under 12 MB.','ជ្រើសរើស JPG, PNG ឬ WebP ក្រោម 12 MB'))}
  finally{wait(false)}
 }
 async function submit(e){
  e.preventDefault()
  if(busy)return
  const fields=new FormData(e.currentTarget)
  if(!fields.get('name').trim()||!fields.get('kh').trim())return fail(t('Enter both product names.','សូមបញ្ចូលឈ្មោះទាំងពីរ។'))
  if(item.id&&!await ask({title:t('Update product?','កែប្រែផលិតផល?'),
   body:fields.get('name')+' · '+['S','M','L'].filter(k=>fields.has(k)).map(k=>k+' '+money(Number(fields.get(k)))).join(' / ')+
   (fields.has('active')?'':'\n'+t('This product will be hidden from the menu.','ផលិតផលនឹងត្រូវលាក់ពីម៉ឺនុយ។')),
   danger:!fields.has('active'),accept:t('Save changes','រក្សាទុក'),cancel:t('Go back','ត្រឡប់')}))return
  wait(true);fail('')
  try{
   await save({id:item.id,category_id:category,photo,name:fields.get('name'),kh:fields.get('kh'),
    active:fields.has('active'),price_khr:Number(fields.get('S')),medium_khr:Number(fields.get('M')),large_khr:Number(fields.get('L'))})
  }catch{fail(t('Save failed. Check both names, prices and your connection.','រក្សាទុកមិនបាន។ ពិនិត្យឈ្មោះ តម្លៃ និងការតភ្ជាប់។'))}
  finally{wait(false)}
 }
 return <form onSubmit={submit} className="access mx-auto max-w-xl bg-white rounded-3xl p-6 grid gap-4">
 <h1 className="text-2xl font-bold">{item.id?t('Edit product','កែប្រែផលិតផល'):t('New product','ផលិតផលថ្មី')}</h1>
 <div className="flex gap-4 items-center">
 <div className="w-24 shrink-0 overflow-hidden rounded-xl"><Photo id={item.id} photo={photo}/></div>
 <label className="min-w-0">{t('Product photo','រូបភាពផលិតផល')}
 <input type="file" disabled={busy} accept="image/jpeg,image/webp,image/png" onChange={upload}/></label></div>
 {photo&&<button type="button" disabled={busy} onClick={()=>setPhoto(null)}>{t('Remove uploaded photo','លុបរូបភាពដែលបានបញ្ចូល')}</button>}
 <label>{t('English name','ឈ្មោះអង់គ្លេស')}<input name="name" required maxLength={100} defaultValue={item.name}/></label>
 <label>{t('Khmer name','ឈ្មោះខ្មែរ')}<input name="kh" required maxLength={100} defaultValue={item.kh}/></label>
 <label>{t('Category','ប្រភេទ')}<select value={category} onChange={e=>setCategory(Number(e.target.value))}>
 {categories.map(c=><option key={c.id} value={c.id}>{t(c.name,c.kh)}</option>)}</select></label>
 <div className="flex gap-3">{(category===4?['S']:['S','M','L']).map(size=>
 <label className="flex-1" key={size}>{category===4?t('Price','តម្លៃ'):size} (៛)
 <input name={size} type="number" inputMode="numeric" min="1" max="2147483647" required defaultValue={item.id?unitPrice(item,size):''}/></label>)}</div>
 <label className="flex items-center gap-2"><input style={{width:20,height:20,margin:0}} type="checkbox" name="active" defaultChecked={item.active}/>{t('Available on menu','បង្ហាញលើម៉ឺនុយ')}</label>
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 <div className="flex gap-4"><button type="button" disabled={busy} onClick={cancel}>{t('Cancel','បោះបង់')}</button>
 <button disabled={busy} className="flex-1 bg-emerald-900 text-white rounded-xl">{busy?<Loading>{t('Processing…','កំពុងដំណើរការ…')}</Loading>:t('Save product','រក្សាទុកផលិតផល')}</button></div>
 </form>
}

function ShotPrice({value,api,t,onSave}){
 const {ask}=useFeedback()
 const [busy,wait]=useState(false),[error,fail]=useState(false)
 async function submit(e){
  e.preventDefault()
  const shot_khr=Number(new FormData(e.currentTarget).get('price'))
  if(busy||!await ask({title:t('Change shot price?','ប្តូរតម្លៃស្ហត?'),body:money(value)+' → '+money(shot_khr),
    accept:t('Save price','រក្សាទុកតម្លៃ'),cancel:t('Go back','ត្រឡប់')}))return
  wait(true);fail(false)
  try{onSave(await api('products/shot-price',{shot_khr}))}
  catch{fail(true)}
  finally{wait(false)}
 }
 return <form onSubmit={submit} className="bg-emerald-50 rounded-xl p-4 mb-4">
  <label className="font-bold" htmlFor="shot-price">{t('Price per extra espresso shot (៛)','តម្លៃអេស្ព្រេសូបន្ថែមក្នុងមួយស្ហត (៛)')}</label>
  <div className="flex gap-3 my-2">
   <input className="rounded-xl bg-white p-3 min-w-0 flex-1" id="shot-price" name="price" type="number" inputMode="numeric" required min="0" max="2147483647" defaultValue={value}/>
   <button disabled={busy} className="bg-emerald-900 text-white px-4 rounded-xl">{busy?<Loading>{t('Saving…','កំពុងរក្សាទុក…')}</Loading>:t('Save price','រក្សាទុកតម្លៃ')}</button>
  </div>
  <small>{t('Applies to new hot and iced coffees. Existing cart items keep their price.','អនុវត្តចំពោះកាហ្វេក្តៅ និងកាហ្វេទឹកកកថ្មី។ ទំនិញក្នុងកន្ត្រករក្សាតម្លៃដើម។')}</small>
  {error&&<p role="alert">{t('Price not saved. Try again.','មិនអាចរក្សាទុកតម្លៃបានទេ។')}</p>}
 </form>
}

export default function Products({api,t}){
 const [data,set]=useState(null),[item,edit]=useState(null)
 const {success:status}=useFeedback()
 useEffect(()=>{api('products').then(set).catch(()=>set(false))},[])
 if(data===null)return <Loading>{t('Loading products…','កំពុងទាញផលិតផល…')}</Loading>
 if(!data)return <p>{t('Reload to retry.','សូមផ្ទុកទំព័រឡើងវិញ។')}</p>
 async function save(product){
  const {id}=await api('products',product)
  const row={...product,id}
  const items=product.id?data.items.map(i=>i.id===id?row:i):[...data.items,row]
  set({...data,items});edit(null)
  status((product.id?t('Product updated','បានកែប្រែផលិតផល'):t('Product added','បានបន្ថែមផលិតផល'))+' · '+t(row.name,row.kh))
 }
 function open(row){status('');edit(row);window.scrollTo(0,0)}
 if(item)return <Editor item={item} categories={data.categories} t={t} save={save} cancel={()=>edit(null)}/>
 return <section className="max-w-3xl mx-auto">
 <div className="flex justify-between items-center mb-4"><h1 className="text-2xl font-bold">{t('Products','ផលិតផល')}</h1>
 <button className="rounded-xl px-4 bg-emerald-900 text-white" onClick={()=>open({active:true,photo:null,category_id:1})}>{t('+ Add product','+ បន្ថែមផលិតផល')}</button></div>
 <ShotPrice value={data.shot_khr} api={api} t={t} onSave={result=>{
  set(current=>({...current,...result}))
  status(t('Shot price saved','បានរក្សាទុកតម្លៃ')+' · '+money(result.shot_khr))
 }}/>

 {data.items.map(i=><button key={i.id} onClick={()=>open(i)} className="flex w-full items-center text-left gap-4 bg-white rounded-xl my-2 p-3">
 <span className="w-16 shrink-0 rounded-lg overflow-hidden"><Photo id={i.id} photo={i.photo}/></span>
 <span className="flex-1 break-words min-w-0"><strong>{t(i.name,i.kh)}</strong>
 {!i.active&&<span className="text-amber-800"> · {t('Hidden','បានលាក់')}</span>}
 <small className="block">{i.category_id===4?money(i.price_khr):['S','M','L'].map(s=>s+' '+money(unitPrice(i,s))).join(' · ')}</small></span>
 <span>{t('Edit','កែប្រែ')}</span></button>)}</section>
}
