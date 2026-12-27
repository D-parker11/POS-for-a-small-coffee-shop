import test from 'node:test'
import assert from 'node:assert/strict'
import {addItem,changeQty} from '../src/cart.js'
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
