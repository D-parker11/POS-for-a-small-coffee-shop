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
