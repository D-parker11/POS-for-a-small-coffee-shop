export async function sales(db,user,period,at=null,date=null){
 const {rows:[bounds]}=await db.query(`
  SELECT date_trunc($1,coalesce($2::timestamptz,now()) AT TIME ZONE 'Asia/Phnom_Penh')::date::text AS start,
    to_char(coalesce($2::timestamptz,now()) AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD') AS today`,[period,at])
 if(date)bounds.start=date+(period==='month'?'-01':'-01-01')
 if(period==='year'||period==='month'){
  const end=new Date(bounds.start+'T00:00:00Z')
  end.setUTCMonth(end.getUTCMonth()+(period==='year'?12:1),0)
  bounds.today=[bounds.today,end.toISOString().slice(0,10)].sort()[0]
 }
 const {rows:refunds}=await db.query(`
  SELECT f.id,f.order_id,f.reason,f.status,f.amount::float8 AS amount,f.lines,f.restocked,c.username AS completer,
   o.method,o.parent_id,o.daily_no,o.business_day::text AS day,o.rate,o.stage,a.username AS requester,b.username AS reviewer,
   to_char(coalesce(f.completed_at,f.decided_at,f.requested_at) AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM-DD HH24:MI') AS stamp,
   EXISTS(SELECT 1 FROM order_usage WHERE order_id=o.id) AS tracked
  FROM refunds f JOIN orders o ON o.id=f.order_id JOIN staff a ON a.id=f.requested_by
   LEFT JOIN staff b ON b.id=f.decided_by LEFT JOIN staff c ON c.id=f.completed_by
  WHERE ($3::bigint IS NULL OR o.paid_by=$3) AND (f.status IN ('pending','approved') OR
   (coalesce(f.completed_at,f.decided_at) AT TIME ZONE 'Asia/Phnom_Penh')::date BETWEEN $1 AND $2 AND coalesce(f.completed_at,f.decided_at)<=coalesce($4::timestamptz,now()))
  ORDER BY (f.status='pending') DESC,f.id DESC`,[bounds.start,bounds.today,user.role==='owner'?null:user.id,at])
 const completed=refunds.filter(f=>f.status==='completed')
 bounds.refundWorkflow=2
 bounds.refunds=refunds
 bounds.refunded=completed.reduce((n,f)=>n+f.amount,0)
 bounds.shiftId=(await db.query('SELECT id FROM shifts WHERE closed_at IS NULL AND opened_by=$1',[user.id])).rows[0]?.id
 if(period==='year'){
  const {rows}=await db.query(`
   SELECT to_char(o.paid_at AT TIME ZONE 'Asia/Phnom_Penh','YYYY-MM') AS month,
    count(*) FILTER (WHERE o.parent_id IS NULL)::int AS orders,sum(o.total)::text AS total,
    sum(o.total::numeric/o.rate) AS usd,
    sum((SELECT sum((line->>'qty')::integer) FROM jsonb_array_elements(o.lines) line))::text AS items
   FROM orders o JOIN staff s ON o.paid_by=s.id
   WHERE s.shop_id=1 AND o.stage<>'cancelled' AND o.method IS NOT NULL
    AND o.paid_at>=($1::date::timestamp AT TIME ZONE 'Asia/Phnom_Penh')
    AND o.paid_at<(($2::date+1)::timestamp AT TIME ZONE 'Asia/Phnom_Penh')
    AND o.paid_at<=coalesce($3::timestamptz,now())
   GROUP BY 1 ORDER BY 1`,[bounds.start,bounds.today,at])
  const months=rows.map(row=>({...row,total:Number(row.total),items:Number(row.items),usd:Number(row.usd)}))
  for(const f of completed){
   const month=f.stamp.slice(0,7)
   let m=months.find(m=>m.month===month)
   if(!m){m={month,total:0,usd:0,items:0,orders:0};months.push(m)}
   m.total-=f.amount
   m.usd-=f.amount/f.rate
   m.items-=f.lines.reduce((n,l)=>n+l.qty,0)
  }
  months.sort((a,b)=>a.month.localeCompare(b.month))
  const sum=key=>months.reduce((n,m)=>n+m[key],0)
  return {...bounds,months,total:sum('total'),usd:sum('usd'),orders:sum('orders'),items:sum('items')}
 }
 const {rows}=await db.query(`
  SELECT o.id,o.parent_id,o.daily_no, o.business_day::text AS day, to_char(o.paid_at AT TIME ZONE 'Asia/Phnom_Penh','DD Mon HH24:MI') AS paid,
   o.method,o.total,o.rate,o.cash_details,o.lines,o.refunded,o.version,s.username
  FROM orders o JOIN staff s ON o.paid_by=s.id
  WHERE s.shop_id=1 AND o.stage<>'cancelled' AND o.method IS NOT NULL
  AND o.paid_at>=($1::date::timestamp AT TIME ZONE 'Asia/Phnom_Penh')
  AND o.paid_at<=coalesce($2::timestamptz,now())
  AND o.paid_at<(($4::date+1)::timestamp AT TIME ZONE 'Asia/Phnom_Penh')
  AND ($3::bigint IS NULL OR o.paid_by=$3)
  ORDER BY o.paid_at DESC,o.id DESC`,[bounds.start,at,user.role==='owner'?null:user.id,bounds.today])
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
  summary.receipts.push({...receipt,count,total:Number(total),lines:lines.map((l,i)=>({...l,remaining:l.qty-(receipt.refunded[i]||0)}))})
 }
 for(const f of completed){
  summary.total-=f.amount
  summary.usd-=f.amount/f.rate
  summary.methods[f.method]-=f.amount
  for(const l of f.lines){
   summary[l.category_id===4?'bakery':'drinks']-=l.qty
   const item=products.get(l.id)??{id:l.id,name:l.name,kh:l.kh,qty:0,total:0}
   item.qty-=l.qty
   item.total-=l.qty*l.unit
   products.set(l.id,item)
  }
 }
 return {...summary,products:[...products.values()].sort((a,b)=>b.qty-a.qty)}
}
