import {Loading,useFeedback} from '../components/Feedback.jsx'
import React,{useState,useRef,useEffect} from 'react'
import {createPortal} from 'react-dom'
import {Details} from './Orders.jsx'
import {money} from '../register/Drink.jsx'
import {changeLabel} from './Cash.jsx'
import {shotKhr,shotCount} from '../../shared/cart.js'

function Row({name,value}){
 return <div className="slip-row"><span>{name}</span><span>{value}</span></div>
}

export function Slip({r,t,width}){
 const cash=r.cash_details
 const method={cash:t('Cash','សាច់ប្រាក់'),qr:'KHQR',card:t('Card','កាត'),other:t('Other','ផ្សេងៗ')}
 return <article className="slip" style={{width:width+'mm'}}>
  <header className="text-center">
   {r.logo&&<img className="mx-auto mb-1" style={{maxWidth:'36mm',maxHeight:'18mm'}} src={r.logo} alt=""/>}
   <strong className="text-lg">{r.shop}</strong>
   {r.address&&<small className="whitespace-pre-line">{r.address}</small>}
   {r.phone&&<small>{r.phone}</small>}
   <p>{t('Paid receipt','បង្កាន់ដៃបង់ប្រាក់')} · #{r.daily_no}</p>
   {r.parent_id&&<p>{t('Additional items','មុខទំនិញបន្ថែម')} · {r.id}</p>}
   <p>{r.kind==='dine'?t('Dine-in','ញ៉ាំនៅហាង'):t('Takeaway','ខ្ចប់')} {r.label}</p>
  </header>
  <hr/>
  <Row name={t('Paid','បង់ប្រាក់')} value={r.paid}/>
  {r.day!==r.paid.slice(0,10)&&<Row name={t('Order date','ថ្ងៃបញ្ជាទិញ')} value={r.day}/>}
  <Row name={t('Cashier','អ្នកគិតលុយ')} value={r.username}/>
  <hr/>
  {r.lines.map((i,index)=><section key={index}>
   <strong>{t(i.name,i.kh)}</strong>
   <Details i={i} t={t}/>
   {shotCount(i)>0&&<small>{t('Included per cup','រួមក្នុងមួយកែវ')} · {shotCount(i)} × {money(shotKhr(i))}</small>}
   <Row name={i.qty+' × '+money(i.unit)} value={money(i.qty*i.unit)}/>
  </section>)}
  <footer>
   <hr/>
   <strong><Row name={t('Total','សរុប')} value={money(Number(r.total))}/></strong>
   <Row name="USD" value={'$'+(r.total/r.rate).toFixed(2)}/>
   <Row name={t('Rate','អត្រាប្តូរ')} value={'$1 = '+money(r.rate)}/>
   <hr/>
   <Row name={t('Payment','ទូទាត់')} value={method[r.method]}/>
   {cash&&<>
    <Row name={t('Received','ទទួល')} value={changeLabel({changeCents:cash.cents,changeRiel:cash.riel})}/>
    {cash.roundingHundredths!==0&&<Row name={t('Rounding','បង្គត់')} value={money(cash.roundingHundredths/100)}/>}
    <Row name={t('Change','ប្រាក់អាប់')} value={changeLabel(cash)}/>
   </>}
   <hr/>
   {r.wifi_password&&<div className="text-center">
    <strong>Wi-Fi {r.wifi_name}</strong>
    <p className="whitespace-pre-wrap">{t('Password','ពាក្យសម្ងាត់')} · {r.wifi_password}</p>
   </div>}
   <p className="text-center">{t('Thank you!','សូមអរគុណ!')}</p>
  </footer>
 </article>
}

export default function Receipt({id,api,t,close}){
 const ref=useRef(null)
 const {ok}=useFeedback()
 const [width,choose]=useState(()=>{
  try{return localStorage.getItem('receipt-width')==='58'?58:80}catch{return 80}
 })
 const [data,set]=useState(null)
 useEffect(()=>{
  let live=true
  ref.current.showModal()
  api('receipts/'+id).then(r=>{if(live)set(r)}).catch(()=>{if(live)set(false)})
  return ()=>{live=false}
 },[id,api])
 function resize(n){
  choose(n)
  try{localStorage.setItem('receipt-width',String(n))}catch{}
 }
 return <>
 <dialog ref={ref} onCancel={close} aria-labelledby="receipt-title" className="bg-stone-100">
  <div className="flex justify-between items-center">
   <h2 id="receipt-title" className="text-xl font-bold">{t('Receipt','បង្កាន់ដៃ')}</h2>
   <button className="w-12 text-2xl" aria-label={t('Close','បិទ')} onClick={close}>×</button>
  </div>
  {ok&&<p role="status" className="rounded-xl bg-emerald-100 p-3 mb-3">✓ {ok.text}</p>}
  {data===null?<Loading>{t('Preparing receipt…','កំពុងរៀបចំបង្កាន់ដៃ…')}</Loading>:data===false?<p role="alert">{t('Payment saved. Reopen the receipt from Sales.','បានបង់ប្រាក់។ សូមបើកបង្កាន់ដៃពីការលក់។')}</p>:<>
   <div className="flex gap-2 mb-3">{[58,80].map(n=><button className="option" key={n} aria-pressed={width===n} onClick={()=>resize(n)}>{n} mm</button>)}</div>
   <Slip r={data} t={t} width={width}/>
   <p className="my-3 text-sm">{t('Match the paper width in the print dialog. Use 100% scale and turn off headers and footers.','ជ្រើសទំហំក្រដាសឱ្យត្រូវគ្នា ប្រើទំហំ 100% ហើយបិទក្បាល និងជើងទំព័រ។')}</p>
   <button className="primary w-full" onClick={()=>window.print()}>{t('Print receipt','បោះពុម្ពបង្កាន់ដៃ')}</button>
  </>}
  <button className="w-full mt-2" onClick={close}>{t('Done','រួចរាល់')}</button>
 </dialog>
 {data&&createPortal(<div id="receipt-print"><style>{'@page { margin: 0; }'}</style><Slip r={data} t={t} width={width}/></div>,document.body)}
 </>
}
