import React,{useState} from 'react'
import {useFeedback} from '../components/Feedback.jsx'
import {money} from '../register/Drink.jsx'
import {Details} from '../orders/Orders.jsx'

function useRefund(api,t,refresh){
 const {ask,error,success}=useFeedback()
 const [busy,wait]=useState(false)
 async function submit(path,data,title,body,message,secret){
  if(busy||!await ask({title,body,accept:title,cancel:t('Back','ត្រឡប់'),danger:true}))return
  wait(true)
  try{
   await api(path,secret?{...data,pin:secret.value}:data)
   success(message)
   refresh()
  }catch(code){
   refresh()
   error(code===403?t('Owner PIN required. Check the PIN and try again.','សូមពិនិត្យ PIN ម្ចាស់ហាង។'):
    code===429?t('Too many attempts. Wait a minute.','សូមរង់ចាំមួយនាទី។'):
    code===428?t('Use your own open shift to complete a refund.','សូមបើកវេនរបស់អ្នកដើម្បីសងប្រាក់។'):
    t('Check refund history and refresh before retrying. The ticket or shift may have changed.','ពិនិត្យប្រវត្តិសងប្រាក់ ហើយផ្ទុកឡើងវិញមុនព្យាយាមម្ដងទៀត។'))
  }finally{wait(false)}
 }
 return {busy,submit}
}

export function RefundForm({r,t,api,refresh,pending}){
 const [editing,edit]=useState(false)
 const [qty,set]=useState(()=>r.lines.map(()=>0))
 const [reason,write]=useState('')
 const [token]=useState(()=>crypto.randomUUID())
 const {busy,submit}=useRefund(api,t,refresh)
 const total=r.lines.reduce((n,l,i)=>n+qty[i]*l.unit,0)
 const remaining=r.lines.reduce((n,l)=>n+l.remaining*l.unit,0)
 if(pending)return <p className="text-amber-800">{pending.status==='approved'?t('Approved · Awaiting payout','បានអនុម័ត · រង់ចាំសងប្រាក់'):t('Awaiting owner approval','រង់ចាំម្ចាស់ហាងអនុម័ត')}</p>
 if(!remaining)return <p>{t('Fully refunded','បានសងប្រាក់ទាំងអស់')}</p>
 const title=t('Request refund','ស្នើសុំសងប្រាក់')
 return <div className="pb-2">
 {remaining<r.total&&<small>{t('Refunded','បានសងប្រាក់')} · {money(r.total-remaining)} · </small>}
 <button className="text-red-800 underline" onClick={()=>edit(!editing)}>{editing?t('Cancel','បោះបង់'):t('Refund','សងប្រាក់')}</button>
 {editing&&<div className="grid gap-3 bg-stone-50 p-4 rounded-xl">
 <strong>{t('Select quantities to refund','ជ្រើសរើសចំនួនត្រូវសង')} · #{r.daily_no}</strong>
 {r.lines.map((l,i)=>l.remaining>0&&<label key={i} className="flex items-center justify-between gap-2">
 <span>{t(l.name,l.kh)} · {money(l.unit)}<Details i={l} t={t}/></span>
 <select className="p-3 bg-white rounded-lg" value={qty[i]} onChange={e=>set(qty.map((n,j)=>j===i?Number(e.target.value):n))}>
 {Array.from({length:l.remaining+1},(_,j)=><option key={j}>{j}</option>)}</select></label>)}
 <label>{t('Reason for refund','មូលហេតុសងប្រាក់')}<input className="bg-white rounded-lg p-3 w-full" maxLength={300} value={reason} onChange={e=>write(e.target.value)}/></label>
 <button className="primary" disabled={!total||!reason.trim()||busy} onClick={()=>submit('refunds',
 {orderId:r.id,version:r.version,token,quantities:qty,reason},title,'#'+r.daily_no+' · '+money(total)+' · '+reason,
 t('Refund requested. Awaiting owner approval.','បានស្នើសុំសងប្រាក់។ រង់ចាំម្ចាស់ហាងអនុម័ត។'))}>{title} · {money(total)}</button>
 </div>}</div>
}

