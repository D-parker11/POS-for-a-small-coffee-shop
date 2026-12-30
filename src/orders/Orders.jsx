import {useFeedback,Loading} from '../components/Feedback.jsx'
import {Cash,changeLabel} from './Cash.jsx'
import {settle,amount} from '../../shared/cash.js'
import React,{useEffect,useState} from 'react'
import {money} from '../register/Drink.jsx'
import {shotCount} from '../../shared/cart.js'
export function iceNames(t){
 return {none:t('No ice','គ្មានទឹកកក'),less:t('Less ice','ទឹកកកតិច'),normal:t('Normal ice','ទឹកកកធម្មតា'),extra:t('Extra ice','ទឹកកកច្រើន')}
}
export function Details({i,t}){
 return <small className="block text-emerald-800 break-words">{[i.size,i.size&&t('Sugar ','ស្ករ ')+i.sugar+'%',iceNames(t)[i.ice],
 shotCount(i)>0&&t('Extra shots × ','ស្ហតបន្ថែម × ')+shotCount(i),i.note].filter(Boolean).join(' · ')}</small>
}
export function useOrders(api,t,receipt,drawer){
 const {success,error:say}=useFeedback()
 const [rows,list]=useState([]),[busy,wait]=useState(false),[state,mark]=useState('loading')
 useEffect(()=>{
  let active=true
  const load=()=>api('orders').then(data=>{if(active){list(data);mark('ready')}}).catch(()=>{if(active)mark('offline')})
  load()
  const timer=setInterval(load,5000)
  return ()=>{active=false;clearInterval(timer)}
 },[api])
 async function run(order,action,done,method,cash){
  if(busy)return
  wait(action)
  say(null)
  try{
   const {id,daily_no,cash_details}=await api('orders',{...order,action,method,cash,shiftId:drawer?.data?.payId})
   done?.()
   if(action==='pay'){drawer.refresh();receipt?.(id)}
   success('#'+daily_no+' · '+({later:t('Sent to barista · Unpaid','បានផ្ញើទៅអ្នកឆុងកាហ្វេ · មិនទាន់បង់'),pay:order.lines?t('Payment recorded · Sent to barista','បានបង់ប្រាក់ · បានផ្ញើទៅអ្នកឆុងកាហ្វេ'):t('Payment recorded','បានបង់ប្រាក់'),send:t('Sent to barista','បានផ្ញើទៅអ្នកឆុងកាហ្វេ'),hold:t('Order held','បានរក្សាទុក'),ready:t('Ready for pickup','រួចរាល់'),cancel:t('Order cancelled','បានបោះបង់'),served:t('Served','បានប្រគល់'),preparing:t('Preparing','កំពុងរៀបចំ')}[action]||t('Updated','បានកែប្រែ'))+(action==='pay'&&cash_details?' · '+t('Change','ប្រាក់អាប់')+' '+changeLabel(cash_details):''))
   api('orders').then(data=>{list(data);mark('ready')}).catch(()=>mark('offline'))
  }catch(code){
   if(code===428)drawer?.refresh()
   say(code===410?t('Order closed. Check payment history before starting a new order.','ការបញ្ជាទិញបានបិទ។ សូមពិនិត្យប្រវត្តិទូទាត់។'):code===428?t('Open your shift before taking payment.','សូមបើកវេនដើម្បីទទួលប្រាក់។'):code===409?t('Order changed. Check open orders before retrying.','សូមពិនិត្យការបញ្ជាទិញឡើងវិញ។'):code===422?
    t('Check availability and prices. Remove and re-add changed items.','សូមពិនិត្យតម្លៃ និងបន្ថែមមុខទំនិញម្ដងទៀត។'):
    t('Could not confirm. Check open orders and connection.','សូមពិនិត្យការបញ្ជាទិញ និងការតភ្ជាប់។'))
  }finally{wait(false)}
 }
 return {rows,shiftId:drawer?.data?.payId,busy:!!busy,action:busy,state,run,say}
}
export function OrderStatus({orders,t}){
 if(orders.state==='offline')return <p role="alert">{t('Connection lost. Order list may be outdated. Retrying…','ដាច់ការតភ្ជាប់។ កំពុងភ្ជាប់ឡើងវិញ…')}</p>
 if(orders.busy||orders.state==='loading')return <div className="order-progress"><Loading>{orders.action==='pay'?t('Recording payment…','កំពុងកត់ត្រាការទូទាត់…'):orders.busy?t('Updating order…','កំពុងកែប្រែ…'):t('Loading orders…','កំពុងទាញការបញ្ជាទិញ…')}</Loading></div>
 return null
}
export function Payment({later,dispatchTicket,t,total,rate,confirm,busy,number,shiftId,toDrawer}){
 const {ask}=useFeedback()
 const [input,set]=useState({riel:'',usd:'',mode:'riel',dollars:''})
 const cash={rate,riel:amount(input.riel),cents:amount(input.usd,true),mode:input.mode,dollars:amount(input.dollars)}
 const result=settle(Number(total),rate,cash)
 const valid=result&&!result.short&&!result.excess
 const [method,pick]=useState('')
 async function review(){
  const isCash=method==='cash'
  const name={qr:'KHQR',card:t('Card','កាត'),cash:t('Cash','សាច់ប្រាក់'),other:t('Other','ផ្សេងៗ')}[method]
  const body=<div className="grid gap-2">
   <strong>{name} · {money(total)}</strong>
   {dispatchTicket&&<p>{t('Confirming payment sends this order to the barista.','ការបញ្ជាក់ការទូទាត់នឹងផ្ញើការបញ្ជាទិញទៅអ្នកឆុងកាហ្វេ។')}</p>}
   {isCash?<><div>{t('Received','ទទួល')} · {changeLabel({changeCents:cash.cents,changeRiel:cash.riel})}</div>
   <div className="rounded-xl bg-emerald-50 p-3 font-bold">{t('Change','ប្រាក់អាប់')} · {changeLabel(result)}</div></>:
   <p>{method==='qr'?t('Check the deposit in the shop banking app before confirming.','សូមផ្ទៀងផ្ទាត់ប្រាក់ចូលក្នុងកម្មវិធីធនាគារហាងជាមុន។'):t('Verify the full amount was received.','ផ្ទៀងផ្ទាត់ថាបានទទួលប្រាក់គ្រប់ចំនួន។')}</p>}
  </div>
  if(await ask({title:t('Confirm payment','បញ្ជាក់ការទូទាត់')+(number?' #'+number:'')+'?',body,
   cancel:t('Go back','ត្រឡប់'),accept:t('Confirm payment','បញ្ជាក់ការទូទាត់')}))confirm(method,isCash?cash:undefined)
 }
 if(!shiftId)return <button className="primary" onClick={toDrawer}>{t('Shift required','ត្រូវការវេន')}</button>
 if(!method)return <>
 <button disabled={busy} className="primary" onClick={()=>pick('choose')}>{later?t('Pay now','បង់ឥឡូវ'):t('Checkout','ទូទាត់')} · {money(total)}</button>
 {later&&<button disabled={busy} className="option border border-emerald-800 text-emerald-900 font-semibold" onClick={async()=>{
 if(await ask({title:t('Send now, pay later?','ផ្ញើឥឡូវ បង់ពេលក្រោយ?'),body:money(total)+' · '+t('The barista will receive the order. Collect payment from Open orders → Unpaid.','អ្នកឆុងកាហ្វេនឹងទទួលការបញ្ជាទិញ។ ទទួលប្រាក់នៅការបញ្ជាទិញ → មិនទាន់បង់។'),cancel:t('Back','ត្រឡប់'),accept:t('Send to barista','ផ្ញើទៅអ្នកឆុងកាហ្វេ')}))later()
 }}>{t('Pay later · Send to barista','បង់ពេលក្រោយ · ផ្ញើទៅអ្នកឆុងកាហ្វេ')}</button>}
 </>
 return <div className="rounded-xl bg-emerald-50 p-3 grid gap-2">
 <select className="p-3 rounded-lg bg-white" aria-label={t('Method','វិធីទូទាត់')} value={method} onChange={e=>pick(e.target.value)}>
 <option disabled value="choose">{t('Select payment method','ជ្រើសរើសវិធីទូទាត់')}</option><option value="cash">{t('Cash','សាច់ប្រាក់')}</option><option value="qr">KHQR</option><option value="card">{t('Card','កាត')}</option><option value="other">{t('Other','ផ្សេងៗ')}</option></select>
 {method==='cash'&&<Cash t={t} total={Number(total)} rate={rate} input={input} set={set} result={result}/>}
 <small>{method==='qr'?t('Verify the deposit in the shop banking app first.','ពិនិត្យប្រាក់ចូលក្នុងកម្មវិធីធនាគារហាងជាមុន។'):t('Confirm only after receiving the full amount.','បញ្ជាក់ក្រោយពេលទទួលប្រាក់ពេញលេញ។')}</small>
 <button disabled={busy||method==='choose'||(method==='cash'&&!valid)} className="primary" onClick={review}>{t('Review payment','ពិនិត្យការទូទាត់')} · {money(total)}</button>
 <button onClick={()=>pick('')}>{t('Back','ត្រឡប់')}</button></div>
}
export function Tickets({orders,t,bar=false,resume,extend,toDrawer,showSales,cartBusy}){
 const {ask}=useFeedback()
 const stages={held:t('Held','ទុកសិន'),waiting:t('Awaiting send','រង់ចាំផ្ញើ'),sent:t('New','ថ្មី'),preparing:t('Preparing','កំពុងរៀបចំ'),ready:t('Ready','រួចរាល់'),served:t('Served','បានប្រគល់')}
 const [filter,choose]=useState('all')
 const filters=[['all',t('All','ទាំងអស់')],...(!bar?[['unpaid',t('Unpaid','មិនទាន់បង់')]]:[]),['sent',stages.sent],['preparing',stages.preparing],['ready',stages.ready]]
 const matches=(r,key)=>key==='all'||(key==='unpaid'?!r.method:r.stage===key)
 const visible=orders.rows.filter(r=>matches(r,filter))
 const colors={held:'bg-stone-100 text-stone-700',sent:'bg-sky-100 text-sky-900',preparing:'bg-amber-100 text-amber-950',ready:'bg-emerald-100 text-emerald-900',served:'bg-violet-100 text-violet-900'}
 return <div className="ticket-board">
 <div className="ticket-tools">
 <nav aria-label={t('Filter orders','តម្រងការបញ្ជាទិញ')}>
 {filters.map(([key,name])=><button key={key} aria-pressed={filter===key} onClick={()=>choose(key)}>{name} <span>{orders.rows.filter(r=>matches(r,key)).length}</span></button>)}
 </nav>
 {!bar&&<button className="ticket-history" onClick={showSales}>{t('Receipts & refunds','បង្កាន់ដៃ និងការសងប្រាក់')} <span aria-hidden="true">→</span></button>}
 </div>
 {!bar&&cartBusy&&<p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm">{t('Hold or finish the current cart before editing another order.','សូមទុក ឬបញ្ចប់ការបញ្ជាទិញបច្ចុប្បន្នជាមុន។')}</p>}
 <section className="ticket-grid">
 {orders.state==='ready'&&!visible.length&&<div className="col-span-full text-center py-12">
 <p>{filter==='all'?t('No open orders','គ្មានការបញ្ជាទិញ'):t('No orders in this filter','គ្មានការបញ្ជាទិញក្នុងតម្រងនេះ')}</p>
 {filter!=='all'&&<button className="underline" onClick={()=>choose('all')}>{t('Show all orders','បង្ហាញទាំងអស់')}</button>}</div>}
 {visible.map(r=>{
 const act=action=>orders.run({id:r.id,version:r.version},action)
 return <article key={r.id} className="order-ticket" data-stage={r.stage}>
 {r.parent_id&&<strong className="rounded-xl bg-amber-100 text-amber-950 p-2">{t('Additional items','មុខទំនិញបន្ថែម')} · {r.id}</strong>}
 <header className="ticket-heading">
 <div><strong>#{r.daily_no}</strong><time dateTime={r.order_day}>{r.order_day}</time></div>
 <div className="ticket-badges">
 <span className={'rounded-full px-3 py-1 '+(colors[r.stage]||colors.held)}>{stages[r.stage]}</span>
 {!bar&&<span className={'rounded-full px-3 py-1 '+(r.method?'bg-emerald-100 text-emerald-900':'bg-rose-100 text-rose-900')}>{r.method?t('Paid','បានបង់'):t('Unpaid','មិនទាន់បង់')}</span>}
 </div>
 </header>
 <div className="ticket-kind">
 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {r.kind==='dine'?<path d="M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m4-2v2M2 22h17"/>:<path d="M4 7h16l1 14H3L4 7Zm5 2V5a3 3 0 0 1 6 0v4"/>}
 </svg>{r.kind==='dine'?t('Dine-in','ញ៉ាំនៅហាង'):t('Takeaway','ខ្ចប់')} {r.label&&<b>· {r.label}</b>}</div>
 <div className="ticket-items">{r.lines.map((i,k)=><div key={k}><b>{i.qty}×</b><div><strong>{t(i.name,i.kh)}</strong><Details i={i} t={t}/></div></div>)}</div>
 <footer className="ticket-actions">
 {bar? r.stage==='ready'?<p className="text-emerald-800 font-semibold">{t('Awaiting pickup','រង់ចាំមកយក')}</p>:<button className="primary" disabled={orders.busy} onClick={()=>act(r.stage==='sent'?'preparing':'ready')}>{r.stage==='sent'?t('Start preparing','ចាប់ផ្តើម'):stages.ready}</button>:
 <><div className="ticket-total"><span>{r.method?t('Paid total','បានបង់'):t('Amount due','ប្រាក់ត្រូវបង់')}</span><strong>{money(r.total)}</strong></div>
 {r.canAppend&&orders.shiftId&&<button className="option" disabled={orders.busy} onClick={()=>extend(r)}>{t('Add items','បន្ថែមមុខទំនិញ')}</button>}
 {r.canAdd&&orders.shiftId&&<button className="primary" disabled={orders.busy} onClick={()=>extend(r)}>{t('Add more items','បន្ថែមមុខទំនិញ')}</button>}
 {r.stage==='held'?<><button className="primary" disabled={orders.busy} onClick={()=>resume(r)}>{t('Edit order','កែការបញ្ជាទិញ')}</button>
 <button className="ticket-void" disabled={orders.busy} onClick={async()=>{if(await ask({title:t('Void unpaid order #','បោះបង់ការបញ្ជាទិញមិនទាន់បង់ #')+r.daily_no+'?',
 body:r.lines.reduce((n,i)=>n+i.qty,0)+t(' items · ',' មុខ · ')+money(Number(r.total))+'\n'+t('This cannot be undone.','មិនអាចស្ដារវិញបានទេ។'),
 cancel:t('Keep order','រក្សាទុក'),accept:t('Cancel order','បោះបង់ការបញ្ជាទិញ'),danger:true}))act('cancel')}}>{t('Void unpaid order','បោះបង់ការបញ្ជាទិញមិនទាន់បង់')}</button></>:
 <>{r.method&&r.stage==='waiting'?<button className="primary" disabled={orders.busy} onClick={()=>act('send')}>{t('Send to barista','ផ្ញើទៅអ្នកឆុងកាហ្វេ')}</button>:
 r.stage==='ready'&&<button disabled={orders.busy} className="option" onClick={async()=>{if(r.method||await ask({title:t('Serve before payment?','ប្រគល់មុនទូទាត់?'),body:'#'+r.daily_no+' · '+money(r.total)+' · '+t('This order will stay under Unpaid.','ការបញ្ជាទិញនេះនឹងនៅក្នុងបញ្ជីមិនទាន់បង់។'),cancel:t('Back','ត្រឡប់'),accept:t('Mark served','បានប្រគល់')}))act('served')}}>{t('Mark served','បានប្រគល់')}</button>}
 {!r.method&&<Payment key={orders.shiftId} shiftId={orders.shiftId} toDrawer={toDrawer} number={r.daily_no} busy={orders.busy} t={t} total={Number(r.total)} rate={r.rate} confirm={(m,cash)=>orders.run({id:r.id,version:r.version},'pay',null,m,cash)}/>}</>}
 </>}
 </footer></article>})}</section></div>
}
export function Barista({api,t}){
 const orders=useOrders(api,t)
 return <><h1 className="text-2xl font-bold mb-4">{t('Barista tickets','បញ្ជីភេសជ្ជៈ')}</h1><OrderStatus orders={orders} t={t}/><Tickets orders={orders} t={t} bar/></>
}
