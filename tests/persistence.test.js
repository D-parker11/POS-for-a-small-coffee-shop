import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openLocal,menu} from '../server/db.js'
import {readDraft,writeDraft} from '../src/register/draft.js'
import {addItem} from '../shared/cart.js'

test('local database preserves changes across a restart',async()=>{
  const path=await mkdtemp(join(tmpdir(),'coffee-test-'))
  let db
  try{
    db=await openLocal(path)
    await db.exec('UPDATE shops SET khr_per_usd=4100; DELETE FROM products WHERE id=8')
    await db.close()
    db=await openLocal(path)
    const rows=await menu(db)
    assert.equal(rows.length,7)
    assert.equal(rows[0].rate,4100)
  }finally{
    if(db&&!db.closed) await db.close()
    await rm(path,{recursive:true,force:true})
  }
})

test('restore different drink options, clear and handle unavailable storage',()=>{
  let data
  const store={getItem:()=>data,setItem:(_,v)=>data=v,removeItem:()=>data=null}
  const latte={id:3,name:'Latte',kh:'ឡាតេ',price_khr:8000}
  const cart=addItem(addItem({},latte,'M',0),latte,'L',75)
  assert.ok(writeDraft(cart,store))
  assert.deepEqual(readDraft(store).cart,cart)
  assert.ok(writeDraft({},store))
  assert.equal(data,null)
  data='broken'
  assert.equal(readDraft(store).ok,false)
  assert.equal(writeDraft(cart,{}),false)
})

test('the owner retains the original practice cart and cashiers have separate drafts',()=>{
  const data=new Map()
  const store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  const cart=addItem({},{id:1,name:'Espresso',kh:'អេស្ព្រេសូ',price_khr:5000},'L',0)
  data.set('coffee-pos:practice:v1',JSON.stringify(cart))
  assert.deepEqual(readDraft(store,'owner').cart,cart)
  assert.deepEqual(readDraft(store,2).cart,{})
  writeDraft(cart,store,2)
  writeDraft({},store,2)
  assert.deepEqual(readDraft(store,'owner').cart,cart)
})
