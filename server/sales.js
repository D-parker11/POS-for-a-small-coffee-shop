export async function sales(db,user,period,at=null){
 const {rows:[bounds]}=await db.query(`
  SELECT date_trunc($1,coalesce($2::timestamptz,now()) AT TIME ZONE 'Asia/Phnom_Penh')::date::text AS start,
    to_char(coalesce($2::timestamptz,now()) AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD') AS today`,[period,at])
 const {rows}=await db.query(`
  SELECT o.daily_no, o.business_day::text AS day, to_char(o.paid_at AT TIME ZONE 'Asia/Phnom_Penh','DD Mon HH24:MI') AS paid,
   o.method,o.total,o.rate,o.lines,s.username
  FROM orders o JOIN staff s ON o.paid_by=s.id
  WHERE s.shop_id=1 AND o.stage<>'cancelled' AND o.method IS NOT NULL
  AND o.paid_at>=($1::date::timestamp AT TIME ZONE 'Asia/Phnom_Penh')
  AND o.paid_at<=coalesce($2::timestamptz,now())
  AND ($3::bigint IS NULL OR o.paid_by=$3)
  ORDER BY o.paid_at DESC,o.id DESC`,[bounds.start,at,user.role==='owner'?null:user.id])
 const summary={...bounds,total:0,usd:0,drinks:0,bakery:0,methods:{cash:0,qr:0,card:0,other:0},receipts:[]}
 const products=new Map()
 for(const {lines,rate,total,...receipt} of rows){
  summary.total+=Number(total)
  summary.usd+=Number(total)/rate
  summary.methods[receipt.method]+=Number(total)
  let count=0
  for(const line of lines){
   count+=line.qty
   summary[line.category_id===4?'bakery':'drinks']+=line.qty
   const item=products.get(line.id)??{id:line.id,name:line.name,kh:line.kh,qty:0,total:0}
   item.qty+=line.qty
   item.total+=line.qty*line.unit
   products.set(line.id,item)
  }
  summary.receipts.push({...receipt,count,total:Number(total)})
 }
 return {...summary,products:[...products.values()].sort((a,b)=>b.qty-a.qty)}
}
