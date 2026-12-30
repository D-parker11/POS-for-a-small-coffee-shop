import React from 'react'
import {Photo,money} from './Drink.jsx'

const paths={
 cup:'M3 7h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 8h2a3 3 0 0 1 0 6h-2 M7 2v2m4-2v2M2 22h17',
 order:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 tickets:'M5 3h14v19l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3',
 sales:'M3 3v18h18M8 16v-5m5 5V6m5 10V9',
 shift:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 bag:'M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4',
 down:'M6 9l6 6 6-6',
 plus:'M5 12h14M12 5v14',
 box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 3q4 1 4 6',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
}
export function Icon({name,size=21}){
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Catalog({items,categories,cat,filter,query,search,t,title,rate,busy,pick,err}){
 const term=query.trim().normalize().toLowerCase()
 const visible=items.filter(i=>(!cat||i.category_id===cat)&&[i.name,i.kh].some(n=>n?.normalize().toLowerCase().includes(term)))
 const hint=t('Search the menu','ស្វែងរកមុខទំនិញ')
 return <section className="catalog">
 <div className="catalog-tools">
 <div className="catalog-title"><h1>{title}</h1>
 <label><Icon name="search" size={19}/><input type="search" placeholder={hint} aria-label={hint} value={query} onChange={e=>search(e.target.value)}/></label></div>
 <nav aria-label={t('Categories','ប្រភេទ')}>{[[0,t('All','ទាំងអស់')],...categories].map(([id,name])=>
 <button key={id} aria-pressed={cat===id} onClick={()=>filter(id)}>{name}</button>)}</nav>
 </div>
 {err?<p role="alert">{t('Menu unavailable. Reload to retry.','មិនអាចបង្ហាញម៉ឺនុយបានទេ')}</p>:!visible.length&&items.length>0?
 <div className="text-center py-10"><p>{t('No matching products','រកមិនឃើញផលិតផល')}</p><button className="underline" onClick={()=>{filter(0);search('')}}>{t('Show all products','បង្ហាញផលិតផលទាំងអស់')}</button></div>:null}
 <div className="product-grid">{visible.map(i=>
 <button disabled={busy} key={i.id} onClick={()=>pick(i)}>
 <Photo photo={i.photo} id={i.id}/>
 <span className="product-info"><strong>{t(i.name,i.kh)}</strong>
 <span>{money(i.price_khr)} <small>${(i.price_khr/(rate??i.rate)).toFixed(2)}</small></span>
 <i><Icon name="plus" size={18}/></i></span></button>)}</div>
 </section>
}
