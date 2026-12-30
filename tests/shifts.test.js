import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('closing report keeps USD and KHR variances separate in both languages',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
 try{
  const {Report}=await vite.ssrLoadModule('/src/reports/Shifts.jsx')
  const row={id:1,opener:'staff',opened_at:'2026-12-28T02:00Z',opening_khr:100000,opening_cents:5000,
   received_khr:10000,received_cents:500,change_khr:4000,change_cents:0,expected_khr:106000,expected_cents:5500,
   counted_khr:105000,counted_cents:5600,paid_count:2,sales_khr:52000}
  for(const lang of [0,1]){
   const html=renderToStaticMarkup(React.createElement(Report,{row,t:(...words)=>words[lang]}))
   for(const value of ['106,000','$55.00','52,000',lang?'ខ្វះ 1,000':'Short 1,000',lang?'លើស $1.00':'Over $1.00'])assert.ok(html.includes(value),value)
  }
 }finally{await vite.close()}
})
