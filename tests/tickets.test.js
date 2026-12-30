import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('order cards render bilingual modifiers and keep prices off barista tickets',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
 try{
  const {Tickets}=await vite.ssrLoadModule('/src/orders/Orders.jsx')
  const {Feedback}=await vite.ssrLoadModule('/src/components/Feedback.jsx')
  const rows=['sent','ready','preparing'].map((stage,id)=>({id,stage,daily_no:14+id,order_day:'2026-12-28',kind:'dine',label:'A5',total:11000,method:id?'qr':null,lines:[{qty:1,name:'Matcha',kh:'ម៉ាចា',size:'S',sugar:50}]}))
  for(const lang of [0,1]){
   const render=bar=>renderToStaticMarkup(React.createElement(Feedback,null,React.createElement(Tickets,{bar,t:(...words)=>words[lang],orders:{rows,state:'ready',shiftId:1}})))
   const cash=render(false),bar=render(true)
   assert.match(cash,/11,000/)
   assert.match(cash,/ticket-badges/)
   assert.match(bar,/50%/)
   assert.ok(bar.includes(lang?'ម៉ាចា':'Matcha'))
   assert.doesNotMatch(bar,/11,000|ticket-total|Checkout|Unpaid|មិនទាន់បង់/)
  }
 }finally{await vite.close()}
})
