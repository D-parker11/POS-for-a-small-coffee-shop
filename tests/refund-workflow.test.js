import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {sql} from '../server/db.js'
import {sales} from '../server/reports/sales.js'

test('previously posted refunds stay paid; outstanding approvals survive restart and post only on payout',async t=>{
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(sql)
 await db.exec(`
 INSERT INTO staff(shop_id,username,password_hash,role) VALUES (1,'cash','test','cashier'),(1,'owner','test','owner');
 INSERT INTO shifts(opened_by,opening_khr,opening_cents) VALUES(1,0,0);
 INSERT INTO orders(token,cashier,kind,label,lines,total,rate,stage,method,paid_by,paid_at,shift_id)
 VALUES(gen_random_uuid(),1,'away','','[{"qty":3,"id":3,"unit":8000}]',24000,4000,'sent','qr',1,now(),1);
 INSERT INTO refunds(token,order_id,lines,amount,reason,requested_by,status,decided_by,decided_at,shift_id)
 VALUES(gen_random_uuid(),1,'[{"idx":0,"qty":1,"id":3,"unit":8000}]',8000,'old',1,'approved',2,now(),1);
 UPDATE shifts SET sales_khr=16000,refund_count=1,refunded_khr=8000;
 UPDATE orders SET refunded='{"0":1}';
 `)
 await db.exec(sql)
 await db.exec(`INSERT INTO refunds(token,order_id,lines,amount,reason,requested_by,status,decided_by,decided_at)
 VALUES(gen_random_uuid(),1,'[{"idx":0,"qty":1,"id":3,"unit":8000}]',8000,'new',1,'approved',2,now()-interval '2 days')`)
 await db.exec(sql)
 const report=()=>sales(db,{id:1,role:'cashier'},'day')
 const before=await report()
 assert.equal(before.total,16000)
 assert.deepEqual(before.refunds.map(r=>r.status),['approved','completed'])
 await db.exec("UPDATE refunds SET status='completed',completed_by=1,completed_at=now(),shift_id=1 WHERE id=2")
 assert.equal((await report()).total,8000)
 assert.equal((await db.query('SELECT refund_count FROM shifts')).rows[0].refund_count,2)
})
