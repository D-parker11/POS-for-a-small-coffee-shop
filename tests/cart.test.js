import test from 'node:test'
import assert from 'node:assert/strict'
import {addItem,changeQty} from '../shared/cart.js'
test('size affects riel price and sugar separates otherwise identical drinks',()=>{
 const latte={id:3,price_khr:8000}
 let cart=addItem({},latte,'M',0)
 cart=addItem(cart,latte,'M',0)
 cart=addItem(cart,latte,'M',50)
 cart=addItem(cart,latte,'L',50)
 assert.deepEqual(Object.values(cart).map(i=>[i.qty,i.unit]),[[2,9000],[1,9000],[1,10000]])
 assert.equal(Object.keys(changeQty(cart,'3:L:50',-1)).length,2)
 assert.equal(Object.values(addItem({},latte,'S',100))[0].unit,8000)
})

test('custom prices do not overwrite earlier lines or copy photos to drafts',()=>{
 const item={id:10,price_khr:4000,medium_khr:6700,large_khr:9300,photo:'sample'}
 const cart=addItem(addItem({},item,'M',50),{...item,medium_khr:7000},'M',50)
 assert.deepEqual(Object.values(cart).map(i=>i.unit),[6700,7000])
 assert.ok(Object.values(cart).every(i=>!('photo' in i)))
})

test('extra espresso is charged per coffee and kept separate from regular orders',()=>{
 const latte={id:3,category_id:2,price_khr:8000}
 let cart=addItem({},latte,'S',50)
 cart=addItem(cart,latte,'S',50,1)
 cart=addItem(cart,latte,'S',50,1)
 assert.deepEqual(Object.values(cart).map(i=>[i.shots,i.qty,i.unit]),[[0,1,8000],[1,2,10000]])
 for(const category_id of [1,3,4]){
  const [line]=Object.values(addItem({},{...latte,category_id},'M',0,1))
  assert.equal(line.unit,category_id===1?11000:9000)
 }
})

test('shot count and price changes keep distinct per-cup totals',()=>{
 const latte={id:3,category_id:2,price_khr:8000}
 let cart={}
 for(let n=0;n<=4;n++) cart=addItem(cart,latte,'S',50,n)
 cart=addItem(cart,{...latte,shot_khr:2500},'S',50,4)
 assert.deepEqual(Object.values(cart).map(i=>i.unit),[8000,10000,12000,14000,16000,18000])
 assert.throws(()=>addItem(cart,latte,'S',50,-1),RangeError)
})

import {parseShots} from '../shared/cart.js'
test('cashier can enter English or Khmer counts, blank means zero',()=>{
 assert.deepEqual(['','0','៣','12','៩៩','-1','1.5','100','1e1'].map(parseShots),[0,0,3,12,99,null,null,null,null])
 const [line]=Object.values(addItem({},{id:3,category_id:2,price_khr:8000,shot_khr:2500},'S',50,parseShots('៥')))
 assert.equal(line.unit,20500)
})
