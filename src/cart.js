export const sizes = {S:0, M:1000, L:2000}
export const sugarLevels = [0,25,50,75,100]

export function unitPrice(item,size){
  if(size==='M') return item.medium_khr??item.price_khr+sizes.M
  if(size==='L') return item.large_khr??item.price_khr+sizes.L
  return item.price_khr
}

export const shotKhr=2000
export const isCoffee=item=>item.category_id===1||item.category_id===2
export function drinkPrice(item,size,shot){
  return unitPrice(item,size)+(shot&&isCoffee(item)?shotKhr:0)
}

export function addItem(cart,item,size=null,sugar=null,shot=false){
  const extraShot=isCoffee(item)&&shot
  const unit=drinkPrice(item,size,extraShot)
  const base=[item.id,size,sugar].join(':')+(extraShot?':shot':'')
  const key=cart[base]&&cart[base].unit!==unit?base+':'+unit:base
  const {photo,...details}=item
  return {...cart,[key]:{...details,key,size,sugar,extraShot,unit,qty:(cart[key]?.qty??0)+1}}
}
export function changeQty(cart,key,delta){
  const next = {...cart}
  const qty = cart[key].qty + delta
  if(qty>0) next[key]={...cart[key],qty}
  else delete next[key]
  return next
}
