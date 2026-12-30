import React from 'react'
import {money} from '../register/Drink.jsx'

export function changeLabel(result){
 return [result.changeCents?'$'+(result.changeCents/100).toFixed(2):'',result.changeRiel?money(result.changeRiel):''].filter(Boolean).join(' + ')||money(0)
}
export function Cash({t,total,rate,input,set,result}){
 function field(key,label){
  return <label className="min-w-0 flex-1">{label}
   <input inputMode={key==='usd'?'decimal':'numeric'} placeholder="0" value={input[key]}
    onChange={e=>set({...input,[key]:e.target.value})}/>
  </label>
 }
 return <section className="access grid gap-3">
 <strong>{t('Amount due','ត្រូវបង់')} · {money(total)}</strong>
 <small>$1 = {money(rate)}</small>
 <div className="flex gap-2">{field('riel',t('Received ៛','ទទួល ៛'))}{field('usd',t('Received $','ទទួល $'))}</div>
 <button className="bg-white rounded-xl" onClick={()=>set({...input,riel:String(total),usd:'',dollars:'',mode:'riel'})}>{t('Exact riel','ប្រាក់រៀលគ្រប់ចំនួន')} · {money(total)}</button>
 <label>{t('Return change in','អាប់ជា')}
 <select value={input.mode} onChange={e=>set({...input,mode:e.target.value,dollars:''})}>
 <option value="riel">KHR</option><option value="usd">USD</option><option value="mixed">USD + KHR</option>
 </select></label>
 {input.mode==='mixed'&&field('dollars',t('Whole dollars to give back','ចំនួនដុល្លារត្រូវអាប់'))}
 <div aria-live="polite" className="bg-white rounded-xl p-3">
 {!result?t('Check the amounts entered.','ពិនិត្យចំនួនប្រាក់។'):result.short?
 <span className="text-amber-800">{t('Still due','នៅខ្វះ')} · {money(result.short)}</span>:result.excess?
 t('Reduce the dollars returned.','បន្ថយប្រាក់ដុល្លារដែលត្រូវអាប់។'):
 <><strong className="block">{t('Change','ប្រាក់អាប់')} · {changeLabel(result)}</strong>
 {result.roundingHundredths!==0&&<small>{t('Rounding adjustment','ការបង្គត់')} · {result.roundingHundredths/100} ៛</small>}</>}
 </div>
 </section>
}
