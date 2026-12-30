import {Icon,Catalog} from './Register.jsx'
import {Shifts,useDrawer} from './Shifts.jsx'
import {useFeedback,Feedback} from './Feedback.jsx'
import Receipt from './Receipt.jsx'
import Sales from './Sales.jsx'
import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'
import './register.css'
import {Drink,money} from './Drink.jsx'
import {addItem,changeQty,shotCount,shotKhr} from './cart.js'
import {readDraft,writeDraft} from './draft.js'
import Access from './Access.jsx'
import {OrderStatus,Details,Payment,Tickets,useOrders} from './Orders.jsx'
function fresh(){return {token:crypto.randomUUID(),kind:'dine',label:''}}
function App({user,kh,api,tools}){
 const [cartOpen,setCartOpen]=useState(false)
 const [query,search]=useState('')
 const {ask,success,error}=useFeedback()
 const storageKey='order-meta:'+user.id
 const [meta,update]=useState(()=>{
  try{return JSON.parse(localStorage.getItem(storageKey))||fresh()}catch{return fresh()}
 })
 const [page,view]=useState(false)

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
 const [alerts,notify]=useState({pending:0,approved:0})
 useEffect(()=>{
  let active=true
  const check=()=>api('refunds/alerts').then(data=>{if(active)notify(data)}).catch(()=>{})
  check()
  const timer=setInterval(check,5000)
  window.addEventListener('focus',check)
  return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',check)}
 },[api])
 const attention=alerts.approved+(user.role==='owner'?alerts.pending:0)
 const open=!page&&!drawer.data?.payId?'shifts':page
 const orders=useOrders(api,t,preview,drawer)
 const toDrawer=()=>{drawer.refresh();view('shifts');window.scrollTo(0,0)}
 const categories=[...new Map(items.map(i=>[i.category_id,t(i.category,i.category_kh)]))]
 const [drink,select]=useState(null)
 const lines=Object.values(cart)
 const rate=(meta.id?meta.rate??lines[0]?.rate:items[0]?.rate)??lines[0]?.rate
 const legacy=meta.append?orders.rows.find(r=>r.id===meta.id&&r.canAppend&&r.version===meta.version):null
 const total=(meta.append?Number(meta.baseTotal):0)+lines.reduce((n,i)=>n+i.unit*i.qty,0)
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
 function reset(){setCartOpen(false);save({});update(fresh())}
 const original=meta.parentId?orders.rows.find(r=>r.id===meta.parentId&&r.canAdd):null
 function extend(r){
   if(lines.length||meta.id||meta.parentId)return orders.say(t('Finish or clear your current cart first.','សូមបញ្ចប់ ឬលុបទំនិញក្នុងកន្ត្រកជាមុន។'))
   if(r.canAppend)update({id:r.id,version:r.version,append:true,baseTotal:r.total,rate:r.rate,token:r.token,kind:r.kind,label:r.label,daily_no:r.daily_no,order_day:r.order_day})
   else update({...fresh(),parentId:r.id,label:r.label,kind:r.kind,daily_no:r.daily_no,order_day:r.order_day})
   orders.say('');setCartOpen(false);view(false);window.scrollTo(0,0)
 }
 function resume(r){
   if(lines.length||meta.id||meta.parentId)return orders.say(t('Hold or clear the current order first.','សូមទុកការបញ្ជាទិញបច្ចុប្បន្នជាមុន។'))
   const {id,version,label,kind,token,daily_no,order_day,rate}=r
   update({id,version,label,kind,token,daily_no,order_day,rate})
   save(Object.fromEntries(r.lines.map(i=>[i.key,i])))
   orders.say('');setCartOpen(false);view(false);success('#'+daily_no+' · '+t('Order resumed','បានបន្តការបញ្ជាទិញ'))
 }
 function submit(action,method,cash){
   orders.run({...meta,lines,expectedTotal:total},action,()=>{
    reset();view(false);window.scrollTo(0,0)
   },method,cash)
 }
 return <main lang={kh?'km':'en'}>
 {receipt&&<Receipt id={receipt} api={api} t={t} close={()=>preview(null)}/>}
 <nav className="pos-rail">
 <button disabled={!drawer.data?.payId} aria-pressed={!open} onClick={()=>view(false)}><Icon name="order"/>{t('Order','បញ្ជាទិញ')}{total>0&&<small>{money(total)}</small>}</button>
 <button aria-pressed={open===true} onClick={()=>view(true)}><Icon name="tickets"/>{t('Open orders','ការបញ្ជាទិញ')}<b>{orders.rows.length}</b></button>
 <button aria-pressed={open==='sales'} onClick={()=>view('sales')}><Icon name="sales"/>{t('Sales','ការលក់')}{attention>0&&<b aria-live="polite" title={t('Refunds','សងប្រាក់')}>{attention}</b>}</button>
 <button aria-pressed={open==='shifts'} onClick={toDrawer}><Icon name="shift"/>{t('Shift','វេន')} {drawer.data?.active?.id?'#'+drawer.data.active.id:''}</button>
 {tools}
 </nav>
 <div className={open?'pos-content':'pos-content selling'}>
 <OrderStatus orders={orders} t={t}/>
 {open==='shifts'&&drawer.data&&!drawer.data.payId&&<div className="bg-amber-100 rounded-xl p-3 mb-3 w-full">{drawer.data.active?t('Drawer in use by','ថតប្រាក់កំពុងប្រើដោយ')+' '+drawer.data.active.opener:t('Open a shift to take payments','បើកវេនដើម្បីទទួលប្រាក់')}</div>}
 {open==='shifts'?<Shifts onOpened={()=>view(false)} api={api} drawer={drawer} t={t}/>:open==='sales'?<Sales alerts={alerts} preview={preview} api={api} user={user} t={t}/>:open?<Tickets showSales={()=>view('sales')} cartBusy={!!(lines.length||meta.id||meta.parentId)} extend={extend} toDrawer={toDrawer} orders={orders} t={t} resume={resume}/>:<>
 {drink&&<Drink item={{...drink,rate:rate??drink.rate}} t={t} close={()=>select(null)} add={add}/>}
 <div className="sell-layout" data-cart={cartOpen}>
 <Catalog items={items} categories={categories} cat={cat} filter={filter} query={query} search={search} t={t}
 title={(meta.parentId||meta.append)?t('Add items to #','បន្ថែមទៅ #')+meta.daily_no:t('Menu','ម៉ឺនុយ')}
 rate={rate} busy={orders.busy} err={err} pick={i=>i.category_id===4?add(i):select(i)}/>
 <aside id="current-order">
 <h2 className="text-xl font-bold mb-3">{meta.parentId?t('Additional items · #','មុខទំនិញបន្ថែម · #')+meta.daily_no:meta.id?'#'+(meta.daily_no??orders.rows.find(r=>r.id===meta.id)?.daily_no??'…')+' · '+(meta.order_day||''):t('New order','ការបញ្ជាទិញថ្មី')}</h2>
 <fieldset disabled={orders.busy} className="mt-0!"><div className="cart-lines">
 <div className="flex gap-2">{['dine','away'].map(kind=><button disabled={!!meta.parentId||!!meta.append} key={kind} className="option" aria-pressed={meta.kind===kind} onClick={()=>update({...meta,kind})}>{kind==='dine'?t('Dine-in','ញ៉ាំនៅហាង'):t('Takeaway','ខ្ចប់')}</button>)}</div>
 <input readOnly={!!meta.parentId||!!meta.append} className="w-full border rounded-xl border-stone-300 p-3 my-3" maxLength={60} value={meta.label} onChange={e=>update({...meta,label:e.target.value})} placeholder={t('Table or name (optional)','តុ ឬឈ្មោះ (មិនចាំបាច់)')}/>
 {meta.append&&(legacy?<div className="rounded-xl bg-stone-100 p-3 mb-3">
 <strong>{t('Original unpaid items','មុខទំនិញមិនទាន់បង់')} · {money(Number(meta.baseTotal))}</strong>
 {legacy.lines.map((l,i)=><div key={i}>{l.qty} × {t(l.name,l.kh)}<Details i={l} t={t}/></div>)}</div>:
 <p role="alert">{t('Order changed. Discard these additions and check Open orders.','ការបញ្ជាទិញបានផ្លាស់ប្តូរ។ សូមពិនិត្យម្តងទៀត។')}</p>)}
 {!lines.length&&<div className="empty-cart"><i><Icon name="bag" size={32}/></i>{t('Tap a product to begin.','ចុចលើផលិតផលដើម្បីចាប់ផ្តើម')}</div>}
 {lines.map(i=><div key={i.key} className="border-b border-stone-200 py-2">
 <button className="text-left w-full" disabled={!i.size} onClick={()=>select({...i,photo:items.find(p=>p.id===i.id)?.photo})}>
 {i.size&&<small className="float-right">{t('Edit','កែប្រែ')}</small>}<strong>{t(i.name,i.kh)}</strong>
 <Details i={i} t={t}/>{shotCount(i)>0&&<small>+{money(shotCount(i)*shotKhr(i))} / {t('cup','កែវ')}</small>}</button>
 <div className="flex items-center justify-between"><button className="w-11" onClick={()=>change(i.key,-1)}>−</button>{i.qty}<button className="w-11" disabled={i.qty>=99} onClick={()=>change(i.key,1)}>+</button>{money(i.qty*i.unit)}</div></div>)}
 {meta.parentId&&(original?<div className="mt-3 rounded-xl bg-amber-50 p-3">
 <p>{t('Already paid','បានបង់រួច')} · {money(Number(original.paid_total))}</p>
 <p>{t('Combined total','សរុបរួម')} · {money(Number(original.paid_total)+total)}</p></div>:
 <p role="alert">{t('Original order unavailable. Check Open orders before taking payment.','រកមិនឃើញការបញ្ជាទិញដើម។ សូមពិនិត្យមុនទទួលប្រាក់។')}</p>)}
 </div><div className="cart-payment"><div className="cart-sum">{meta.parentId?t('Amount due','ប្រាក់ត្រូវបង់'):t('Total','សរុប')} · {money(total)}</div>
 {lines.length>0&&<div className="grid gap-2 mt-2">
 <p>${(total/rate).toFixed(2)} · $1 = {money(rate)}</p>
 {!meta.parentId&&!meta.append&&<button className="option" onClick={()=>submit('hold')}>{t('Hold','ទុកសិន')}</button>}
 {(!meta.parentId||original)&&(!meta.append||legacy)&&<Payment later={()=>submit('later')} dispatchTicket shiftId={drawer.data?.payId} toDrawer={toDrawer} number={meta.daily_no} key={[meta.token,total,rate,drawer.data?.payId].join(':')} t={t} rate={rate} total={total} busy={orders.busy} confirm={(m,cash)=>submit('pay',m,cash)}/>}
 </div>}
 {(lines.length>0||meta.id||meta.parentId)&&<button className="w-full text-stone-600" onClick={async()=>{if(await ask({
 title:meta.id?t('Discard changes?','បោះបង់ការកែប្រែ?'):t('Clear this order?','លុបការបញ្ជាទិញនេះ?'),
 body:lines.reduce((n,i)=>n+i.qty,0)+t(' items · ',' មុខ · ')+money(total)+'\n'+(meta.append?t('Original items will stay unpaid.','មុខទំនិញដើមនៅតែមិនទាន់បង់។'):meta.id?t('The saved order will stay on hold.','ការបញ្ជាទិញដើមនៅតែរក្សាទុក។'):t('This removes all items from the cart.','ទំនិញទាំងអស់នឹងត្រូវលុបពីកន្ត្រក។')),
 cancel:t('Keep order','រក្សាទុក'),accept:meta.id?t('Discard','បោះបង់'):t('Clear order','លុបការបញ្ជាទិញ'),danger:true})){reset();success(meta.id?t('Changes discarded','បានបោះបង់ការកែប្រែ'):t('Order cleared','បានលុបការបញ្ជាទិញ'))}}}>{meta.id?t('Discard changes','បោះបង់ការកែប្រែ'):t('Clear order','លុបការបញ្ជាទិញ')}</button>}
 {!saved&&<small role="alert">{t('Cart not saved locally','រក្សាទុកមិនបាន')}</small>}
 </div></fieldset></aside></div>
 <button className="primary cart-jump" aria-controls="current-order" aria-expanded={cartOpen} onClick={()=>setCartOpen(!cartOpen)}>
 {cartOpen?t('← Back to menu','← ត្រឡប់ទៅម៉ឺនុយ'):t('View order','មើលការបញ្ជាទិញ')+' · '+money(total)}</button>
 </>}</div></main>
}
createRoot(document.getElementById('root')).render(<Feedback><Access Menu={App}/></Feedback>)
