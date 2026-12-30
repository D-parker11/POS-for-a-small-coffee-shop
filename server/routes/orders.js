import {refunds} from './refunds.js'
import {settle} from '../../shared/cash.js'
import {sales} from '../reports/sales.js'
import {menu} from '../db.js'
import {drinkPrice,isCoffee,sugarLevels,shotCount} from '../../shared/cart.js'

function snapshot(lines,items){
 if(!Array.isArray(lines)||!lines.length||lines.length>100)return
 const result=[]
 for(const line of lines){
  const p=items.find(i=>i.id===line?.id)
  if(!p||!Number.isInteger(line.qty)||line.qty<1||line.qty>99)return
  const {photo,...product}=p
  const {size,sugar,qty,ice='',note=''}=line
  const shots=shotCount(line)
  if(p.category_id===4?(size!=null||sugar!=null):(!['S','M','L'].includes(size)||!sugarLevels.includes(sugar)))return
  if(!Number.isInteger(shots)||shots<0||shots>99||(!isCoffee(p)&&shots))return
  if(!['','none','less','normal','extra'].includes(ice)||typeof note!=='string'||note.length>160)return
  const unit=drinkPrice(p,size,shots)
  if(unit!==line.unit)return
  result.push({...product,size,sugar,qty,ice,note,shots,unit,key:'saved:'+result.length})
 }
 return result
}
export function orders(app,db,verifyOwner){
 refunds(app,db,verifyOwner)
 app.get('/receipts/:id',async(req,res)=>{
  if(req.user.role==='barista')return res.status(403).json({error:true})
  const id=Number(req.params.id)
  if(!Number.isInteger(id)||id<1||id>2147483647)return res.status(400).json({error:true})
  const {rows}=await db.query(`SELECT o.id,o.parent_id,o.daily_no,o.business_day::text AS day,o.kind,o.label,
    o.lines,o.total,o.rate,o.method,o.cash_details,s.username,h.name AS shop,h.logo,h.address,h.phone,
    CASE WHEN h.print_wifi THEN h.wifi_name END AS wifi_name,
    CASE WHEN h.print_wifi THEN h.wifi_password END AS wifi_password,
    to_char(o.paid_at AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD HH24:MI') AS paid
   FROM orders o JOIN staff s ON s.id=o.paid_by JOIN shops h ON h.id=s.shop_id
   WHERE h.id=1 AND o.id=$1 AND o.paid_at IS NOT NULL AND o.method IS NOT NULL
    AND o.stage<>'cancelled' AND ($2::bigint IS NULL OR o.paid_by=$2)`,
    [id,req.user.role==='owner'?null:req.user.id])
  if(!rows.length)return res.status(404).json({error:true})
  res.json(rows[0])
 })
 app.get('/sales/:period',async(req,res)=>{
  if(req.user.role==='barista')return res.status(403).json({error:true})
  const {period}=req.params
  const {date}=req.query
  if((date!==undefined||period==='year')&&req.user.role!=='owner')return res.status(403).json({error:true})
  const pattern={month:/^[1-9]\d{3}-(0[1-9]|1[0-2])$/,year:/^[1-9]\d{3}$/}
  if(!['day','week','month','year'].includes(period)||
    (date!==undefined&&(typeof date!=='string'||!pattern[period]?.test(date))))
    return res.status(400).json({error:true})
  res.json(await sales(db,req.user,period,null,date))

 })
 app.get('/orders',async(req,res)=>{
  const bar=req.user.role==='barista'
  const {rows}=await db.query(bar?
   "SELECT id,parent_id,daily_no,business_day::text AS order_day,kind,label,stage,version,lines,refunded FROM orders WHERE stage IN ('sent','preparing','ready') ORDER BY id":
   `SELECT o.*,business_day::text AS order_day,
    CASE WHEN parent_id IS NULL AND method IS NOT NULL THEN
      (SELECT sum(p.total-coalesce((SELECT sum(amount) FROM refunds WHERE order_id=p.id AND status='completed'),0))
       FROM orders p WHERE (p.id=o.id OR p.parent_id=o.id) AND p.method IS NOT NULL)
    END AS paid_total FROM orders o WHERE stage<>'cancelled' AND (stage<>'served' OR method IS NULL) ORDER BY id DESC`)
  for(const row of rows){
   row.lines=row.lines.map((line,i)=>({...line,qty:line.qty-(row.refunded[i]||0)})).filter(line=>line.qty)
   if(bar)delete row.refunded
   else row.total=row.lines.reduce((n,l)=>n+l.qty*l.unit,0)
  }
  if(!bar)for(const row of rows){
   row.canAppend=row.stage==='sent'&&!row.method
   row.canAdd=!row.parent_id&&!!row.method&&['sent','preparing','ready'].includes(row.stage)
  }
  if(bar)for(const row of rows)row.lines=row.lines.map(({name,kh,size,sugar,shots,ice,note,qty})=>({name,kh,size,sugar,shots,ice,note,qty}))
  res.json(rows)
 })
 app.post('/orders',async(req,res)=>{
  const {parentId=null,id,version,token,action,method,kind,label='',lines}=req.body??{}
  const bar=req.user.role==='barista'
  const kitchen=['preparing','ready'].includes(action)
  const bad=(code=400)=>res.status(code).json({error:true})
  if((bar&&!kitchen)||(kitchen&&req.user.role==='cashier'))return bad(403)
  if(action==='pay'&&!['cash','qr','card','other'].includes(method))return bad()
  if(parentId!==null&&(!Number.isInteger(parentId)||parentId<1||parentId>2147483647||id!=null||!['pay','later'].includes(action)))return bad()
  let old
  if(id!=null){
   if(!Number.isInteger(id)||!Number.isInteger(version))return bad()
   old=(await db.query('SELECT * FROM orders WHERE id=$1 AND version=$2',[id,version])).rows[0]
   if(!old)return bad(409)
  }
  const stage=old?.stage??'held'
  const next={later:{held:'sent',sent:'sent'},hold:{held:'held'},cancel:{held:'cancelled'},send:{waiting:'sent'},
    preparing:{sent:'preparing'},ready:{preparing:'ready'},served:{ready:'served'}}
  if(action!=='pay'&&!Object.hasOwn(next,action))return bad()
  if(action==='send'&&!old?.method)return bad(409)
  if(action==='later'&&(old?.method||stage==='sent'&&!req.body.append))return bad(409)
  const target=action==='pay'&&!old?.method&&stage!=='cancelled'?(['held','waiting'].includes(stage)?'sent':stage):next[action]?.[stage]
  if(!target||(!old&&!['hold','pay','later'].includes(action)))return bad(409)
  let data=old
  if(stage==='held'&&action!=='cancel'){
   if(!['dine','away'].includes(kind)||typeof label!=='string'||label.length>60)return bad()
   const clean=snapshot(lines,await menu(db))
   if(!clean)return bad(422)
   const total=clean.reduce((n,l)=>n+l.qty*l.unit,0)
   if(!Number.isSafeInteger(total))return bad()
   data={kind,label,lines:clean,total,rate:old?.rate??clean[0].rate}
   for(const line of clean)line.rate=data.rate
  }
  // Preserve the prices of items already sent to the barista.
  if(req.body.append===true){
   if(!old||stage!=='sent'||old.method||!['pay','later'].includes(action))return bad(409)
   const extra=snapshot(lines,await menu(db))
   if(!extra||extra.length+old.lines.length>100)return bad(422)
   extra.forEach((line,i)=>{line.key='saved:'+(old.lines.length+i);line.rate=old.rate})
   const total=Number(old.total)+extra.reduce((n,l)=>n+l.qty*l.unit,0)
   if(!Number.isSafeInteger(total)||total!==req.body.expectedTotal)return bad(422)
   data={...old,lines:[...old.lines,...extra],total}
  }
  let cash=old?.cash_details??null
  if(action==='pay'&&method==='cash'){
   cash=settle(Number(data.total),data.rate,req.body.cash)
   if(!cash||cash.short||cash.excess)return bad(400)
  }
  const shift=action==='pay'?req.body.shiftId:old?.shift_id??null
  if(action==='pay'&&!Number.isInteger(shift))return bad(428)
  const args=[target,action==='pay'?method:old?.method??null,action==='pay'?req.user.id:old?.paid_by??null,
   data.kind,data.label,JSON.stringify(data.lines),data.total,data.rate,cash?JSON.stringify(cash):null,shift]
  let result
  try{
  result=old?await db.query(`UPDATE orders SET stage=$1,method=$2,paid_by=$3,
    paid_at=CASE WHEN method IS NULL AND $2::text IS NOT NULL THEN now() ELSE paid_at END,
    kind=$4,label=$5,lines=$6,total=$7,rate=$8,cash_details=$9,shift_id=$10,version=version+1 WHERE id=$11 AND version=$12 RETURNING id,daily_no,cash_details`,[...args,id,version]):
   typeof token==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token)?
   await db.query(`INSERT INTO orders(stage,method,paid_by,kind,label,lines,total,rate,cash_details,shift_id,token,cashier,paid_at,parent_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CASE WHEN $2::text IS NULL THEN NULL ELSE now() END,$13)
    RETURNING id,daily_no,cash_details`,[...args,token,req.user.id,parentId]).catch(err=>{if(err.code!=='23505')throw err}):null
  }catch(err){
   if(err.code==='P5003')return bad(410)
   if(err.code==='P5001')return bad(428)
   throw err
  }
  if(!result?.rows.length)return bad(409)
  res.json(result.rows[0])
 })
}