function Entry({f,api,refresh,t,owner,shiftId,methods,preview}){
 const [restore,toggle]=useState(false)
 const {busy,submit}=useRefund(api,t,refresh)
 const pending=f.status==='pending'
 const restock=restore&&f.stage==='sent'&&f.tracked
 const approve=t('Approve refund','អនុម័តការសងប្រាក់'),decline=t('Decline','បដិសេធ')
 const payout=f.method==='cash'?t('Pay from the open drawer in KHR.','សងជារៀលពីថតប្រាក់ដែលបើក។'):
 t('Return the money manually. CoffeePOS does not transfer funds.','សងប្រាក់ដោយខ្លួនឯង។ CoffeePOS មិនផ្ទេរប្រាក់ទេ។')
 const decide=yes=>{
  const secret=owner?null:{value:''}
  return submit('refunds/decision',{id:f.id,status:yes?'approved':'declined',restock:yes&&restock},yes?approve:decline,
   <div className="grid gap-2"><strong>#{f.daily_no} · {methods[f.method]} · {money(f.amount)}</strong>
   <p>{f.reason}</p>
   {yes&&<p>{t('Approval only. Record the payout separately.','អនុម័តប៉ុណ្ណោះ។ កត់ត្រាការសងប្រាក់ដោយឡែក។')}</p>}
   {yes&&restock&&<p>{t('Restore unused ingredients at payout if preparation has not started.','បញ្ចូលគ្រឿងផ្សំវិញពេលសងប្រាក់ បើមិនទាន់ចាប់ផ្តើមឆុង។')}</p>}
   {secret&&<label>{t('Owner PIN · 6 digits','PIN ម្ចាស់ហាង · ៦ ខ្ទង់')}
   <input type="password" autoComplete="off" inputMode="numeric" maxLength={6} className="w-full p-3 rounded-lg border" onChange={e=>secret.value=e.target.value}/></label>}</div>,
   yes?t('Approved · Awaiting payout','បានអនុម័ត · រង់ចាំសងប្រាក់'):t('Refund declined','បានបដិសេធការសងប្រាក់'),secret)
 }
 const paid=t('Confirm money returned','បញ្ជាក់ថាបានសងប្រាក់')
 const complete=()=>submit('refunds/complete',{id:f.id,shiftId},paid,
  <div className="grid gap-2"><strong>#{f.daily_no} · {methods[f.method]} · {money(f.amount)}</strong>
  {payout}<strong>{t('Confirm only after the customer receives the money.','បញ្ជាក់តែក្រោយអតិថិជនទទួលបានប្រាក់សង។')}</strong></div>,
  t('Refund completed','បានសងប្រាក់រួចរាល់'))
 return <div className="grid gap-2 py-3 border-t border-stone-200 break-words">
 <div className="flex flex-wrap justify-between gap-2"><button className="underline" onClick={()=>preview(f.order_id)}>{t('Receipt','បង្កាន់ដៃ')} #{f.daily_no}{f.parent_id&&' · '+t('Add-on','បន្ថែម')+' '+f.order_id} · {f.day}</button>
 <strong>{methods[f.method]} · {money(f.amount)}</strong></div>
 <small>#{f.id} · {f.stamp} · {f.requester} {f.reviewer&&' → '+f.reviewer} {f.completer&&' → '+f.completer} · {({pending:t('Pending','រង់ចាំ'),approved:t('Approved · Awaiting payout','បានអនុម័ត · រង់ចាំសងប្រាក់'),completed:t('Completed','បានសងប្រាក់រួចរាល់'),declined:t('Declined','បានបដិសេធ')})[f.status]}</small>
 {f.lines.map(l=><div key={l.idx}>{l.qty} × {t(l.name,l.kh)} · {money(l.unit*l.qty)}<Details i={l} t={t}/></div>)}
 <p>{f.reason}</p>
 {f.restocked&&<small>{t('Stock restored','បានបញ្ចូលស្តុកវិញ')}</small>}
 {pending&&<>
 {!owner&&<p>{t('Saved for later review. If present, the owner can enter their PIN here.','បានរក្សាទុកសម្រាប់ពិនិត្យពេលក្រោយ។ ម្ចាស់ហាងអាចបញ្ចូល PIN នៅទីនេះ។')}</p>}
 {f.stage==='sent'&&f.tracked&&<label><input type="checkbox" checked={restore} onChange={e=>toggle(e.target.checked)}/> {t('Restore ingredients only if unused','បញ្ចូលគ្រឿងផ្សំវិញ បើមិនទាន់ប្រើ')}</label>}
 <div className="flex gap-3"><button className="option" disabled={busy} onClick={()=>decide(false)}>{decline}</button>
 <button className="primary" disabled={busy} onClick={()=>decide(true)}>{approve}{!owner&&' · PIN'}</button></div>
 </>}
 {f.status==='approved'&&<div className="bg-emerald-50 p-3 rounded-xl grid gap-2">
 {shiftId?<><p>{payout}</p><button className="primary" disabled={busy} onClick={complete}>{paid} · {money(f.amount)}</button></>:
 <p>{t('The cashier who recorded the sale or the owner must open their own shift to complete this refund.','អ្នកគិតលុយដែលបានលក់ ឬម្ចាស់ហាង ត្រូវបើកវេនផ្ទាល់ខ្លួនដើម្បីសងប្រាក់។')}</p>}
 </div>}
 </div>
}

export function Refunds({report,t,...props}){
 const pending=report.refunds.filter(f=>['pending','approved'].includes(f.status))
 const history=report.refunds.filter(f=>['declined','completed'].includes(f.status))
 return <>
 {pending.length>0&&<article className="bg-amber-50 p-4 rounded-xl"><h2 className="font-bold">{t('Open refunds · All dates','សំណើសងប្រាក់ · គ្រប់កាលបរិច្ឆេទ')} ({pending.length})</h2>
 {pending.map(f=><Entry key={f.id} f={f} t={t} shiftId={report.shiftId} {...props}/>)}</article>}
 {history.length>0&&<details className="bg-white rounded-xl p-4"><summary className="cursor-pointer font-bold">{t('Refund history','ប្រវត្តិសងប្រាក់')} · {money(report.refunded)}</summary>
 {history.map(f=><Entry key={f.id} f={f} t={t} {...props}/>)}</details>}
 </>
}
