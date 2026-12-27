import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
import {Drink,Photo,money} from './Drink.jsx'
import {addItem,changeQty,shotCount,shotKhr} from './cart.js'
import {readDraft,writeDraft} from './draft.js'
import Access from './Access.jsx'
function App({user,kh}){
 const [draft]=useState(()=>readDraft(undefined,user.role==='owner'?'owner':user.id))
 const [saved,status]=useState(draft.ok)

 const [items,set]=useState([]),[err,fail]=useState(false)
 const [cat,filter]=useState(0),[cart,save]=useState(draft.cart)
 useEffect(()=>{
   if(cart!==draft.cart) status(writeDraft(cart,undefined,user.role==='owner'?'owner':user.id))
 },[cart,draft])
 const t=(en,km)=>kh?km:en
 useEffect(()=>{fetch('/api/menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>fail(true))},[])
 const categories=[...new Map(items.map(i=>[i.category_id,t(i.category,i.category_kh)]))]
 const [drink,select]=useState(null)
 const lines=Object.values(cart)
 const total=lines.reduce((n,i)=>n+i.unit*i.qty,0)
 const change=(key,n)=>save(c=>changeQty(c,key,n))
 function add(item,size,sugar,shot){
   save(c=>addItem(c,item,size,sugar,shot))
   select(null)
 }
 return <main  lang={kh?'km':'en'}>
 {drink&&<Drink item={drink} t={t} close={()=>select(null)} add={add}/>}
 <div className="grid md:grid-cols-[1fr_320px] gap-6"><section>
 <h1 className="text-3xl font-bold mb-5">{t('Menu','ម៉ឺនុយ')}</h1>
 <nav className="flex gap-2 flex-wrap mb-6">{[[0,t('All','ទាំងអស់')],...categories].map(([id,name])=>
 <button key={id} onClick={()=>filter(id)} className={'px-4 rounded-full '+(cat===id?'bg-emerald-900 text-white':'bg-white')}>{name}</button>)}</nav>
 {err?t('Menu unavailable. Reload to retry.','មិនអាចបង្ហាញម៉ឺនុយបានទេ'):null}
 <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{items.filter(i=>!cat||i.category_id===cat).map(i=>
 <button key={i.id} onClick={()=>i.category_id===4?add(i):select(i)} className="text-left overflow-hidden rounded-2xl bg-white shadow-sm hover:ring-2 ring-emerald-700">
 <Photo photo={i.photo} id={i.id}/><span className="block p-3"><span className="float-right text-xl text-emerald-800">+</span>
 <strong className="block mb-1">{t(i.name,i.kh)}</strong>{money(i.price_khr)} <small>${(i.price_khr/i.rate).toFixed(2)}</small></span></button>)}</div></section>
 <aside className="bg-white rounded-3xl p-5 self-start"><h2 className="text-xl font-bold mb-5">{t('Practice order','ការបញ្ជាទិញសាកល្បង')}</h2>
 {!lines.length&&t('Tap a product to begin.','ចុចលើផលិតផលដើម្បីចាប់ផ្តើម')}
 {lines.map(i=><div key={i.key} className="border-b border-stone-200 py-2">{t(i.name,i.kh)}
 {i.size&&<small className="block text-emerald-800">{i.size} · {t("Sugar","ស្ករ")} {i.sugar}%{shotCount(i)>0&&<span className="block">{t('Extra shots','បន្ថែមអេស្ព្រេសូ')} · {shotCount(i)} × {money(shotKhr(i))} = +{money(shotCount(i)*shotKhr(i))} {t('per cup','ក្នុងមួយកែវ')}</span>}</small>}
 <div className="flex items-center justify-between"><button className="w-11" onClick={()=>change(i.key,-1)}>−</button>{i.qty}<button className="w-11" onClick={()=>change(i.key,1)}>+</button>{money(i.qty*i.unit)}</div></div>)}
 <div className="font-bold text-xl mt-6">{t('Total','សរុប')} · {money(total)}</div>
 {items.length>0&&<p>${(total/items[0].rate).toFixed(2)} · $1 = {money(items[0].rate)}</p>}
 <button onClick={()=>save({})} className="my-4 w-full rounded-xl bg-emerald-900 text-white">{t('Clear order','លុបការបញ្ជាទិញ')}</button>
 <small role="status" className={saved?'':'text-red-700'}>{!saved
 ?t('Check your cart. Browser storage unavailable or draft unreadable.','សូមពិនិត្យការបញ្ជាទិញ។ មានបញ្ហាក្នុងការរក្សាទុក។')
 :lines.length?t('Practice cart saved in this browser.','បានរក្សាទុកការបញ្ជាទិញសាកល្បងក្នុងកម្មវិធីរុករកនេះ។')
 :t('Practice only · No payment taken','សាកល្បងប៉ុណ្ណោះ · មិនទាន់បង់ប្រាក់')}</small></aside></div></main>
}
createRoot(document.getElementById('root')).render(<Access Menu={App}/>)
