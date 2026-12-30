import {inventory} from './routes/inventory.js'
import {shifts} from './routes/shifts.js'
import {settings} from './routes/settings.js'
import {orders} from './routes/orders.js'
import {products} from './routes/products.js'
import express from 'express'
import {scrypt,randomBytes,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {menu} from './db.js'

const derive=promisify(scrypt)
const random=()=>randomBytes(32).toString('hex')
async function hash(pin,salt=random()){
  const key=await derive(pin,salt,64)
  return salt+':'+key.toString('hex')
}

export function api(db){
  const app=express.Router()
  const sessions=new Map()
  const attempts=[]
  const reject=(res,status=403)=>res.status(status).json({error:true})
  const ttl=8*60*60*1000
  app.use(express.json({limit:'720kb'}))
  app.use(async(req,res,next)=>{
    res.set('Cache-Control','no-store')
    if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host)) return reject(res)
    if(req.method!=='GET'&&(!req.is('application/json')||req.headers.origin!=='http://'+req.headers.host)) return reject(res)
    req.token=req.headers.cookie?.match(/(?:^|; *)coffee=([a-f0-9]{64})(?:;|$)/)?.[1]
    const session=sessions.get(req.token)
    if(session?.expires>Date.now()){
      req.user=(await db.query('SELECT id,username,role FROM staff WHERE shop_id=1 AND id=$1 AND active',[session.id])).rows[0]
    }
    next()
  })
  const empty=async()=>!(await db.query('SELECT id FROM staff WHERE shop_id=1 LIMIT 1')).rows.length
  app.get('/session',async(req,res)=>res.json({user:req.user??null,setup:!req.user&&await empty()}))
  app.post('/logout',(req,res)=>{
    sessions.delete(req.token)
    res.clearCookie('coffee',{path:'/api'}).json({})
  })
  function login(req,res,user){
    sessions.delete(req.token)
    const token=random()
    sessions.set(token,{id:user.id,expires:Date.now()+ttl})
    res.cookie('coffee',token,{path:'/api',httpOnly:true,sameSite:'strict',maxAge:ttl})
    res.json({user:{id:user.id,username:user.username,role:user.role}})
  }
  function credentials(req,res,next){
    const {username,pin}=req.body??{}
    if(typeof username!=='string'||!/^[-.\p{L}\p{M}\d_]{2,32}$/u.test(username)||typeof pin!=='string'||!/^\d{6}$/.test(pin)) return reject(res,400)
    req.name=username.toLowerCase()
    next()
  }
  app.post('/login',credentials,async(req,res)=>{
    const now=Date.now()
    while(attempts.length&&attempts[0]<=now-60000) attempts.shift()
    if(attempts.length>=5) return reject(res,429)
    attempts.push(now)
    const user=(await db.query('SELECT * FROM staff WHERE shop_id=1 AND username=$1 AND active',[req.name])).rows[0]
    const candidate=await hash(req.body.pin,user?.password_hash.split(':')[0])
    if(!user||candidate.length!==user.password_hash.length||!timingSafeEqual(Buffer.from(candidate),Buffer.from(user.password_hash))) return reject(res,401)
    attempts.splice(attempts.indexOf(now),1)
    login(req,res,user)
  })
  let creating=false
  app.post('/setup',credentials,async(req,res)=>{
    if(creating) return reject(res,409)
    creating=true
    try{
      if(!await empty()) return reject(res,409)
      const result=await db.query("INSERT INTO staff(shop_id,username,password_hash,role) VALUES(1,$1,$2,'owner') RETURNING id,username,role",[req.name,await hash(req.body.pin)])
      login(req,res,result.rows[0])
    }finally{creating=false}
  })
  app.use((req,res,next)=>req.user?next():reject(res,401))
  app.get('/brand',async(req,res)=>{
    const result=await db.query('SELECT name,logo FROM shops WHERE id=1')
    res.json(result.rows[0])
  })
  shifts(app,db)
  const pinFailures=[]
  orders(app,db,async(pin,res)=>{
    const now=Date.now()
    while(pinFailures.length&&pinFailures[0].time<=now-60000)pinFailures.shift()
    if(pinFailures.length>=5){reject(res,429);return}
    if(typeof pin!=='string'||!/^\d{6}$/.test(pin)){reject(res);return}
    const attempt={time:now}
    pinFailures.push(attempt)
    const {rows:[owner]}=await db.query("SELECT id,password_hash FROM staff WHERE shop_id=1 AND role='owner' AND active LIMIT 1")
    if(!owner){reject(res);return}
    const candidate=await hash(pin,owner.password_hash.split(':')[0])
    if(candidate.length!==owner.password_hash.length||!timingSafeEqual(Buffer.from(candidate),Buffer.from(owner.password_hash))){reject(res);return}
    const index=pinFailures.indexOf(attempt)
    if(index>=0)pinFailures.splice(index,1)
    return owner.id
  })
  app.get('/menu',async(req,res)=>req.user.role==='barista'?reject(res):res.json(await menu(db)))
  app.use((req,res,next)=>req.user.role==='owner'?next():reject(res))
  settings(app,db)
  inventory(app,db)
  products(app,db)
  app.get('/staff',async(req,res)=>res.json((await db.query('SELECT id,username,role,active FROM staff WHERE shop_id=1 ORDER BY id')).rows))
  app.post('/staff',credentials,async(req,res)=>{
    if(!['cashier','barista'].includes(req.body.role)) return reject(res,400)
    const result=await db.query('INSERT INTO staff(shop_id,username,password_hash,role) VALUES(1,$1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[req.name,await hash(req.body.pin),req.body.role])
    if(!result.rows.length) return reject(res,409)
    res.json({})
  })
  app.post('/staff/:id',async(req,res)=>{
    const {role,active}=req.body??{}
    const changingRole=role!==undefined
    if(!/^\d{1,15}$/.test(req.params.id) ||
      (changingRole ? active!==undefined||!['cashier','barista'].includes(role) : typeof active!=='boolean'))
      return reject(res,400)
    const result=await db.query(changingRole
      ? "UPDATE staff SET role=$1 WHERE shop_id=1 AND id=$2 AND role<>'owner' RETURNING id"
      : "UPDATE staff SET active=$1 WHERE shop_id=1 AND id=$2 AND role<>'owner' RETURNING id",
      [changingRole?role:active,req.params.id])
    if(!result.rows.length) return reject(res)
    for(const [token,session] of sessions) if(String(session.id)===req.params.id) sessions.delete(token)
    res.json({})
  })
  return app
}
