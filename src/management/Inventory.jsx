import React,{useState,useEffect,useRef} from 'react'
import {Loading,useFeedback} from '../components/Feedback.jsx'

const fmt=n=>Number(n).toLocaleString('en-US')
export function InventoryButton({api,t,active,click,icon}){
 const [low,set]=useState(0)
 useEffect(()=>{
  let live=true
  const load=()=>api('inventory/alerts').then(r=>{if(live)set(r.low)}).catch(()=>{})
  load()
  const timer=setInterval(load,10000)
  return ()=>{live=false;clearInterval(timer)}
 },[active,api])
 return <button onClick={click}>{icon}{active?t('Menu','ម៉ឺនុយ'):t('Inventory','ស្តុក')}
 {!active&&low>0&&<span className="ml-2 rounded-full bg-amber-100 text-amber-900 px-2">{low} {t('low','ជិតអស់')}</span>}</button>
}

function Quantity({label,name,value,unit,min=0}){
 return <label>{label} ({unit})<input required type="number" name={name} min={min} max="1000000000"
  defaultValue={value} step={unit==='pcs'?1:0.001} inputMode="decimal"/></label>
}

export default function Inventory({api,t}){
 const [data,set]=useState(null),[tab,view]=useState('stock'),[busy,wait]=useState(false)
 const [selected,select]=useState(0),[pid,product]=useState(0),[size,choose]=useState('all'),[unit,units]=useState('g')
 const {ask,error,success}=useFeedback()
 const latest=useRef(0)
 async function load(background=false){
  const seq=++latest.current
  try{
   const result=await api('inventory')
   if(seq===latest.current)set(result)
  }
  catch{if(seq!==latest.current)return;error(t('Cannot refresh stock. Check your connection.','មិនអាចផ្ទុកស្តុក។ សូមពិនិត្យការតភ្ជាប់។'));if(!background)set(false)}
 }
 useEffect(()=>{
  load()
  const timer=setInterval(()=>load(true),15000)
  return ()=>{clearInterval(timer);latest.current++}
 },[])
 useEffect(()=>{
  if(!selected&&data?.items.length)select(data.items[0].id)
  if(!pid&&data?.products.length)product(data.products[0].id)
 },[data,selected,pid])
 if(data===null)return <Loading>{t('Loading stock…','កំពុងទាញស្តុក…')}</Loading>
 if(!data)return <button className="primary" onClick={()=>load()}>{t('Retry','ព្យាយាមម្តងទៀត')}</button>
 const {items,products,recipes,log}=data
 const item=items.find(i=>i.id===selected)||items[0]
 const p=products.find(i=>i.id===pid)||products[0]
 const parts=recipes.filter(r=>r.product_id===p?.id)
 const current=parts.find(r=>r.ingredient_id===item?.id&&r.size===size)
 const low=items.filter(i=>i.low)
 const labels={refund:t('Refund','សងប្រាក់'),opening:t('Opening','ដើមគ្រា'),add:t('Stock in','បញ្ចូលស្តុក'),remove:t('Stock out','ដកស្តុក'),waste:t('Waste','ខូចខាត'),order:t('Order','បញ្ជាទិញ')}
 const all=t('All sizes','គ្រប់ទំហំ')
 const saveButton=title=><button className="primary" disabled={busy}>{busy?<Loading>{t('Saving…','កំពុងរក្សាទុក…')}</Loading>:title}</button>
 async function save(action,body,title,details,form){
  if(busy||!await ask({title,body:details,cancel:t('Go back','ត្រឡប់'),accept:t('Confirm','បញ្ជាក់'),danger:action==='unlink'||['remove','waste'].includes(body.reason)}))return
  wait(true)
  try{
   await api('inventory/'+action,body)
   if(form)form.reset()
   error(null)
   success(t('Inventory updated','បានកែប្រែស្តុក'))
   await load()
   if(action==='item'){units('g');view('stock')}
  }catch(code){
   error(code===409?t('Duplicate entry. Refresh before retrying.','ទិន្នន័យស្ទួន។ សូមផ្ទុកឡើងវិញ។'):
    code===400?t('Check quantities. Pieces must be whole numbers and a recipe needs a positive amount.','ពិនិត្យចំនួន។ ឯកតាដុំត្រូវជាចំនួនគត់។'):
    t('Check stock history before retrying.','សូមពិនិត្យប្រវត្តិស្តុកមុនព្យាយាមម្ដងទៀត។'))
  }finally{wait(false)}
 }
 const submit=handle=>e=>{e.preventDefault();handle(Object.fromEntries(new FormData(e.currentTarget)),e.currentTarget)}
 const pickItem=<label>{t('Ingredient','គ្រឿងផ្សំ')}<select value={item?.id} onChange={e=>select(Number(e.target.value))}>{items.map(i=><option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select></label>
 return <section className="max-w-5xl mx-auto">
 <div className="flex justify-between items-center"><h1 className="text-2xl font-bold">{t('Inventory','ស្តុក')}</h1>
 <button disabled={busy} onClick={()=>load()}>{t('Refresh','ផ្ទុកឡើងវិញ')}</button></div>
 {low.length>0&&<p className="rounded-xl bg-amber-100 text-amber-950 p-3 my-2 break-words" role="status">{t('Low or out of stock','ស្តុកជិតអស់ ឬអស់')} · {low.map(i=>i.name).join(', ')}</p>}
 <nav className="flex gap-2 flex-wrap my-4">{Object.entries({stock:t('Stock','ស្តុក'),new:t('+ Ingredient','+ គ្រឿងផ្សំ'),recipes:t('Recipes','រូបមន្ត'),log:t('History','ប្រវត្តិ')}).map(([key,name])=>
 <button key={key} disabled={busy} className={tab===key?'primary':'rounded-xl bg-white px-4'} onClick={()=>view(key)}>{name}</button>)}</nav>
 {!item&&tab!=='new'?<div className="bg-white rounded-2xl p-6">
 <h2 className="text-xl font-bold">{t('Start with your first ingredient','ចាប់ផ្តើមជាមួយគ្រឿងផ្សំដំបូង')}</h2>
 <p className="my-3">{t('Enter your actual stock, then link ingredients to drinks in Recipes.','បញ្ចូលស្តុកពិត រួចភ្ជាប់គ្រឿងផ្សំក្នុងរូបមន្ត។')}</p>
 <button className="primary" onClick={()=>view('new')}>{t('Add ingredient','បន្ថែមគ្រឿងផ្សំ')}</button></div>:<>
 {tab==='new'&&<form className="access grid gap-4 bg-white rounded-2xl p-5 max-w-md" onSubmit={submit((v,f)=>
 save('item',{name:v.name,unit,amount:+v.amount,threshold:+v.threshold},t('Add ingredient?','បន្ថែមគ្រឿងផ្សំ?'),v.name+' · '+v.amount+' '+unit,f))}>
 <label>{t('Ingredient name','ឈ្មោះគ្រឿងផ្សំ')}<input required name="name" maxLength={80} placeholder={t('Coffee beans, milk or cups','គ្រាប់កាហ្វេ ទឹកដោះគោ ឬកែវ')}/></label>
 <label>{t('Unit','ឯកតា')}<select value={unit} onChange={e=>units(e.target.value)}>
 <option value="g">{t('Grams','ក្រាម')} (g)</option><option value="ml">{t('Millilitres','មីលីលីត្រ')} (ml)</option><option value="pcs">{t('Pieces','ដុំ')} (pcs)</option></select></label>
 <Quantity label={t('Opening quantity','ស្តុកដើម')} name="amount" unit={unit}/>
 <Quantity label={t('Low stock alert at','ព្រមាននៅសល់')} name="threshold" unit={unit}/>
 {saveButton(t('Add ingredient','បន្ថែមគ្រឿងផ្សំ'))}</form>}
 {tab==='stock'&&<div className="grid md:grid-cols-2 gap-5 items-start">
 <div className="grid gap-2">{items.map(i=><button key={i.id} className={'bg-white rounded-xl p-4 flex items-center justify-between text-left gap-2 '+(i.id===item.id?'ring-2 ring-emerald-800':'')} onClick={()=>select(i.id)}>
 <span className="break-all">{i.name}<small className="block">{t('Alert at','ព្រមាន')} {fmt(i.threshold)} {i.unit}</small></span>
 <strong className={i.low?'text-red-800':''}>{fmt(i.balance)} {i.unit}</strong></button>)}</div>
 <div className="access bg-white rounded-2xl p-5" key={item.id}><h2 className="font-bold text-xl break-all">{item.name}</h2>
 <form className="grid gap-3 mt-4" onSubmit={submit((v,f)=>save('move',{id:item.id,reason:v.reason,amount:+v.amount,note:v.note,token:crypto.randomUUID()},labels[v.reason]+'?',item.name+' · '+v.amount+' '+item.unit,f))}>
 <select name="reason" aria-label={t('Stock action','ប្រភេទប្រតិបត្តិការ')}>{['add','remove','waste'].map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
 <Quantity label={t('Quantity','បរិមាណ')} name="amount" unit={item.unit} min={item.unit==='pcs'?1:0.001}/>
 <label>{t('Note (optional)','កំណត់ចំណាំ')}<input name="note" maxLength={160}/></label>
 {saveButton(t('Update stock','កែប្រែស្តុក'))}</form>
 <form className="grid gap-3 mt-5 border-t pt-4" onSubmit={submit(v=>save('threshold',{id:item.id,threshold:+v.threshold},t('Change alert?','កែការព្រមាន?'),item.name+' · '+v.threshold+' '+item.unit))}>
 <Quantity label={t('Low stock alert at','ព្រមាននៅសល់')} name="threshold" value={item.threshold} unit={item.unit}/>
 {saveButton(t('Save alert','រក្សាទុកការព្រមាន'))}</form></div></div>}
 {tab==='recipes'&&p&&<div className="grid md:grid-cols-2 gap-5 items-start">
 <div className="access bg-white rounded-2xl p-5">
 <label>{t('Menu product','ផលិតផល')}<select value={p.id} onChange={e=>{product(Number(e.target.value));choose('all')}}>{products.map(q=><option key={q.id} value={q.id}>{t(q.name,q.kh)}</option>)}</select></label>
 {pickItem}
 <label>{t('Size','ទំហំ')}<select value={size} onChange={e=>choose(e.target.value)}><option value="all">{all}</option>
 {p.category_id!==4&&['S','M','L'].map(s=><option key={s}>{s}</option>)}</select></label>
 <form className="grid gap-3 mt-4" key={[p.id,item.id,size,current?.amount,current?.per_shot].join(':')} onSubmit={submit(v=>save('recipe',{id:item.id,product:p.id,size,amount:+v.amount,shot:Number(v.shot||0)},t('Save recipe ingredient?','រក្សាទុកគ្រឿងផ្សំ?'),t(p.name,p.kh)+' · '+(size==='all'?all:size)+' · '+item.name+' '+v.amount+' '+item.unit+(+v.shot?' + '+v.shot+' '+item.unit+' / '+t('shot','ស្ហត'):'')))}>
 <Quantity name="amount" label={t('Per item','ក្នុងមួយមុខ')} value={current?.amount} unit={item.unit}/>
 {[1,2].includes(p.category_id)&&<Quantity name="shot" label={t('Additional per extra shot','បន្ថែមក្នុងមួយស្ហត')} value={current?.per_shot??0} unit={item.unit}/>}
 {saveButton(current?t('Update ingredient','កែគ្រឿងផ្សំ'):t('Add to recipe','បន្ថែមក្នុងរូបមន្ត'))}</form></div>
 <div><h2 className="text-xl font-bold">{t(p.name,p.kh)}</h2>
 <p className="my-3">{t('A size-specific amount replaces the all-sizes amount for that ingredient. Stock is deducted when sent to the barista.','បរិមាណតាមទំហំជំនួសបរិមាណទូទៅ។ ស្តុកត្រូវបានកាត់ពេលផ្ញើទៅអ្នកឆុងកាហ្វេ។')}</p>
 {!parts.length&&<p className="bg-amber-100 p-3 rounded-xl">{t('No recipe yet. This product uses no tracked stock.','មិនទាន់មានរូបមន្ត។ ផលិតផលនេះមិនកាត់ស្តុកទេ។')}</p>}
 {parts.map(r=>{
 const i=items.find(a=>a.id===r.ingredient_id)
 return <div className="bg-white rounded-xl p-3 mb-2 flex justify-between gap-3" key={i.id+r.size}>
 <button className="text-left break-all" onClick={()=>{select(i.id);choose(r.size)}}>{i.name} · {r.size==='all'?all:r.size}<br/>{fmt(r.amount)} {i.unit} {Number(r.per_shot)>0&&'+ '+fmt(r.per_shot)+' '+i.unit+' / '+t('shot','ស្ហត')}</button>
 <button className="text-red-800" disabled={busy} onClick={()=>save('unlink',{id:i.id,product:p.id,size:r.size},t('Remove from recipe?','លុបពីរូបមន្ត?'),i.name+' · '+r.size)}>{t('Remove','លុប')}</button></div>
 })}</div></div>}
 {tab==='log'&&<section className="grid gap-2"><h2>{t('Latest 60 stock changes','ការផ្លាស់ប្តូរស្តុកចុងក្រោយ ៦០')}</h2>
 {log.map(l=>{
 const i=items.find(a=>a.id===l.ingredient_id)
 return <div className="flex items-center justify-between bg-white rounded-xl p-3 gap-3" key={l.id}>
 <div className="break-all">{i.name} · {labels[l.reason]} {l.order_id?'#'+l.daily_no+' · '+l.day:l.username}
 <small className="block">{new Date(l.created_at).toLocaleString('en-GB',{timeZone:'Asia/Phnom_Penh'})} {l.note}</small></div>
 <strong className="whitespace-nowrap">{l.delta>0?'+':''}{fmt(l.delta)} {i.unit}</strong></div>
 })}</section>}
 </>}
 </section>
}
