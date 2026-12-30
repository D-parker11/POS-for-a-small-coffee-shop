const fields=`SELECT d.*,a.username AS opener,b.username AS closer,
 d.opening_khr+d.received_khr-d.change_khr-d.cash_refund_khr AS expected_khr,
 d.opening_cents+d.received_cents-d.change_cents AS expected_cents
 FROM shifts d JOIN staff a ON d.opened_by=a.id LEFT JOIN staff b ON d.closed_by=b.id`

export function shifts(app,db){
 app.use('/shifts',(req,res,next)=>req.user.role==='barista'?res.status(403).json({error:true}):next())
 app.get('/shifts',async(req,res)=>{
  const own=req.user.role==='owner'?null:req.user.id
  const {rows}=await db.query(fields+` WHERE ($1::bigint IS NULL OR d.opened_by=$1 OR d.closed_at IS NULL)
    ORDER BY d.id DESC LIMIT 31`,[own])
  const current=rows.find(s=>!s.closed_at)
  const mine=current&&String(current.opened_by)===String(req.user.id)
  const active=current&&own&&!mine?{opener:current.opener,locked:true}:current
  res.json({active:active??null,payId:mine?current.id:null,history:rows.filter(s=>s.closed_at).slice(0,30)})
 })
 app.post('/shifts/:action',async(req,res)=>{
  const {riel,cents,id,count,refundCount=0,note=''}=req.body??{}
  const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999999
  if(!valid(riel)||!valid(cents)||typeof note!=='string'||note.length>300)return res.status(400).json({error:true})
  let result
  if(req.params.action==='open'){
   result=await db.query('INSERT INTO shifts(opened_by,opening_khr,opening_cents) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',[req.user.id,riel,cents])
  }else if(req.params.action==='close'&&Number.isInteger(id)&&Number.isInteger(count)&&Number.isInteger(refundCount)){
   result=await db.query(`UPDATE shifts SET counted_khr=$1,counted_cents=$2,closed_by=$3,closed_at=now(),note=$4
    WHERE id=$5 AND closed_at IS NULL AND paid_count=$6 AND refund_count=$8 AND (opened_by=$3 OR $7::boolean) RETURNING id`,
    [riel,cents,req.user.id,note.trim(),id,count,req.user.role==='owner',refundCount])
  }else return res.status(400).json({error:true})
  if(!result.rows.length)return res.status(409).json({error:true})
  res.json(result.rows[0])
 })
}
