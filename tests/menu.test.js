import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {menu,sql} from '../server/db.js'
test('seed is repeatable and rate changes preserve riel prices',async()=>{
 const db=new PGlite()
 try{
 await db.exec(sql);await db.exec(sql)
 const rows=await menu(db)
 assert.equal(rows.length,8)
 await db.exec('UPDATE shops SET khr_per_usd=4100; UPDATE products SET active=false WHERE id=8')
 const updated=await menu(db)
 assert.equal(updated.length,7)
 assert.equal(updated[0].rate,4100)
 assert.equal(updated[0].price_khr,rows[0].price_khr)
 }finally{await db.close()}
})
