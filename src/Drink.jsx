import React,{useState,useEffect,useRef} from 'react'
import {sizes,sugarLevels,unitPrice,drinkPrice,isCoffee,shotKhr} from './cart.js'

export const money=n=>n.toLocaleString('en-US')+' ៛'
export function Photo({id,photo}){
 const source=photo||(id&&id<=8?'/menu/'+id+'.webp':null)
 if(!source)return <span className="photo grid place-items-center text-3xl" aria-hidden="true">☕</span>
 return <span aria-hidden="true" className="photo" style={{backgroundImage:'url('+source+')'}}/>
}
export function Drink({item,t,close,add}){
 const ref=useRef(null)
 const [size,setSize]=useState('S')
 const [sugar,setSugar]=useState(100)
 const [shot,setShot]=useState(false)
 const price=drinkPrice(item,size,shot)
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
  {isCoffee(item)&&<label className="flex items-center gap-3 mt-5 rounded-xl bg-stone-100 p-3 cursor-pointer">
   <input type="checkbox" className="size-5 accent-emerald-900" checked={shot} onChange={e=>setShot(e.target.checked)}/>
   <span>{t('Extra espresso shot','បន្ថែមអេស្ព្រេសូ ១ ស្ហត')}</span>
   <strong className="ml-auto whitespace-nowrap">+{money(shotKhr)}</strong>
  </label>}
  <button className="mt-6 w-full rounded-xl bg-emerald-900 text-white p-3" onClick={()=>add(item,size,sugar,shot)}>
   {t('Add to order','បន្ថែម')} · {money(price)} <small>${(price/item.rate).toFixed(2)}</small>
  </button>
 </dialog>
}
