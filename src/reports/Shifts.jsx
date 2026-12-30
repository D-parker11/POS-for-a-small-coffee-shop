import React,{useState,useEffect,useCallback,useRef} from 'react'
import {amount} from '../../shared/cash.js'
import {money} from '../register/Drink.jsx'
import {useFeedback,Loading} from '../components/Feedback.jsx'

const usd=cents=>'$'+(cents/100).toFixed(2)
const stamp=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Phnom_Penh',dateStyle:'short',timeStyle:'short'})

export function useDrawer(api){
 const [data,set]=useState(null)
 const version=useRef(0)
 const refresh=useCallback(async()=>{
  const seq=++version.current
  try{
   const next=await api('shifts')
   if(seq===version.current)set(next)
  }catch{if(seq===version.current)set(false)}
 },[api])
 useEffect(()=>{
  refresh()
  const timer=setInterval(refresh,15000)
  window.addEventListener('focus',refresh)
  return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[refresh])
 return {data,refresh}
}

function variance(n,format,t){
 return <span className={n<0?'text-red-800':n>0?'text-amber-800':'text-emerald-800'}>
 {n===0?t('Balanced','ត្រឹមត្រូវ'):n<0?t('Short','ខ្វះ'):t('Over','លើស')} {n!==0&&format(Math.abs(n))}</span>
}

export function Report({row,t,riel=row.counted_khr,cents=row.counted_cents}){
 const counted=riel!=null&&cents!=null
 return <div className="text-sm">
 <p className="my-3">#{row.id} · {row.opener} · {stamp(row.opened_at)}</p>
 <div className="grid grid-cols-[1fr_auto_auto] text-right gap-x-3 gap-y-2 tabular-nums">
 <span/><strong>KHR</strong><strong>USD</strong>
 {[[t('Opening float','ប្រាក់ដើម'),'opening'],[t('Received','ទទួល'),'received'],[t('Change given','ប្រាក់អាប់'),'change'],[t('Expected','ប្រាក់រំពឹងទុក'),'expected']].map(([name,key])=>
 <React.Fragment key={key}><span className="text-left">{name}</span><span>{money(Number(row[key+'_khr']))}</span><span>{usd(row[key+'_cents'])}</span></React.Fragment>)}
 {Number(row.refunded_khr)>0&&<><span className="text-left">{t('Cash refunds','សងសាច់ប្រាក់')}</span><span>−{money(Number(row.cash_refund_khr))}</span><span>$0.00</span></>}
 {counted&&<>
 <span className="text-left">{t('Counted','រាប់បាន')}</span><strong>{money(Number(riel))}</strong><strong>{usd(cents)}</strong>
 <span className="text-left">{t('Difference','ភាពខុសគ្នា')}</span>
 {variance(riel-row.expected_khr,money,t)}{variance(cents-row.expected_cents,usd,t)}
 </>}
 </div>
 <p className="border-t border-stone-200 mt-4 pt-3">{t('Sales · All methods','ការលក់សរុប')} · {row.paid_count} {t('payments','ការទូទាត់')} · {money(Number(row.sales_khr))}</p>
 {Number(row.refunded_khr)>0&&<p>{t('Refunds included','រួមបញ្ចូលប្រាក់សង')} · {money(Number(row.refunded_khr))}</p>}
 {row.closed_at&&<p>{t('Closed by','បិទដោយ')} {row.closer} · {stamp(row.closed_at)}</p>}
 {row.note&&<p className="mt-2 break-words">{row.note}</p>}
 </div>
}

function Count({onOpened,row,api,drawer,t}){
 const {ask,success,error}=useFeedback()
 const [khr,k]=useState(''),[usdText,u]=useState(''),[note,write]=useState(''),[busy,wait]=useState(false)
 const riel=amount(khr),cents=amount(usdText,true)
 const valid=!!khr.trim()&&!!usdText.trim()&&Number.isSafeInteger(riel)&&Number.isSafeInteger(cents)
 const title=row?t('Close shift','បិទវេន'):t('Open shift','បើកវេន')
 async function submit(e){
  e.preventDefault()
  if(!valid||busy)return
  const body=row?<><Report row={row} t={t} riel={riel} cents={cents}/><p className="mt-3">{t('The final count cannot be edited after closing.','មិនអាចកែប្រែចំនួនប្រាក់ក្រោយបិទវេនទេ។')}</p></>:
   t('Starting cash','ប្រាក់ដើម')+' · '+money(riel)+' + '+usd(cents)
  if(!await ask({title:title+'?',body,cancel:t('Go back','ត្រឡប់'),accept:title,danger:!!row}))return
  wait(true)
  try{
   const result=await api(row?'shifts/close':'shifts/open',{id:row?.id,refundCount:row?.refund_count,count:row?.paid_count,riel,cents,note})
   if(!row)onOpened?.()
   error(null)
   success('#'+result.id+' · '+(row?t('Shift closed','បានបិទវេន'):t('Shift opened','បានបើកវេន')))
  }catch(code){
   error(code===409?t('The drawer changed. Review the current totals before trying again.','ទិន្នន័យបានប្តូរ។ សូមពិនិត្យម្តងទៀត។'):t('Check shift history before retrying.','ពិនិត្យប្រវត្តិវេនមុនព្យាយាមម្ដងទៀត។'))
  }finally{await drawer.refresh();wait(false)}
 }
 return <form onSubmit={submit} className="bg-white rounded-2xl p-5 overflow-auto">
 <h2 className="font-bold text-xl">{row?t('Active shift','វេនកំពុងបើក'):title}</h2>
 {row&&<Report row={row} t={t} riel={valid?riel:null} cents={valid?cents:null}/>}
 <p className="mt-5 font-bold">{row?t('Cash counted in drawer','ប្រាក់ដែលរាប់បានក្នុងថត'):t('Starting cash in drawer','ប្រាក់ដើមក្នុងថត')}</p>
 <small>{t('Enter 0 for any currency you do not have.','បញ្ចូល ០ ប្រសិនបើគ្មានប្រាក់ប្រភេទនោះ។')}</small>
 <div className="access grid grid-cols-2 gap-3 my-4">
 <label>KHR (៛)<input disabled={busy} required inputMode="numeric" placeholder="0" value={khr} onChange={e=>k(e.target.value)}/></label>
 <label>USD ($)<input disabled={busy} required inputMode="decimal" placeholder="0.00" value={usdText} onChange={e=>u(e.target.value)}/></label>
 </div>
 {(!Number.isFinite(riel)||!Number.isFinite(cents))&&<p role="alert">{t('Enter whole riel and up to two decimal places for dollars.','បញ្ចូលប្រាក់រៀលជាចំនួនគត់ និងដុល្លារដល់ពីរខ្ទង់ក្រោយក្បៀស។')}</p>}
 {row&&<label className="access">{t('Closing note (optional)','កំណត់ចំណាំពេលបិទវេន')}<input disabled={busy} maxLength={300} value={note} onChange={e=>write(e.target.value)}/></label>}
 <button disabled={!valid||busy} className="primary mt-4 w-full">{busy?<Loading>{t('Saving…','កំពុងរក្សាទុក…')}</Loading>:title}</button>
 </form>
}

export function Shifts({onOpened,drawer,t,api}){
 const {data,refresh}=drawer
 if(data===null)return <Loading>{t('Loading shift…','កំពុងទាញវេន…')}</Loading>
 if(!data)return <button className="primary" onClick={refresh}>{t('Retry loading shifts','ព្យាយាមម្ដងទៀត')}</button>
 const row=data.active
 return <section className="max-w-4xl mx-auto">
 <div className="flex items-center justify-between mb-4"><h1 className="text-2xl font-bold">{t('Cash drawer','ថតប្រាក់')}</h1><button onClick={refresh}>{t('Refresh','ផ្ទុកឡើងវិញ')}</button></div>
 <div className="grid lg:grid-cols-2 items-start gap-5">
 <div className="min-w-0">
 {row?.locked?<p role="alert">{t('Drawer in use by','ថតប្រាក់កំពុងប្រើដោយ')} {row.opener}</p>:<Count onOpened={onOpened} key={row?.id||0} row={row} api={api} drawer={drawer} t={t}/>}
 {row&&!data.payId&&!row.locked&&<p>{t('Only the employee who opened this shift can take payments.','មានតែអ្នកបើកវេនប៉ុណ្ណោះដែលអាចទទួលប្រាក់។')}</p>}
 </div>
 <div className="min-w-0"><h2 className="text-lg font-bold mb-3">{t('Recent closed shifts','ប្រវត្តិវេនបានបិទ')}</h2>
 {!data.history.length&&t('No closed shifts yet.','មិនទាន់មានវេនបានបិទ។')}
 {data.history.map(r=><details className="p-4 bg-white rounded-xl mb-2 overflow-auto" key={r.id}>
 <summary className="cursor-pointer">#{r.id} · {r.opener} · {stamp(r.closed_at)}</summary>
 <Report row={r} t={t}/></details>)}</div>
 </div></section>
}
