import test from 'node:test'
import assert from 'node:assert/strict'
import {amount,settle} from '../shared/cash.js'

const cash={rate:4000,riel:0,cents:1000,mode:'riel',dollars:0}
test('cash input accepts Khmer digits and USD cents, rejects invalid amounts',()=>{
 assert.equal(amount('១២៥០០'),12500)
 assert.equal(amount('២.៥',true),250)
 assert.equal(amount('.05',true),5)
 for(const x of ['-1','1e4','2.333']) assert.ok(Number.isNaN(amount(x,true)))
 assert.ok(Number.isNaN(amount('2.5')))
})
test('calculate riel, dollar and mixed change',()=>{
 assert.equal(settle(13000,4000,cash).changeRiel,27000)
 assert.equal(settle(13000,4000,{...cash,mode:'usd'}).changeCents,675)
 const mixed=settle(13000,4000,{...cash,mode:'mixed',dollars:6})
 assert.equal(mixed.changeRiel,3000)
 assert.equal(mixed.changeCents,600)
 assert.equal(settle(14000,4000,{...cash,cents:200,riel:10000}).changeRiel,4000)
 assert.equal(settle(8000,4000,{...cash,cents:0,riel:8000}).changeRiel,0)
})
test('reject insufficient cash, negative amounts, stale rates and excessive dollar change',()=>{
 assert.equal(settle(41000,4000,cash).short,1000)
 assert.equal(settle(8000,4000,{...cash,riel:-1}),null)
 assert.equal(settle(8000,4100,cash),null)
 assert.equal(settle(13000,4000,{...cash,mode:'mixed',dollars:7}).excess,true)
})
test('round riel change once, preserving the difference for reconciliation',()=>{
 const result=settle(10000,4100,{...cash,rate:4100,cents:250})
 assert.equal(result.changeRiel,300)
 assert.equal(result.roundingHundredths,-5000)
})
