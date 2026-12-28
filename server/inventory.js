// Single shop. All routes are behind the owner guard.
export function inventory(app,db){
 app.get('/inventory/alerts',async(req,res)=>{
  const {rows}=await db.query('SELECT count(*)::int AS low FROM stock_balance WHERE balance<=threshold')
  res.json(rows[0])
 })
 app.get('/inventory',async(req,res)=>{
  const query=async sql=>(await db.query(sql)).rows
  const items=await query('SELECT *,balance<=threshold AS low FROM stock_balance ORDER BY low DESC,name')
  const products=await query('SELECT id,name,kh,category_id FROM products ORDER BY name')
  const recipes=await query('SELECT * FROM recipes ORDER BY product_id,ingredient_id,size')
  const log=await query(`SELECT l.*,s.username,o.daily_no,o.business_day::text AS day FROM stock_log l
   LEFT JOIN staff s ON s.id=l.staff_id LEFT JOIN orders o ON o.id=l.order_id ORDER BY l.id DESC LIMIT 60`)
  res.json({items,products,recipes,log})
 })
 app.post('/inventory/:action',async(req,res)=>{
  const {id,name,unit,threshold,amount,reason,note='',token,product,size,shot}=req.body??{}
  const invalid=()=>res.status(400).json({error:true})
  const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9&&Number(n.toFixed(3))===n
  const validId=n=>Number.isInteger(n)&&n>0&&n<=2147483647
  const row=async(sql,args)=>(await db.query(sql,args)).rows[0]
  try{
   if(req.params.action==='item'){
    if(typeof name!=='string'||!name.trim()||name.length>80||!['g','ml','pcs'].includes(unit)||
      !number(threshold)||!number(amount)||(unit==='pcs'&&![threshold,amount].every(Number.isInteger)))return invalid()
    await db.query(`WITH item AS (INSERT INTO ingredients(name,unit,threshold) VALUES($1,$2,$3) RETURNING id)
     INSERT INTO stock_log(ingredient_id,delta,reason,staff_id) SELECT id,$4,'opening',$5 FROM item`,
      [name.trim(),unit,threshold,amount,req.user.id])
   }else{
    if(!validId(id))return invalid()
    const i=await row('SELECT unit FROM ingredients WHERE id=$1',[id])
    if(!i)return invalid()
    const qty=n=>number(n)&&(i.unit!=='pcs'||Number.isInteger(n))
    switch(req.params.action){
     case 'threshold':
      if(!qty(threshold))return invalid()
      await db.query('UPDATE ingredients SET threshold=$1 WHERE id=$2',[threshold,id])
      break
     case 'move':
      if(!qty(amount)||!amount||!['add','remove','waste'].includes(reason)||typeof note!=='string'||note.length>160||
        typeof token!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token))return invalid()
      await db.query(`INSERT INTO stock_log(ingredient_id,delta,reason,staff_id,note,request_id)
       VALUES($1,$2,$3,$4,$5,$6)`,[id,reason==='add'?amount:-amount,reason,req.user.id,note.trim(),token])
      break
     case 'recipe':
     case 'unlink':{
      if(!validId(product)||!['all','S','M','L'].includes(size))return invalid()
      const p=await row('SELECT category_id FROM products WHERE id=$1',[product])
      if(!p)return invalid()
      if(req.params.action==='unlink'){
       await db.query('DELETE FROM recipes WHERE product_id=$1 AND ingredient_id=$2 AND size=$3',[product,id,size])
       break
      }
      if(!qty(amount)||!qty(shot)||(p.category_id===4&&size!=='all')||
       (shot&&! [1,2].includes(p.category_id))||(!amount&&!shot&&size==='all'))return invalid()
      await db.query(`INSERT INTO recipes(product_id,ingredient_id,size,amount,per_shot)
       VALUES($1,$2,$3,$4,$5) ON CONFLICT(product_id,ingredient_id,size)
       DO UPDATE SET amount=excluded.amount,per_shot=excluded.per_shot`,[product,id,size,amount,shot])
      break
     }
     default:return invalid()
    }
   }
   res.json({ok:true})
  }catch(e){
   if(e.code==='23505')return res.status(409).json({error:true})
   throw e
  }
 })
}
