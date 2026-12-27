import React,{useEffect,useState} from 'react'
import {money} from './Drink.jsx'

export default function Sales({api,t,user}){
 const [period,select]=useState('day')
 const [report,set]=useState(null)
 const [refresh,reload]=useState(0)
 useEffect(()=>{
  let live=true
  set(null)
  const load=()=>api('sales/'+period).then(data=>{if(live)set(data)}).catch(()=>{if(live)set(false)})
  load()
  const timer=setInterval(load,30000)
  return ()=>{live=false;clearInterval(timer)}
 },[period,api,refresh])
 const methods={cash:t('Cash','សាច់ប្រាក់'),qr:'KHQR',card:t('Card','កាត'),other:t('Other','ផ្សេងៗ')}
 return <section className="max-w-4xl mx-auto grid gap-4">
 <div className="flex justify-between items-center gap-2">
 <h1 className="font-bold text-2xl">{user.role==='owner'?t('Shop sales','ការលក់របស់ហាង'):t('My sales','ការលក់របស់ខ្ញុំ')}</h1>
 <button className="rounded-xl px-4 bg-white" onClick={()=>reload(n=>n+1)}>{t('Refresh','ផ្ទុកឡើងវិញ')}</button></div>
 <div className="flex gap-2">{[['day',t('Today','ថ្ងៃនេះ')],['week',t('This week','សប្តាហ៍នេះ')],['month',t('This month','ខែនេះ')]].map(([key,name])=>
 <button key={key} className="option bg-white!" aria-pressed={period===key} onClick={()=>select(key)}>{name}</button>)}</div>
 {report===null?'…':!report?<p role="alert">{t('Could not load sales. Refresh to retry.','សូមផ្ទុកឡើងវិញ។')}</p>:<>
 <div className="bg-emerald-950 text-white rounded-2xl p-5">
 <p>{report.start}{period!=='day'&&' – '+report.today} · {t('Phnom Penh','ភ្នំពេញ')}</p>
 <h2 className="text-3xl font-bold mt-3">{money(report.total)}</h2>
 <p>≈ ${report.usd.toFixed(2)}</p>
 <div className="grid grid-cols-3 gap-2 border-t border-emerald-700 mt-4 pt-3">
 {[[t('Paid orders','បានបង់ប្រាក់'),report.receipts.length],[t('Drinks','ភេសជ្ជៈ'),report.drinks],[t('Bakery','នំ'),report.bakery]].map(([name,n])=>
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
 {report.receipts.map(r=><div key={r.day+':'+r.daily_no} className="border-t border-stone-200 flex items-center justify-between py-3 gap-2">
 <div><strong>#{r.daily_no}</strong> · {r.day} · {methods[r.method]}<small className="block">{t('Paid','បានបង់')} {r.paid} · {r.username} · {r.count} {t('items','មុខ')}</small></div><strong>{money(r.total)}</strong></div>)}
 </article></>}
 </section>
}
