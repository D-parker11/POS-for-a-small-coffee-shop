export function refunds(app,db,verifyOwner){
 app.use('/refunds',(req,res,next)=>req.user.role==='barista'?res.status(403).json({error:true}):next())
 app.post('/refunds',async(req,res)=>{
  const {orderId,token,reason,quantities,version}=req.body??{}
  if(!Number.isInteger(orderId)||!Number.isInteger(version)||typeof reason!=='string'||!reason.trim()||reason.length>300||
    typeof token!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token)||!Array.isArray(quantities))return res.status(400).json({error:true})
  const {rows:[o]}=await db.query(`SELECT * FROM orders WHERE id=$1 AND method IS NOT NULL AND paid_at IS NOT NULL
    AND stage<>'cancelled' AND ($2::bigint IS NULL OR paid_by=$2)`,[orderId,req.user.role==='owner'?null:req.user.id])
  if(!o)return res.status(404).json({error:true})
  if(o.version!==version)return res.status(409).json({error:true})
  if(quantities.length!==o.lines.length)return res.status(400).json({error:true})
  const lines=[]
  let amount=0
  for(const [idx,line] of o.lines.entries()){
   const qty=quantities[idx]
   if(!Number.isInteger(qty)||qty<0||qty>line.qty-(o.refunded[idx]||0))return res.status(400).json({error:true})
   if(qty)lines.push({...line,idx,qty})
   amount+=qty*line.unit
  }
  if(!amount)return res.status(400).json({error:true})
  const result=await db.query(`INSERT INTO refunds(order_id,token,requested_by,reason,lines,amount)
   SELECT id,$2,$3,$4,$5,$6 FROM orders WHERE id=$1 AND version=$7 FOR UPDATE
   ON CONFLICT DO NOTHING RETURNING id`,[orderId,token,req.user.id,reason.trim(),JSON.stringify(lines),amount,version])
  if(!result.rows.length)return res.status(409).json({error:true})
  res.json(result.rows[0])
 })
 app.get('/refunds/alerts',async(req,res)=>{
  const {rows:[counts]}=await db.query(`SELECT count(*) FILTER(WHERE status='approved')::int AS approved,
   count(*) FILTER(WHERE status='pending')::int AS pending FROM refunds f JOIN orders o ON o.id=f.order_id
   WHERE f.status IN ('pending','approved') AND ($1::bigint IS NULL OR o.paid_by=$1)`,
   [req.user.role==='owner'?null:req.user.id])
  res.json(counts)
 })
 app.post('/refunds/decision',async(req,res)=>{
  const {id,status,restock=false,pin}=req.body??{}
  const owner=req.user.role==='owner'
  if(!Number.isInteger(id)||!['approved','declined'].includes(status)||typeof restock!=='boolean')return res.status(400).json({error:true})
  const reviewer=owner?req.user.id:await verifyOwner(pin,res)
  if(!reviewer)return
  const {rows}=await db.query(`UPDATE refunds f SET status=$2,decided_by=$3,decided_at=now(),restore_requested=$4
    FROM orders o WHERE f.id=$1 AND f.status='pending' AND o.id=f.order_id
    AND ($5::bigint IS NULL OR o.paid_by=$5) RETURNING f.id`,
    [id,status,reviewer,status==='approved'&&restock,owner?null:req.user.id])
  if(!rows.length)return res.status(409).json({error:true})
  res.json(rows[0])
 })
 app.post('/refunds/complete',async(req,res)=>{
  const {id,shiftId}=req.body??{}
  if(!Number.isInteger(id)||!Number.isInteger(shiftId))return res.status(400).json({error:true})
  try{
   const {rows}=await db.query(`UPDATE refunds f SET status='completed',completed_by=$2,completed_at=now(),shift_id=$3
    FROM orders o WHERE f.id=$1 AND f.status='approved' AND o.id=f.order_id AND ($4::boolean OR o.paid_by=$2)
    RETURNING f.id`,[id,req.user.id,shiftId,req.user.role==='owner'])
   if(!rows.length)return res.status(409).json({error:true})
   res.json(rows[0])
  }catch(err){
   if(err.code==='P5001'||err.code==='P5002')return res.status(err.code==='P5001'?428:409).json({error:true})
   throw err
  }
 })
}
