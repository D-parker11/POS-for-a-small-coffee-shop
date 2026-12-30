import {RefundForm,Refunds} from './Refunds.jsx'
import {Loading} from '../components/Feedback.jsx'
import {changeLabel} from '../orders/Cash.jsx'
import React,{useEffect,useState} from 'react'
import {money} from '../register/Drink.jsx'

export default function Sales({api,t,user,preview,alerts}){
 const current=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Phnom_Penh'}).format(new Date()).slice(0,7)
 const year=Number(current.slice(0,4))
 const [date,pick]=useState(current)
 const [period,select]=useState('day')
 const [report,set]=useState(null)
 const [refresh,reload]=useState(0)
 useEffect(()=>{set(null)},[period,date])
 useEffect(()=>{
  let live=true

  const load=()=>api('sales/'+(period==='history'?'month?date='+date:period==='year'?'year?date='+date.slice(0,4):period)).then(data=>{if(live)set(data)}).catch(()=>{if(live)set(false)})
  load()
  const timer=setInterval(load,30000)
  return ()=>{live=false;clearInterval(timer)}
 },[period,api,refresh,date,alerts.pending,alerts.approved])
 const methods={cash:t('Cash','សាច់ប្រាក់'),qr:'KHQR',card:t('Card','កាត'),other:t('Other','ផ្សេងៗ')}
 return <section className="max-w-4xl mx-auto grid gap-4">
 <div className="flex justify-between items-center gap-2">
 <h1 className="font-bold text-2xl">{user.role==='owner'?t('Shop sales','ការលក់របស់ហាង'):t('My sales','ការលក់របស់ខ្ញុំ')}</h1>
 <button className="rounded-xl px-4 bg-white" onClick={()=>reload(n=>n+1)}>{t('Refresh','ផ្ទុកឡើងវិញ')}</button></div>
 <div className="grid grid-cols-3 sm:flex gap-2">{[['day',t('Today','ថ្ងៃនេះ')],['week',t('This week','សប្តាហ៍នេះ')],['month',t('This month','ខែនេះ')],...(user.role==='owner'?[['history',t('By month','តាមខែ')],['year',t('By year','តាមឆ្នាំ')]]:[])].map(([key,name])=>
 <button key={key} className="option border border-stone-300" aria-pressed={period===key} onClick={()=>select(key)}>{name}</button>)}</div>
 {['history','year'].includes(period)&&<div className="flex flex-wrap gap-3 items-center">
 <select className="bg-white rounded-xl p-3" aria-label={t('Year','ឆ្នាំ')} value={date.slice(0,4)} onChange={e=>pick([current,e.target.value+date.slice(4)].sort()[0])}>
 {Array.from({length:year-1999},(_,i)=><option key={i}>{year-i}</option>)}</select>
 {period==='history'&&<select className="bg-white rounded-xl p-3" aria-label={t('Month','ខែ')} value={date} onChange={e=>pick(e.target.value)}>
 {Array.from({length:12},(_,i)=>{
 const key=date.slice(0,5)+String(i+1).padStart(2,'0')
 return <option key={key} value={key} disabled={key>current}>{new Date(2020,i,1).toLocaleString(t('en','km'),{month:'long'})}</option>
 })}</select>}
 </div>}
 {report===null?<Loading>{t('Loading sales…','កំពុងទាញការលក់…')}</Loading>:!report?<p role="alert">{t('Could not load sales. Refresh to retry.','សូមផ្ទុកឡើងវិញ។')}</p>:<>
 {report.refundWorkflow!==2?<p role="alert" className="rounded-xl bg-amber-100 p-4">{t('Restart the CoffeePOS server to enable refund approvals and payouts.','សូមបើកម៉ាស៊ីនមេ CoffeePOS ឡើងវិញ ដើម្បីអនុម័ត និងសងប្រាក់។')}</p>:<Refunds report={report} t={t} api={api} owner={user.role==='owner'} methods={methods} preview={preview} refresh={()=>reload(n=>n+1)}/>}
 {report.refunded>0&&<p>{t('Net sales after refunds','ការលក់ក្រោយសងប្រាក់')} · {money(report.total+report.refunded)} − {money(report.refunded)} = {money(report.total)}</p>}
 {report.months?<article className="bg-white rounded-2xl overflow-hidden">
 <div className="bg-emerald-950 text-white p-5">
 <p>{report.start} – {report.today} · {t('Shop sales','ការលក់របស់ហាង')}</p>
 <h2 className="text-3xl font-bold my-2">{money(report.total)}</h2>
 <p>≈ ${report.usd.toFixed(2)} · {report.orders} {t('paid orders','ការបញ្ជាទិញបានបង់')} · {report.items} {t('items','មុខ')}</p></div>
 <div className="grid grid-cols-4 p-3 text-sm text-right bg-emerald-50"><span className="text-left">{t('Month','ខែ')}</span><span>{t('Orders','បញ្ជាទិញ')}</span><span>{t('Items','មុខ')}</span><span>{t('Sales','ការលក់')}</span></div>
 {Array.from({length:12},(_,i)=>{
 const key=report.start.slice(0,5)+String(i+1).padStart(2,'0')
 const row=report.months.find(m=>m.month===key)
 return key<=current&&<button key={key} className="grid grid-cols-4 w-full p-3 text-right border-b border-stone-100 hover:bg-stone-50" onClick={()=>{pick(key);select('history')}}>
 <span className="text-left text-emerald-800 underline">{new Date(2020,i,1).toLocaleString(t('en','km'),{month:'short'})}</span>
 <span>{row?.orders??0}</span><span>{row?.items??0}</span><span className="break-words">{money(row?.total??0)}</span></button>
 })}</article>:<>
 <div className="bg-emerald-950 text-white rounded-2xl p-5">
 <p>{report.start}{period!=='day'&&' – '+report.today} · {t('Phnom Penh','ភ្នំពេញ')}</p>
 <h2 className="text-3xl font-bold mt-3">{money(report.total)}</h2>
 <p>≈ ${report.usd.toFixed(2)}</p>
 <div className="grid grid-cols-3 gap-2 border-t border-emerald-700 mt-4 pt-3">
 {[[t('Paid orders','បានបង់ប្រាក់'),report.receipts.filter(r=>!r.parent_id).length],[t('Drinks','ភេសជ្ជៈ'),report.drinks],[t('Bakery','នំ'),report.bakery]].map(([name,n])=>
 <div key={name}><strong className="block text-xl">{n}</strong>{name}</div>)}</div></div>
 <small>{user.role==='owner'?t('All staff payments','ការទូទាត់របស់បុគ្គលិកទាំងអស់'):t('Only payments you confirmed','តែការទូទាត់ដែលអ្នកបានបញ្ជាក់')} · {t('Order numbers restart at midnight.','លេខបញ្ជាទិញចាប់ផ្តើមឡើងវិញនៅពាក់កណ្តាលអធ្រាត្រ។')}</small>
 <div className="grid md:grid-cols-2 gap-4">
 <article className="bg-white rounded-2xl p-5"><h2 className="font-bold mb-2">{t('Items sold','ទំនិញដែលបានលក់')} · {report.drinks+report.bakery}</h2>
 {report.products.map(p=><div className="flex justify-between py-2 gap-2" key={p.id}><span>{t(p.name,p.kh)} × {p.qty}</span><strong>{money(p.total)}</strong></div>)}</article>
 <article className="bg-white rounded-2xl p-5"><h2 className="font-bold mb-2">{t('Payment methods','វិធីទូទាត់')}</h2>
 {Object.entries(methods).map(([key,name])=><div className="flex justify-between py-2" key={key}>{name}<strong>{money(report.methods[key])}</strong></div>)}</article></div>
 <article className="bg-white rounded-2xl p-5">
 <h2 className="font-bold mb-2">{t('Payment history','ប្រវត្តិទូទាត់')}</h2>
 {!report.receipts.length&&t('No payments for this period.','គ្មានការទូទាត់ក្នុងអំឡុងពេលនេះ។')}
 {report.receipts.map(r=><div key={r.id} className="border-t border-stone-200"><div className="flex items-center justify-between py-3 gap-2">
 <div><strong>#{r.daily_no}{r.parent_id&&' · '+t('Add-on','បន្ថែម')+' '+r.id}</strong> · {r.day} · {methods[r.method]}<small className="block">{t('Paid','បានបង់')} {r.paid} · {r.username} · {r.count} {t('items','មុខ')}</small>
 {r.cash_details&&<small className="block text-emerald-800">
 {t('Received','ទទួល')} {money(r.cash_details.riel)} + ${(r.cash_details.cents/100).toFixed(2)}
 {' · '}{t('Change','ប្រាក់អាប់')} {changeLabel(r.cash_details)}
 </small>}</div><div className="text-right"><strong>{money(r.total)}</strong>
 <button className="block ml-auto text-emerald-900 underline" onClick={()=>preview(r.id)}>{t('Receipt','បង្កាន់ដៃ')}</button></div></div>
 {report.refundWorkflow===2&&<RefundForm r={r} t={t} api={api} refresh={()=>reload(n=>n+1)} pending={report.refunds.find(f=>f.order_id===r.id&&['pending','approved'].includes(f.status))}/>}
 </div>)}
 </article></>}</>}
 </section>
}
