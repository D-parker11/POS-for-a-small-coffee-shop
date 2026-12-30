import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {sql} from '../server/db.js'
import {sales} from '../server/reports/sales.js'

test('Phnom Penh daily sequence and payment date, week, month and staff boundaries',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(sql)
 await db.exec("INSERT INTO staff(shop_id,username,password_hash,role) VALUES(1,'a','test','cashier'),(1,'b','test','cashier')")
 const lines=[{id:3,category_id:2,qty:2,unit:8000,name:'Latte',kh:'ឡាតេ'}]
 async function add(created,paid=created,user=1){
  await db.query('UPDATE shifts SET closed_at=now() WHERE closed_at IS NULL')
  const {rows:[shift]}=await db.query('INSERT INTO shifts(opened_by,opening_khr,opening_cents) VALUES($1,0,0) RETURNING id',[user])
  const result=await db.query(`INSERT INTO orders(token,cashier,kind,label,lines,total,rate,stage,method,paid_by,created_at,paid_at,shift_id)
    VALUES(gen_random_uuid(),1,'away','',$1,16000,4000,'sent',$2,$3,$4,$5,$6) RETURNING daily_no`,
    [JSON.stringify(lines),paid?'cash':null,user,created,paid,shift.id])
  return result.rows[0].daily_no
 }
 await add('2026-11-30T16:00Z')
 await add('2026-12-05T10:00Z')
 await add('2026-12-28T10:00Z')
 await add('2026-12-29T15:00Z')
 assert.equal(await add('2026-12-29T16:59:59Z','2026-12-29T17:15Z'),2)
 assert.equal(await add('2026-12-29T17:00Z',undefined,2),1)
 assert.equal(await add('2026-12-29T17:01Z',null),2)
 const report=(period,role='owner')=>sales(db,{role,id:1},period,'2026-12-29T18:00Z')
 const daily=await report('day')
 assert.equal(daily.today,'2026-12-30')
 assert.equal(daily.drinks,4)
 assert.equal(daily.methods.cash,32000)
 assert.equal(daily.usd,8)
 assert.equal((await report('day','cashier')).total,16000)
 assert.equal((await report('week')).receipts.length,4)
 assert.equal((await report('month')).receipts.length,5)
 const history=(period,date)=>sales(db,{role:'owner'},period,'2027-01-10T00:00Z',date)
 await add('2026-12-31T17:00Z')
 const previous=await history('month','2026-12')
 assert.equal(previous.today,'2026-12-31')
 assert.equal(previous.total,80000)
 const annual=await history('year','2026')
 assert.equal(annual.total,96000)
 assert.equal(annual.items,12)
 assert.equal(annual.orders,6)
 assert.deepEqual(annual.months.map(m=>m.total),[16000,80000])
 assert.equal((await history('year','2025')).total,0)
})
