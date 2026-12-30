import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('thermal receipt renders English and Khmer, modifiers, dual totals and mixed change',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
 try{
  const {Slip}=await vite.ssrLoadModule('/src/orders/Receipt.jsx')
  const r={shop:'CoffeePOS',daily_no:7,day:'2026-12-28',paid:'2026-12-29 00:01',username:'staff',
   kind:'away',method:'cash',rate:4000,total:13000,
   lines:[{name:'Latte',kh:'ឡាតេ',size:'M',sugar:50,shots:2,shot_khr:2000,qty:1,unit:13000,note:'less foam'}],
   cash_details:{riel:0,cents:1000,changeCents:600,changeRiel:3000,roundingHundredths:0}}
  for(const width of [58,80]){
   for(const lang of [0,1]){
    const html=renderToStaticMarkup(React.createElement(Slip,{r,width,t:(...words)=>words[lang]}))
    for(const value of [width+'mm',lang?'ឡាតេ':'Latte','13,000','$3.25','$6.00 + 3,000','2 × 2,000','less foam','2026-12-28','#7'])assert.ok(html.includes(value),value)
   }
  }
 }finally{await vite.close()}
})
