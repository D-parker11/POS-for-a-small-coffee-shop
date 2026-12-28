import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {sql} from '../server/db.js'

test('one stock movement aggregates mixed sizes, ignores cancelled tickets and survives migration',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(sql)
 await db.exec(`
  INSERT INTO staff(shop_id,username,password_hash,role) VALUES (1,'example','test','cashier');
  INSERT INTO ingredients(name,unit,threshold) VALUES ('Milk','ml',50);
  INSERT INTO recipes VALUES (3,1,'all',150,0),(3,1,'L',220,0);
  INSERT INTO orders(token,cashier,kind,label,lines,total,rate,stage)
   VALUES(gen_random_uuid(),1,'away','','[{"id":3,"size":"S","qty":2}]',16000,4000,'held');
  UPDATE orders SET stage='cancelled' WHERE stage='held';
  INSERT INTO orders(token,cashier,kind,label,lines,total,rate,stage)
   VALUES(gen_random_uuid(),1,'away','','[{"id":3,"size":"S","qty":2},{"id":3,"size":"L","qty":1}]',26000,4000,'sent');
  UPDATE orders SET stage='preparing' WHERE stage='sent';
 `)
 await db.exec(sql)
 const {rows}=await db.query('SELECT * FROM stock_log')
 assert.equal(rows.length,1)
 assert.equal(Number(rows[0].delta),-520)
})
