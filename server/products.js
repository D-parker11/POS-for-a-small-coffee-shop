// Mounted after owner authorization.
export function products(app,db){
  app.get('/products',async(req,res)=>{
    const categories=(await db.query('SELECT * FROM categories WHERE shop_id=1 ORDER BY id')).rows
    const items=(await db.query('SELECT p.* FROM products p JOIN categories c ON c.id=p.category_id WHERE c.shop_id=1 ORDER BY p.id')).rows
    res.json({categories,items})
  })
  app.post('/products',async(req,res)=>{
    const {id,name,kh,category_id,price_khr,medium_khr,large_khr,active,photo}=req.body??{}
    const price=n=>Number.isInteger(n)&&n>0&&n<=2147483647
    const validName=n=>typeof n==='string'&&n.trim().length&&n.length<=100
    const validPhoto=photo===null||(typeof photo==='string'&&photo.length<700000&&
      /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo))
    if(!validName(name)||!validName(kh)||!price(category_id)||!price(price_khr)||
      (category_id!==4&&(!price(medium_khr)||!price(large_khr)))||
      typeof active!=='boolean'||!validPhoto||(id!=null&&!price(id)))
      return res.status(400).json({error:true})
    const args=[name.trim(),kh.trim(),category_id,price_khr,category_id===4?null:medium_khr,
      category_id===4?null:large_khr,active,photo]
    const result=id==null
      ?await db.query(`INSERT INTO products(name,kh,category_id,price_khr,medium_khr,large_khr,active,photo)
        SELECT $1,$2,id,$4,$5,$6,$7,$8 FROM categories WHERE id=$3 AND shop_id=1 RETURNING id`,args)
      :await db.query(`UPDATE products SET name=$1,kh=$2,category_id=$3,price_khr=$4,
        medium_khr=$5,large_khr=$6,active=$7,photo=$8
        WHERE id=$9 AND category_id IN (SELECT id FROM categories WHERE shop_id=1)
        AND $3 IN (SELECT id FROM categories WHERE shop_id=1) RETURNING id`,[...args,id])
    if(!result.rows.length) return res.status(400).json({error:true})
    res.json(result.rows[0])
  })
}
