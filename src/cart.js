export const sizes = {S:0, M:1000, L:2000}
export const sugarLevels = [0,25,50,75,100]

export function addItem(cart,item,size=null,sugar=null){
  const key = [item.id,size,sugar].join(':')
  const unit = item.price_khr + (size ? sizes[size] : 0)
  return {...cart,[key]:{...item,key,size,sugar,unit,qty:(cart[key]?.qty??0)+1}}
}
export function changeQty(cart,key,delta){
  const next = {...cart}
  const qty = cart[key].qty + delta
  if(qty>0) next[key]={...cart[key],qty}
  else delete next[key]
  return next
}
