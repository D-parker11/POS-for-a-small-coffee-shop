const fields='name,logo,address,phone,khr_per_usd,wifi_name,wifi_password,print_wifi'

export function settings(app,db){
 app.get('/settings',async(req,res)=>{
  const result=await db.query('SELECT '+fields+' FROM shops WHERE id=1')
  res.json(result.rows[0])
 })
 app.post('/settings',async(req,res)=>{
  const {name,logo,address,phone,khr_per_usd,wifi_name,wifi_password,print_wifi}=req.body??{}
  const text=(v,n)=>typeof v==='string'&&v.length<=n&&!v.includes('\0')
  if(!text(name,100)||!name.trim()||!text(address,300)||!text(phone,50)||
    !text(wifi_name,64)||!text(wifi_password,128)||typeof print_wifi!=='boolean'||
    (print_wifi&&!wifi_password.trim())||
    !Number.isInteger(khr_per_usd)||khr_per_usd<1||khr_per_usd>1000000||
    !(logo===null||(text(logo,600000)&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(logo)))){
    return res.status(400).json({error:true})
  }
  const result=await db.query(`UPDATE shops SET name=$1,logo=$2,address=$3,phone=$4,
    khr_per_usd=$5,wifi_name=$6,wifi_password=$7,print_wifi=$8 WHERE id=1 RETURNING `+fields,
    [name.trim(),logo,address.trim(),phone.trim(),khr_per_usd,wifi_name.trim(),wifi_password,print_wifi])
  res.json(result.rows[0])
 })
}
