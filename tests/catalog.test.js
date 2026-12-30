import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('menu searches English and Khmer together and respects category selection',async()=>{
 const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
 try{
  const {Catalog}=await vite.ssrLoadModule('/src/register/Register.jsx')
  const items=[{id:3,name:'Iced latte',kh:'ឡាតេទឹកកក',category_id:2,price_khr:8000,rate:4000}]
  const render=(query,cat,lang)=>renderToStaticMarkup(React.createElement(Catalog,{query,cat,items,categories:[[2,'Coffee']],t:(...labels)=>labels[lang]}))
  assert.match(render(' LATTE ',0,1),/ឡាតេទឹកកក/)
  assert.match(render('ឡាតេ',2,0),/Iced latte/)
  assert.match(render('latte',3,0),/No matching products/)
  assert.match(render('',0,0),/8,000 ៛/)
  assert.match(render('',0,0),/\$2.00/)
 }finally{await vite.close()}
})
