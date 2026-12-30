import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {PGlite} from '@electric-sql/pglite'
import {sql} from '../server/db.js'
import {api} from '../server/api.js'

test('add-on payments share the original number and send only new items',async t=>{
 const db=new PGlite()
 await db.exec(sql)
 const app=express()
 app.use('/api',api(db))
 const server=app.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(async()=>{server.close();await db.close()})
 const origin='http://127.0.0.1:'+server.address().port
 async function request(path,body,cookie='',expected=200){
  const r=await fetch(origin+'/api/'+path,{headers:{origin,cookie,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)})
  assert.equal(r.status,expected,path)
  return {cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()}
 }
 const owner={username:'testowner',pin:'162847'}
 const cash={username:'testcash',pin:'902748',role:'cashier'}
 const bar={username:'testbar',pin:'729462',role:'barista'}
 await request('menu',undefined,'',401)
 const admin=(await request('setup',owner)).cookie
 await request('setup',owner,'',409)
 await request('staff',cash,admin)
 await request('staff',bar,admin)
 const cashier=await request('login',cash)
 const c=cashier.cookie
 const b=(await request('login',bar)).cookie
 const shiftId=(await request('shifts/open',{riel:0,cents:0},c)).data.id
 const post=async(payload,status=200)=>(await request('orders',payload,c,status)).data
 const open=async cookie=>(await request('orders',undefined,cookie)).data
 const line={id:3,size:'S',sugar:50,shots:0,qty:1,unit:8000}
 const sale={kind:'dine',label:'A2',lines:[line],shiftId,action:'pay',method:'qr'}
 const original=await post({...sale,token:crypto.randomUUID()})
 await request('orders',{id:original.id,version:1,action:'preparing'},b)
 const extra={...sale,parentId:original.id,token:crypto.randomUUID(),kind:'away',label:'B',lines:[{...line,sugar:25}],method:'cash',
  cash:{rate:4000,riel:8000,cents:0,mode:'riel',dollars:0}}
 const added=await post(extra)
 assert.equal(added.daily_no,original.daily_no)
 assert.notEqual(added.id,original.id)
 await post(extra,409)
 const [first,second]=await open(b)
 assert.equal(first.stage,'preparing')
 assert.equal(first.lines[0].sugar,50)
 assert.equal(second.parent_id,original.id)
 assert.equal(second.label,'A2')
 assert.equal(second.kind,'dine')
 assert.equal(second.stage,'sent')
 assert.equal(second.lines.length,1)
 assert.equal(second.lines[0].sugar,25)
 assert.equal(second.lines[0].qty,1)
 assert.equal(Number((await open(c)).find(o=>o.id===original.id).paid_total),16000)
 const report=(await request('sales/day',undefined,c)).data
 assert.equal(report.total,16000)
 assert.equal(report.methods.cash,8000)
 assert.equal(report.methods.qr,8000)
 assert.equal(report.receipts.length,2)
 assert.equal((await request('sales/year',undefined,admin)).data.orders,1)
 assert.equal(Number((await request('receipts/'+added.id,undefined,c)).data.total),8000)
 assert.equal(Number((await request('shifts',undefined,c)).data.active.expected_khr),8000)
 await post({id:original.id,version:2,action:'served'},409)
 await request('orders',{id:original.id,version:2,action:'ready'},b)
 await post({id:original.id,version:3,action:'served'})
 await post({...extra,token:crypto.randomUUID()},410)
 await post({...extra,token:crypto.randomUUID(),parentId:added.id},410)
 await db.exec(sql)
 assert.equal((await post({...sale,token:crypto.randomUUID()})).daily_no,original.daily_no+1)

 await db.exec("INSERT INTO ingredients(name,unit,threshold) VALUES('Beans','g',0); INSERT INTO recipes VALUES(3,1,'all',10,0)")
 const held=await post({...sale,token:crypto.randomUUID(),action:'hold'})
 await post({...sale,id:held.id,version:1,action:'later'})
 assert.equal((await open(c)).find(o=>o.id===held.id).canAppend,true)
 assert.equal((await open(b)).some(o=>o.id===held.id),true)
 const append={...sale,id:held.id,version:2,append:true,expectedTotal:16000}
 await post({...append,expectedTotal:8000},422)
 await post(append)
 await post(append,409)
 assert.equal((await open(b)).find(o=>o.id===held.id).lines.length,2)
 assert.equal(Number((await request('receipts/'+held.id,undefined,c)).data.total),16000)
 assert.equal(Number((await db.query('SELECT balance FROM stock_balance WHERE id=1')).rows[0].balance),-20)

 const later=await post({...sale,token:crypto.randomUUID(),action:'later'})
 const sales=async()=> (await request('sales/day',undefined,c)).data.total
 const before=await sales()
 assert.equal((await open(c)).find(o=>o.id===later.id).method,null)
 await request('orders',{id:later.id,version:1,action:'preparing'},b)
 await request('orders',{id:later.id,version:2,action:'ready'},b)
 await post({id:later.id,version:3,action:'served'})
 assert.equal((await open(c)).find(o=>o.id===later.id).stage,'served')
 assert.equal(await sales(),before)
 const pay={id:later.id,version:4,action:'pay',method:'qr',shiftId}
 await post(pay)
 await post(pay,409)
 assert.equal(await sales(),before+8000)
 assert.equal((await open(c)).some(o=>o.id===later.id),false)
 assert.equal(Number((await db.query('SELECT balance FROM stock_balance WHERE id=1')).rows[0].balance),-30)
})
