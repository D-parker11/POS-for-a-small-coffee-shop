const prefix='coffee-pos:practice:v1'

export function readDraft(storage,id){
  const key=id==="owner"?prefix:prefix+":"+id
  try{
    const cart=JSON.parse((storage??window.localStorage).getItem(key)??'{}')
    if(!cart || typeof cart!=='object' || Array.isArray(cart)) throw Error()
    for(const [id,line] of Object.entries(cart)){
      if(line.key!==id || !Number.isSafeInteger(line.qty) || line.qty<1 ||
        !Number.isSafeInteger(line.unit) || line.unit<0 ||
        typeof line.name!=='string'|| typeof line.kh!=='string') throw Error()
    }
    return {cart,ok:true}
  }catch{
    return {cart:{},ok:false}
  }
}

export function writeDraft(cart,storage,id){
  const key=id==="owner"?prefix:prefix+":"+id
  try{
    const store=storage??window.localStorage
    if(Object.keys(cart).length) store.setItem(key,JSON.stringify(cart))
    else store.removeItem(key)
    return true
  }catch{
    return false
  }
}
