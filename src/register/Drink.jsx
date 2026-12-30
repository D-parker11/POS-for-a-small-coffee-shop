import React,{useState,useEffect,useRef} from 'react'
import {sizes,sugarLevels,unitPrice,drinkPrice,isCoffee,shotKhr,parseShots} from '../../shared/cart.js'

export const money=n=>n.toLocaleString('en-US')+' ៛'
export function Photo({id,photo}){
 const source=photo||(id&&id<=8?'/menu/'+id+'.webp':null)
 if(!source)return <span className="photo grid place-items-center text-3xl" aria-hidden="true">☕</span>
 return <span aria-hidden="true" className="photo" style={{backgroundImage:'url('+source+')'}}/>
}
export function Drink({item,t,close,add}){
 const ref=useRef(null)
 const [size,setSize]=useState(item.size||'S')
 const [sugar,setSugar]=useState(item.sugar??100)
 const [text,setText]=useState(String(item.shots||Number(!!item.extraShot)||''))
 const [ice,setIce]=useState(item.ice||'')
 const [note,setNote]=useState(item.note||'')
 const [qty,setQty]=useState(item.qty||1)
 const [problem,fail]=useState(null)
 const shot=parseShots(text)
 const price=shot===null?null:drinkPrice(item,size,shot)
 useEffect(()=>{ref.current.showModal()},[])
 return <dialog ref={ref} onCancel={close} aria-labelledby="drink-title">
  <div className="flex items-center gap-4">
   <div className="w-24 overflow-hidden rounded-xl"><Photo photo={item.photo} id={item.id}/></div>
   <h2 id="drink-title" className="text-xl font-bold flex-1">{t(item.name,item.kh)}</h2>
   <button className="w-12 text-2xl" aria-label={t('Close','បិទ')} onClick={close}>×</button>
  </div>
  <fieldset><legend>{t('Size','ទំហំ')}</legend>
   <div className="flex gap-2">{Object.keys(sizes).map(s=>
    <button key={s} className="option" aria-pressed={size===s} onClick={()=>setSize(s)}>
     {s}<small className="block">{money(unitPrice(item,s))}</small>
    </button>)}</div>
  </fieldset>
  <fieldset><legend>{t('Sugar level','កម្រិតស្ករ')}</legend>
   <div className="flex gap-1">{sugarLevels.map(n=>
    <button key={n} className="option" aria-pressed={sugar===n} onClick={()=>setSugar(n)}>{n}%</button>)}</div>
  </fieldset>
  <form onSubmit={e=>{e.preventDefault();if(shot!==null)fail(add(item,size,sugar,shot,ice,note.trim(),Number(qty)))}}>
   {isCoffee(item)&&<div className="mt-5">
    <label className="font-bold block mb-2" htmlFor="espresso-count">{t('Extra espresso shots','បន្ថែមអេស្ព្រេសូ')}</label>
    <div className="flex gap-3 items-center">
     <input id="espresso-count" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
      className="w-20 text-center rounded-xl border border-stone-400 p-3 text-lg focus:outline-emerald-800"
      value={text} onChange={e=>setText(e.target.value)} onFocus={e=>e.target.select()}
      aria-invalid={shot===null} aria-describedby="espresso-price"/>
     <div id="espresso-price" aria-live="polite" className="flex-1">
      {shot===null?t('Enter a whole number from 0 to 99.','សូមបញ្ចូលចំនួនគត់ពី ០ ដល់ ៩៩។'):
       <div className="flex flex-wrap justify-between gap-1"><span>× {money(shotKhr(item))}</span><strong>+{money(shot*shotKhr(item))}</strong></div>}
     </div>
    </div>
   </div>}
   <div className="access mt-3 grid gap-2">
   {item.category_id!==1&&<label>{t('Ice','ទឹកកក')}<select value={ice} onChange={e=>setIce(e.target.value)}>
   <option value="">{t('Standard','ធម្មតា')}</option><option value="none">{t('No ice','គ្មានទឹកកក')}</option><option value="less">{t('Less ice','ទឹកកកតិច')}</option><option value="extra">{t('Extra ice','ទឹកកកច្រើន')}</option></select></label>}
   <label>{t('Notes','កំណត់ចំណាំ')}<input maxLength={160} value={note} onChange={e=>setNote(e.target.value)}/></label>
   <label>{t('Quantity','ចំនួន')}<input required min="1" max="99" type="number" inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/></label>
   </div>
   {problem&&<p role="alert">{problem}</p>}
   <button type="submit"  disabled={shot===null} className="mt-6 w-full rounded-xl bg-emerald-900 text-white p-3 disabled:opacity-50">
    {item.key?t('Update','កែប្រែ'):t('Add to order','បន្ថែម')}{price!==null&&<> · {money(price*qty)} <small>${(price*qty/item.rate).toFixed(2)}</small></>}
   </button>
  </form>
 </dialog>
}
