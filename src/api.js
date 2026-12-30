// Browser requests use the current staff session. HTTP errors keep their status code.
export async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok) throw r.status
 return r.json()
}
