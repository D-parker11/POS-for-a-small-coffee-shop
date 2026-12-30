import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {PGlite} from '@electric-sql/pglite'
import {sql} from '../server/db.js'
import {api} from '../server/api.js'

test('first owner, roles, logout, disabled accounts and PIN attempt limit',async t=>{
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
 await request('menu',undefined,cashier.cookie)
 await request('staff',undefined,cashier.cookie,403)
 const pricePath='products/shot-price'
 assert.equal((await request('products',undefined,admin)).data.shot_khr,2000)
 await request(pricePath,{shot_khr:2500},cashier.cookie,403)
 await request(pricePath,{shot_khr:-1},admin,400)
 await request(pricePath,{shot_khr:2500},admin)
 assert.equal((await request('menu',undefined,cashier.cookie)).data[0].shot_khr,2500)
 const drink={name:'Test',kh:'តែ',category_id:3,price_khr:5000,medium_khr:6700,large_khr:9800,active:true,photo:null}
 await request('products',drink,cashier.cookie,403)
 await request('products',{...drink,medium_khr:-1},admin,400)
 const {id}=(await request('products',drink,admin)).data
 assert.equal((await request('menu',undefined,cashier.cookie)).data.find(i=>i.id===id).medium_khr,6700)
 await request('products',{...drink,id,active:false},admin)
 assert.equal((await request('menu',undefined,cashier.cookie)).data.some(i=>i.id===id),false)
 assert.equal((await request('products',undefined,admin)).data.items.find(i=>i.id===id).active,false)
 await request('products',{...drink,id,active:true,category_id:4},admin)
 assert.equal((await request('menu',undefined,cashier.cookie)).data.find(i=>i.id===id).large_khr,null)
 await request('staff',bar,cashier.cookie,403)
 const b=await request('login',bar)
 await request('menu',undefined,b.cookie,403)
 await request('inventory',undefined,b.cookie,403)
 await request('inventory/item',{},cashier.cookie,403)
 const inv=async()=> (await request('inventory',undefined,admin)).data
 const beans={name:'Beans',amount:200,unit:'g',threshold:128}
 await request('inventory/item',beans,admin)
 await request('inventory/item',beans,admin,409)
 await request('inventory/item',{...beans,unit:'pcs',name:'cups',amount:1.5},admin,400)
 await request('inventory/item',{name:'cups',amount:10,threshold:2,unit:'pcs'},admin)
 const [bean,cup]=(await inv()).items
 const recipe={product:3,id:bean.id,amount:18,size:'all',shot:9}
 await request('inventory/recipe',recipe,admin)
 await request('inventory/recipe',{...recipe,size:'S',amount:16},admin)
 await request('inventory/recipe',{...recipe,id:cup.id,amount:1,shot:0},admin)
 const stock=async()=> (await inv()).items.find(i=>i.id===bean.id)
 const line={id:3,size:'S',sugar:25,shots:2,unit:13000,qty:2,note:'test',ice:'less'}
 const draft={token:crypto.randomUUID(),lines:[line],kind:'dine',action:'hold'}
 const post=(body,code=200,auth=cashier.cookie)=>request('orders',body,auth,code)
 const open=async(auth=cashier.cookie)=>(await request('orders',undefined,auth)).data
 await post({...draft,lines:[{...line,unit:5}]},422)
 await post(draft,403,b.cookie)
 const first=(await post(draft)).data
 await post(draft,409)
 await request('receipts/'+first.id,undefined,cashier.cookie,404)
 assert.equal(Number((await open())[0].total),26000)
 assert.equal(Number((await stock()).balance),200)
 await post({...draft,...first,version:1,action:'send'},409)
 await post({...draft,token:crypto.randomUUID(),action:'send'},409)
 assert.deepEqual(await open(b.cookie),[])
 const qr={...draft,...first,version:1,action:'pay',method:'qr'}
 await post(qr,428)
 assert.deepEqual(await open(b.cookie),[])
 assert.equal(Number((await stock()).balance),200)
 const start={riel:100000,cents:5000}
 await request('shifts/open',start,b.cookie,403)
 const shiftId=(await request('shifts/open',start,cashier.cookie)).data.id
 await request('shifts/open',start,admin,409)
 await post({...qr,shiftId},428,admin)
 await post({...qr,shiftId})
 assert.equal((await open())[0].method,'qr')
 await post({...qr,shiftId},409)
 assert.equal(Number((await stock()).balance),132)
 await post({...draft,...first,version:1},409)
 const ticket=(await open(b.cookie))[0]
 assert.equal(ticket.lines[0].ice,'less')
 assert.equal(ticket.lines[0].unit,undefined)
 await post({...first,version:2,action:'preparing'},200,b.cookie)
 await post({...first,version:3,action:'ready'},200,b.cookie)
 await post({...first,version:4,action:'served'})
 assert.equal((await open()).length,0)
 const tender={rate:4000,riel:10000,cents:500,mode:'riel',dollars:0}
 const sale={...draft,shiftId,kind:'away',token:crypto.randomUUID(),action:'pay',method:'cash'}
 await post(sale,400)
 await post({...sale,cash:{...tender,riel:5000}},400)
 const second=(await post({...sale,cash:{...tender,changeRiel:1}})).data
 assert.equal(second.cash_details.changeRiel,4000)
 assert.equal(Number((await stock()).balance),64)
 assert.equal((await open())[0].stage,'sent')
 assert.equal((await open(b.cookie))[0].id,second.id)
 await post({...second,version:1,action:'pay',method:'cash'},409)
 await post({...second,version:1,action:'send'},409)
 await post({...second,version:1,action:'served'},409)
 await post({...second,version:1,action:'preparing'},200,b.cookie)
 await post({...second,version:2,action:'ready'},200,b.cookie)
 await post({...second,version:3,action:'served'})
 assert.equal((await open()).length,0)
 assert.equal(Number((await stock()).balance),64)
 assert.equal((await request('inventory/alerts',undefined,admin)).data.low,1)
 assert.equal(Number((await inv()).items.find(i=>i.id===cup.id).balance),6)
 const move={id:bean.id,amount:100,reason:'add',token:crypto.randomUUID()}
 await request('inventory/move',move,admin)
 await request('inventory/move',move,admin,409)
 await request('inventory/move',{...move,amount:0.5,reason:'waste',token:crypto.randomUUID()},admin)
 assert.equal(Number((await stock()).balance),163.5)
 assert.equal((await stock()).low,false)
 await request('inventory/threshold',{id:bean.id,threshold:163.5},admin)
 assert.equal((await stock()).low,true)
 await request('inventory/unlink',{id:bean.id,product:3,size:'S'},admin)
 assert.equal((await inv()).recipes.length,2)
 await request('sales/day',undefined,b.cookie,403)
 await request('sales/year?date=2025',undefined,cashier.cookie,403)
 await request('sales/month?date=2025-12',undefined,cashier.cookie,403)
 await request('sales/month?date=2025-13',undefined,admin,400)
 await request('sales/year?date=2025',undefined,admin)
 assert.equal((await request('sales/day',undefined,cashier.cookie)).data.total,52000)
 const history=(await request('sales/day',undefined,cashier.cookie)).data.receipts
 assert.equal(history.find(r=>r.method==='cash').cash_details.changeRiel,4000)
 assert.equal(second.daily_no,2)
 const receiptPath='receipts/'+second.id
 await request(receiptPath,undefined,b.cookie,403)
 const other=(await request('login',owner)).cookie
 const paid=(await request(receiptPath,undefined,other)).data
 assert.equal(paid.lines[0].shots,2)
 assert.equal(paid.cash_details.changeRiel,4000)
 assert.equal(paid.rate,4000)
 assert.equal(paid.username,cash.username)
 assert.equal((await request('receipts/'+first.id,undefined,cashier.cookie)).data.method,'qr')
 await db.exec("UPDATE products SET price_khr=99000 WHERE id=3; UPDATE shops SET khr_per_usd=4100")
 assert.deepEqual((await request(receiptPath,undefined,cashier.cookie)).data,paid)
 const original=(await request('settings',undefined,admin)).data
 assert.equal(original.print_wifi,false)
 const profile={...original,name:'Test Café',phone:'+855 123',address:'Phnom Penh',
  logo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK0kAAAAASUVORK5CYII=',
  wifi_name:'Guest',wifi_password:'demo-only',khr_per_usd:4200}
 for(const cookie of [cashier.cookie,b.cookie]){
  await request('settings',undefined,cookie,403)
  await request('settings',profile,cookie,403)
 }
 await request('settings',{...profile,khr_per_usd:0},admin,400)
 await request('settings',{...profile,logo:'bad'},admin,400)
 await request('settings',profile,admin)
 assert.deepEqual((await request('settings',undefined,admin)).data,profile)
 assert.deepEqual((await request('brand',undefined,cashier.cookie)).data,{name:profile.name,logo:profile.logo})
 const hidden=(await request(receiptPath,undefined,cashier.cookie)).data
 assert.equal(hidden.wifi_password,null)
 assert.equal(hidden.rate,4000)
 assert.equal(hidden.address,profile.address)
 assert.equal(hidden.phone,profile.phone)
 assert.equal((await request('menu',undefined,cashier.cookie)).data[0].rate,4200)
 await request('settings',{...profile,print_wifi:true},admin)
 assert.equal((await request(receiptPath,undefined,cashier.cookie)).data.wifi_password,profile.wifi_password)
 await request('settings',original,admin)
 assert.equal((await request(receiptPath,undefined,cashier.cookie)).data.wifi_password,null)
 await request('staff',{...cash,username:'other'},admin)
 const peer=await request('login',{...cash,username:'other'})
 await request(receiptPath,undefined,peer.cookie,404)
 const current=(await request('shifts',undefined,admin)).data.active
 assert.equal(Number(current.expected_khr),106000)
 assert.equal(Number(current.expected_cents),5500)
 assert.equal(current.paid_count,2)
 assert.equal(Number(current.sales_khr),52000)
 const close={id:shiftId,riel:105000,cents:5500,count:2,note:'Test count'}
 await request('shifts/close',close,peer.cookie,409)
 await request('shifts/close',{...close,count:1},admin,409)
 await request('shifts/close',close,cashier.cookie)
 await request('shifts/close',close,cashier.cookie,409)
 const closed=(await request('shifts',undefined,admin)).data.history[0]
 assert.equal(closed.counted_khr-closed.expected_khr,-1000)
 assert.equal((await request('shifts',undefined,peer.cookie)).data.history.length,0)
 const reopen=(await request('shifts/open',{riel:0,cents:0},peer.cookie)).data.id
 await post({...sale,lines:[{...line,unit:104000}],token:crypto.randomUUID(),method:'qr'},428)
 assert.equal((await request('shifts',undefined,peer.cookie)).data.active.paid_count,0)
 assert.equal((await request('shifts',undefined,cashier.cookie)).data.active.locked,true)
 await request('shifts/close',{id:reopen,count:0,riel:0,cents:0},admin)
 assert.equal((await request('shifts',undefined,admin)).data.history[0].closer,owner.username)
 const shift=(await request('shifts/open',{riel:50000,cents:0},admin)).data.id
 const refund={orderId:second.id,version:4,token:crypto.randomUUID(),reason:'Duplicate',quantities:[1]}
 await request('refunds',refund,b.cookie,403)
 await request('refunds',refund,peer.cookie,404)
 await request('refunds',{...refund,quantities:[3]},admin,400)
 const pending=(await request('refunds',refund,cashier.cookie)).data
 await request('refunds',{...refund,token:crypto.randomUUID()},admin,409)
 const decision={id:pending.id,status:'approved',shiftId:shift}
 await request('refunds/decision',decision,cashier.cookie,403)
 await request('refunds/decision',{...decision,pin:cash.pin},cashier.cookie,403)
 await request('refunds/complete',decision,admin,409)
 await request('refunds/decision',{...decision,pin:owner.pin},cashier.cookie)
 assert.equal((await request('session',undefined,cashier.cookie)).data.user.role,'cashier')
 assert.equal((await request('refunds/alerts',undefined,cashier.cookie)).data.approved,1)
 assert.equal((await request('refunds/alerts',undefined,peer.cookie)).data.approved,0)
 assert.equal((await request('sales/day',undefined,admin)).data.refunded,0)
 assert.equal(Number((await request('shifts',undefined,admin)).data.active.expected_khr),50000)
 await request('refunds/decision',decision,admin,409)
 await request('refunds',{...refund,token:crypto.randomUUID()},admin,409)
 await request('refunds/complete',decision,cashier.cookie,428)
 await request('refunds/complete',{...decision,shiftId:reopen},admin,428)
 await request('refunds/complete',decision,admin)
 await request('refunds/complete',decision,admin,409)
 const net=(await request('sales/day',undefined,cashier.cookie)).data
 assert.equal(net.refunded,13000)
 assert.equal(net.total,39000)
 assert.equal(net.methods.cash,13000)
 assert.equal(net.drinks,3)
 assert.equal((await request('sales/year',undefined,admin)).data.total,39000)
 assert.equal(Number((await request('shifts',undefined,admin)).data.active.expected_khr),37000)
 await request('shifts/close',{id:shift,count:0,riel:37000,cents:0},admin,409)
 assert.equal(Number((await request(receiptPath,undefined,admin)).data.total),26000)
 await request('refunds',{...refund,version:5,token:crypto.randomUUID(),quantities:[2]},admin,400)
 const denied=(await request('refunds',{...refund,version:5,token:crypto.randomUUID()},admin)).data
 await request('refunds/decision',{id:denied.id,status:'declined'},admin)
 const before=Number((await stock()).balance)
 const fresh=(await post({...sale,shiftId:shift,lines:[{...line,unit:104000}],token:crypto.randomUUID(),method:'qr'},200,admin)).data
 assert.equal(Number((await stock()).balance),before-72)
 await request('inventory/recipe',{...recipe,size:'S',amount:25},admin)
 for(const version of [1,2]){
  const part={...refund,orderId:fresh.id,version,token:crypto.randomUUID()}
  const {data}=await request('refunds',part,admin)
  const review=(await request('sales/day',undefined,admin)).data.refunds[0]
  assert.equal(review.tracked,true)
  assert.equal(review.amount,104000)
  await request('refunds/decision',{...decision,id:data.id,restock:true},admin)
  assert.equal(Number((await stock()).balance),before-72+36*(version-1))
  await request('refunds/complete',{id:data.id,shiftId:shift},admin)
  assert.equal(Number((await stock()).balance),before-72+36*version)
  const tickets=await open(b.cookie)
  if(version===1)assert.equal(tickets[0].lines[0].qty,1)
  else assert.equal(tickets.length,0)
 }
 assert.equal(Number((await request('shifts',undefined,admin)).data.active.expected_khr),37000)
 assert.equal((await request('sales/day',undefined,admin)).data.total,39000)
 await request('shifts/close',{id:shift,count:1,refundCount:3,riel:37000,cents:0},admin)
 await request('logout',{},b.cookie)
 assert.equal((await request('session',undefined,b.cookie)).data.user,null)
 const path='staff/'+cashier.data.user.id
 await request(path,{role:'barista'},cashier.cookie,403)
 await request(path,{role:'owner'},admin,400)
 const ownerId=(await request('session',undefined,admin)).data.user.id
 await request('staff/'+ownerId,{role:'barista'},admin,403)
 await request('staff/'+ownerId,{active:false},admin,403)
 await request(path,{role:'barista'},admin)
 await request('menu',undefined,cashier.cookie,401)
 const moved=await request('login',cash)
 assert.equal(moved.data.user.role,'barista')
 await request('menu',undefined,moved.cookie,403)
 await request(path,{role:'cashier'},admin)
 await request('session',undefined,moved.cookie).then(r=>assert.equal(r.data.user,null))
 const restored=await request('login',cash)
 await request('menu',undefined,restored.cookie)
 await request(path,{active:false},admin)
 await request('menu',undefined,restored.cookie,401)
 await request('menu',undefined,cashier.cookie,401)
 await request('login',cash,'',401)
 await request(path,{active:true},admin)
 await request('menu',undefined,cashier.cookie,401)
 await request('login',cash)
 for(let i=0;i<4;i++)await request('login',{...cash,pin:'123123'},'',401)
 await request('login',cash,'',429)
})
