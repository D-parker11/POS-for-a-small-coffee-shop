import {Shifts,useDrawer} from './Shifts.jsx'
import {useFeedback,Feedback} from './Feedback.jsx'
import Receipt from './Receipt.jsx'
import Sales from './Sales.jsx'
import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
import {Drink,Photo,money} from './Drink.jsx'
import {addItem,changeQty,shotCount,shotKhr} from './cart.js'
import {readDraft,writeDraft} from './draft.js'
import Access from './Access.jsx'
import {OrderStatus,Details,Payment,Tickets,useOrders} from './Orders.jsx'
function fresh(){return {token:crypto.randomUUID(),kind:'dine',label:''}}
function App({user,kh,api}){
 const {ask,success,error}=useFeedback()
 const storageKey='order-meta:'+user.id
 const [meta,update]=useState(()=>{
  try{return JSON.parse(localStorage.getItem(storageKey))||fresh()}catch{return fresh()}
 })
 const [open,view]=useState(false)

 const [draft]=useState(()=>readDraft(undefined,user.role==='owner'?'owner':user.id))
 const [saved,status]=useState(draft.ok)

 const [items,set]=useState([]),[err,fail]=useState(false)
 const [cat,filter]=useState(0),[cart,save]=useState(draft.cart)
 useEffect(()=>{
   try{
    localStorage.setItem(storageKey,JSON.stringify(meta))
    if(cart!==draft.cart) status(writeDraft(cart,undefined,user.role==='owner'?'owner':user.id))
   }catch{status(false)}
 },[cart,draft,meta])
 const t=(en,km)=>kh?km:en
 useEffect(()=>{fetch('/api/menu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(set).catch(()=>fail(true))},[])
 const [receipt,preview]=useState(null)
 const drawer=useDrawer(api)
 const orders=useOrders(api,t,preview,drawer)
 const toDrawer=()=>{drawer.refresh();view('shifts');window.scrollTo(0,0)}
 const categories=[...new Map(items.map(i=>[i.category_id,t(i.category,i.category_kh)]))]
 const [drink,select]=useState(null)
 const lines=Object.values(cart)
 const rate=(meta.id?meta.rate??lines[0]?.rate:items[0]?.rate)??lines[0]?.rate
 const total=lines.reduce((n,i)=>n+i.unit*i.qty,0)
 const change=(key,n)=>save(c=>changeQty(c,key,n))
 function add(item,size,sugar,shot,ice='',note='',qty=1){
   const next={...cart}
   if(item.key)delete next[item.key]
   const {key,...product}=item
   const line=Object.values(addItem({},product,size,sugar,shot))[0]
   const id=JSON.stringify([line.key,ice,note,line.unit])
   const count=(next[id]?.qty||0)+qty
   if(count>99){
    const warning=t('Maximum 99 per line','អតិបរមា ៩៩')
    if(!drink)error(warning)
    return warning
   }
   next[id]={...line,key:id,qty:count,ice,note}
   save(next);select(null)
   if(key)success(t('Drink updated','បានកែប្រែភេសជ្ជៈ'))
 }
 function reset(){save({});update(fresh())}
 function resume(r){
   if(lines.length||meta.id)return orders.say(t('Hold or clear the current order first.','សូមទុកការបញ្ជាទិញបច្ចុប្បន្នជាមុន។'))
   const {id,version,label,kind,token,daily_no,order_day,rate}=r
   update({id,version,label,kind,token,daily_no,order_day,rate})
   save(Object.fromEntries(r.lines.map(i=>[i.key,i])))
   orders.say('');view(false);success('#'+daily_no+' · '+t('Order resumed','បានបន្តការបញ្ជាទិញ'))
 }
 function submit(action,method,cash){
   orders.run({...meta,lines},action,()=>{
    reset();view(action==='pay')
   },method,cash)
 }
 return <main lang={kh?'km':'en'}>
 {receipt&&<Receipt id={receipt} api={api} t={t} close={()=>preview(null)}/>}
 <nav className="flex gap-2 mb-4 flex-wrap">
 <button className={open?'option':'primary flex-1'} onClick={()=>view(false)}>{t('Order','បញ្ជាទិញ')} · {money(total)}</button>
 <button className={open===true?'primary flex-1':'option'} onClick={()=>view(true)}>{t('Open orders','ការបញ្ជាទិញ')} ({orders.rows.length})</button>
 <button className={open==='sales'?'primary flex-1':'option'} onClick={()=>view('sales')}>{t('Sales','ការលក់')}</button>
 <button className={open==='shifts'?'primary flex-1':'option'} onClick={toDrawer}>{t('Shift','វេន')} {drawer.data?.active?.id?'#'+drawer.data.active.id:''}</button>
 </nav>
 <OrderStatus orders={orders} t={t}/>
 {!open&&drawer.data&&!drawer.data.payId&&<button onClick={toDrawer} className="bg-amber-100 rounded-xl p-3 mb-3 w-full">{drawer.data.active?t('Drawer in use by','ថតប្រាក់កំពុងប្រើដោយ')+' '+drawer.data.active.opener:t('Open a shift to take payments','បើកវេនដើម្បីទទួលប្រាក់')}</button>}
 {open==='shifts'?<Shifts api={api} drawer={drawer} t={t}/>:open==='sales'?<Sales preview={preview} api={api} user={user} t={t}/>:open?<Tickets toDrawer={toDrawer} orders={orders} t={t} resume={resume}/>:<>
 {drink&&<Drink item={{...drink,rate:rate??drink.rate}} t={t} close={()=>select(null)} add={add}/>}
 <div className="grid md:grid-cols-[1fr_350px] gap-6"><section>
 <h1 className="text-3xl font-bold mb-5">{t('Menu','ម៉ឺនុយ')}</h1>
 <nav className="flex gap-2 flex-wrap mb-6">{[[0,t('All','ទាំងអស់')],...categories].map(([id,name])=>
 <button key={id} onClick={()=>filter(id)} className={'px-4 rounded-full '+(cat===id?'bg-emerald-900 text-white':'bg-white')}>{name}</button>)}</nav>
 {err?t('Menu unavailable. Reload to retry.','មិនអាចបង្ហាញម៉ឺនុយបានទេ'):null}
 <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">{items.filter(i=>!cat||i.category_id===cat).map(i=>
 <button disabled={orders.busy} key={i.id} onClick={()=>i.category_id===4?add(i):select(i)} className="text-left overflow-hidden rounded-2xl bg-white shadow-sm hover:ring-2 ring-emerald-700">
 <Photo photo={i.photo} id={i.id}/><span className="block p-3"><span className="float-right text-xl text-emerald-800">+</span>
 <strong className="block mb-1">{t(i.name,i.kh)}</strong>{money(i.price_khr)} <small>${(i.price_khr/(rate??i.rate)).toFixed(2)}</small></span></button>)}</div></section>
 <aside id="current-order" className="bg-white rounded-3xl p-5 self-start md:sticky md:top-3 md:max-h-[95vh] overflow-auto">
 <h2 className="text-xl font-bold mb-3">{meta.id?'#'+(meta.daily_no??orders.rows.find(r=>r.id===meta.id)?.daily_no??'…')+' · '+(meta.order_day||''):t('New order','ការបញ្ជាទិញថ្មី')}</h2>
 <fieldset disabled={orders.busy} className="mt-0!">
 <div className="flex gap-2">{['dine','away'].map(kind=><button key={kind} className="option" aria-pressed={meta.kind===kind} onClick={()=>update({...meta,kind})}>{kind==='dine'?t('Dine-in','ញ៉ាំនៅហាង'):t('Takeaway','ខ្ចប់')}</button>)}</div>
 <input className="w-full border rounded-xl border-stone-300 p-3 my-3" maxLength={60} value={meta.label} onChange={e=>update({...meta,label:e.target.value})} placeholder={t('Table or name (optional)','តុ ឬឈ្មោះ (មិនចាំបាច់)')}/>
 {!lines.length&&t('Tap a product to begin.','ចុចលើផលិតផលដើម្បីចាប់ផ្តើម')}
 {lines.map(i=><div key={i.key} className="border-b border-stone-200 py-2">
 <button className="text-left w-full" disabled={!i.size} onClick={()=>select({...i,photo:items.find(p=>p.id===i.id)?.photo})}>
 {i.size&&<small className="float-right">{t('Edit','កែប្រែ')}</small>}<strong>{t(i.name,i.kh)}</strong>
 <Details i={i} t={t}/>{shotCount(i)>0&&<small>+{money(shotCount(i)*shotKhr(i))} / {t('cup','កែវ')}</small>}</button>
 <div className="flex items-center justify-between"><button className="w-11" onClick={()=>change(i.key,-1)}>−</button>{i.qty}<button className="w-11" disabled={i.qty>=99} onClick={()=>change(i.key,1)}>+</button>{money(i.qty*i.unit)}</div></div>)}
 <div className="font-bold text-xl mt-5">{t('Total','សរុប')} · {money(total)}</div>
 {lines.length>0&&<div className="grid gap-2 mt-2">
 <p>${(total/rate).toFixed(2)} · $1 = {money(rate)}</p>
 <div className="flex gap-2"><button className="option" onClick={()=>submit('hold')}>{t('Hold','ទុកសិន')}</button>
 <button className="option" onClick={()=>submit('send')}>{t('Send to barista','ផ្ញើទៅអ្នកឆុងកាហ្វេ')}</button></div>
 <Payment shiftId={drawer.data?.payId} toDrawer={toDrawer} number={meta.daily_no} key={[meta.token,total,rate,drawer.data?.payId].join(':')} t={t} rate={rate} total={total} busy={orders.busy} confirm={(m,cash)=>submit('pay',m,cash)}/>
 </div>}
 {(lines.length>0||meta.id)&&<button className="w-full text-stone-600" onClick={async()=>{if(await ask({
 title:meta.id?t('Discard changes?','បោះបង់ការកែប្រែ?'):t('Clear this order?','លុបការបញ្ជាទិញនេះ?'),
 body:lines.reduce((n,i)=>n+i.qty,0)+t(' items · ',' មុខ · ')+money(total)+'\n'+(meta.id?t('The saved order will stay on hold.','ការបញ្ជាទិញដើមនៅតែរក្សាទុក។'):t('This removes all items from the cart.','ទំនិញទាំងអស់នឹងត្រូវលុបពីកន្ត្រក។')),
 cancel:t('Keep order','រក្សាទុក'),accept:meta.id?t('Discard','បោះបង់'):t('Clear order','លុបការបញ្ជាទិញ'),danger:true})){reset();success(meta.id?t('Changes discarded','បានបោះបង់ការកែប្រែ'):t('Order cleared','បានលុបការបញ្ជាទិញ'))}}}>{meta.id?t('Discard changes','បោះបង់ការកែប្រែ'):t('Clear order','លុបការបញ្ជាទិញ')}</button>}
 {!saved&&<small role="alert">{t('Cart not saved locally','រក្សាទុកមិនបាន')}</small>}
 </fieldset></aside></div>
 {lines.length>0&&<button className="primary sticky bottom-2 w-full md:hidden" onClick={()=>document.getElementById('current-order').scrollIntoView()}>{t('View order','មើលការបញ្ជាទិញ')} · {money(total)}</button>}
 </>}</main>
}
createRoot(document.getElementById('root')).render(<Feedback><Access Menu={App}/></Feedback>)
