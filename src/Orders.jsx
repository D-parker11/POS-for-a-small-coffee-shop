import {useFeedback,Loading} from './Feedback.jsx'
import {Cash,changeLabel} from './Cash.jsx'
import {settle,amount} from './cash.js'
import React,{useEffect,useState} from 'react'
import {money} from './Drink.jsx'
import {shotCount} from './cart.js'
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
   success('#'+daily_no+' · '+({pay:t('Payment recorded','បានបង់ប្រាក់'),send:t('Sent to barista','បានផ្ញើទៅអ្នកឆុងកាហ្វេ'),hold:t('Order held','បានរក្សាទុក'),ready:t('Ready for pickup','រួចរាល់'),cancel:t('Order cancelled','បានបោះបង់'),served:t('Served','បានប្រគល់'),preparing:t('Preparing','កំពុងរៀបចំ')}[action]||t('Updated','បានកែប្រែ'))+(action==='pay'&&cash_details?' · '+t('Change','ប្រាក់អាប់')+' '+changeLabel(cash_details):''))
   api('orders').then(data=>{list(data);mark('ready')}).catch(()=>mark('offline'))
  }catch(code){
   if(code===428)drawer?.refresh()
   say(code===428?t('Open your shift before taking payment.','សូមបើកវេនដើម្បីទទួលប្រាក់។'):code===409?t('Order changed. Check open orders before retrying.','សូមពិនិត្យការបញ្ជាទិញឡើងវិញ។'):code===422?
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
export function Payment({t,total,rate,confirm,busy,number,shiftId,toDrawer}){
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
   {isCash?<><div>{t('Received','ទទួល')} · {changeLabel({changeCents:cash.cents,changeRiel:cash.riel})}</div>
   <div className="rounded-xl bg-emerald-50 p-3 font-bold">{t('Change','ប្រាក់អាប់')} · {changeLabel(result)}</div></>:
   <p>{method==='qr'?t('Check the deposit in the shop banking app before confirming.','សូមផ្ទៀងផ្ទាត់ប្រាក់ចូលក្នុងកម្មវិធីធនាគារហាងជាមុន។'):t('Verify the full amount was received.','ផ្ទៀងផ្ទាត់ថាបានទទួលប្រាក់គ្រប់ចំនួន។')}</p>}
  </div>
  if(await ask({title:t('Confirm payment','បញ្ជាក់ការទូទាត់')+(number?' #'+number:'')+'?',body,
   cancel:t('Go back','ត្រឡប់'),accept:t('Confirm payment','បញ្ជាក់ការទូទាត់')}))confirm(method,isCash?cash:undefined)
 }
 if(!shiftId)return <button className="primary" onClick={toDrawer}>{t('Check shift to pay','ពិនិត្យវេនដើម្បីទូទាត់')}</button>
 if(!method)return <button disabled={busy} className="primary" onClick={()=>pick('choose')}>{t('Payment','ទូទាត់')} · {money(total)}</button>
 return <div className="rounded-xl bg-emerald-50 p-3 grid gap-2">
 <select className="p-3 rounded-lg bg-white" aria-label={t('Method','វិធីទូទាត់')} value={method} onChange={e=>pick(e.target.value)}>
 <option disabled value="choose">{t('Select payment method','ជ្រើសរើសវិធីទូទាត់')}</option><option value="cash">{t('Cash','សាច់ប្រាក់')}</option><option value="qr">KHQR</option><option value="card">{t('Card','កាត')}</option><option value="other">{t('Other','ផ្សេងៗ')}</option></select>
 {method==='cash'&&<Cash t={t} total={Number(total)} rate={rate} input={input} set={set} result={result}/>}
 <small>{method==='qr'?t('Verify the deposit in the shop banking app first.','ពិនិត្យប្រាក់ចូលក្នុងកម្មវិធីធនាគារហាងជាមុន។'):t('Confirm only after receiving the full amount.','បញ្ជាក់ក្រោយពេលទទួលប្រាក់ពេញលេញ។')}</small>
 <button disabled={busy||method==='choose'||(method==='cash'&&!valid)} className="primary" onClick={review}>{t('Review payment','ពិនិត្យការទូទាត់')} · {money(total)}</button>
 <button onClick={()=>pick('')}>{t('Back','ត្រឡប់')}</button></div>
}
export function Tickets({orders,t,bar=false,resume,toDrawer}){
 const {ask}=useFeedback()
 const stages={held:t('Held','ទុកសិន'),waiting:t('Awaiting send','រង់ចាំផ្ញើ'),sent:t('New','ថ្មី'),preparing:t('Preparing','កំពុងរៀបចំ'),ready:t('Ready','រួចរាល់'),served:t('Served','បានប្រគល់')}
 return <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-start">
 {orders.state==='ready'&&!orders.rows.length&&<p>{t('No open orders','គ្មានការបញ្ជាទិញ')}</p>}
 {orders.rows.map(r=>{
 const act=action=>orders.run({id:r.id,version:r.version},action)
 return <article key={r.id} className="bg-white rounded-2xl p-5 grid gap-3 break-words">
 <strong>#{r.daily_no} · {r.order_day} · {r.kind==='dine'?t('Dine-in','ញ៉ាំនៅហាង'):t('Takeaway','ខ្ចប់')} {r.label}</strong>
 <div>{stages[r.stage]} {!bar&&(r.method?t(' · Paid',' · បានបង់'):t(' · Unpaid',' · មិនទាន់បង់'))}</div>
 {r.lines.map((i,k)=><div key={k}>{i.qty} × {t(i.name,i.kh)}<Details i={i} t={t}/></div>)}
 {bar? r.stage!=='ready'&&<button className="primary" disabled={orders.busy} onClick={()=>act(r.stage==='sent'?'preparing':'ready')}>{r.stage==='sent'?t('Start preparing','ចាប់ផ្តើម'):stages.ready}</button>:
 <><strong>{money(r.total)}</strong>
 {r.stage==='held'?<><button className="primary" disabled={orders.busy} onClick={()=>resume(r)}>{t('Resume','បន្ត')}</button>
 <button disabled={orders.busy} onClick={async()=>{if(await ask({title:t('Cancel order #','បោះបង់ #')+r.daily_no+'?',
 body:r.lines.reduce((n,i)=>n+i.qty,0)+t(' items · ',' មុខ · ')+money(Number(r.total))+'\n'+t('This cannot be undone.','មិនអាចស្ដារវិញបានទេ។'),
 cancel:t('Keep order','រក្សាទុក'),accept:t('Cancel order','បោះបង់ការបញ្ជាទិញ'),danger:true}))act('cancel')}}>{t('Cancel order','បោះបង់')}</button></>:
 <>{r.stage==='waiting'?<button className="primary" disabled={orders.busy} onClick={()=>act('send')}>{t('Send to barista','ផ្ញើទៅអ្នកឆុងកាហ្វេ')}</button>:
 r.stage!=='served'&&<button disabled={orders.busy} className="option" onClick={()=>act('served')}>{t('Mark served','បានប្រគល់')}</button>}
 {!r.method&&<Payment key={orders.shiftId} shiftId={orders.shiftId} toDrawer={toDrawer} number={r.daily_no} busy={orders.busy} t={t} total={Number(r.total)} rate={r.rate} confirm={(m,cash)=>orders.run({id:r.id,version:r.version},'pay',null,m,cash)}/>}</>}
 </>}
 </article>})}</section>
}
export function Barista({api,t}){
 const orders=useOrders(api,t)
 return <><h1 className="text-2xl font-bold mb-4">{t('Barista tickets','បញ្ជីភេសជ្ជៈ')}</h1><OrderStatus orders={orders} t={t}/><Tickets orders={orders} t={t} bar/></>
}
