export const sizes = {S:0, M:1000, L:2000}
export const sugarLevels = [0,25,50,75,100]

export function unitPrice(item,size){
  if(size==='M') return item.medium_khr??item.price_khr+sizes.M
  if(size==='L') return item.large_khr??item.price_khr+sizes.L
  return item.price_khr
}

export const shotKhr=item=>item.shot_khr??2000
export function parseShots(text){
  const digits=text.trim().replace(/[០-៩]/g,d=>String(d.charCodeAt(0)-0x17e0))
  if(!digits) return 0
  return /^\d{1,2}$/.test(digits)?Number(digits):null
}
export const shotCount=item=>item.shots??Number(!!item.extraShot)
export const isCoffee=item=>item.category_id===1||item.category_id===2
export function drinkPrice(item,size,shots=0){
  if(!Number.isInteger(shots)||shots<0||shots>99) throw new RangeError('Invalid extra shot count')
  return unitPrice(item,size)+(isCoffee(item)?shots*shotKhr(item):0)
}

export function addItem(cart,item,size=null,sugar=null,shots=0){
  if(!isCoffee(item)) shots=0
  const unit=drinkPrice(item,size,shots)
  const base=[item.id,size,sugar].join(':')
  const key=shots?[base,shots,shotKhr(item),unit].join(':'):
    cart[base]&&cart[base].unit!==unit?base+':'+unit:base
  const {photo,...details}=item
  return {...cart,[key]:{...details,key,size,sugar,shots,unit,qty:(cart[key]?.qty??0)+1}}
}
export function changeQty(cart,key,delta){
  const next = {...cart}
  const qty = cart[key].qty + delta
  if(qty>0) next[key]={...cart[key],qty}
  else delete next[key]
  return next
}
