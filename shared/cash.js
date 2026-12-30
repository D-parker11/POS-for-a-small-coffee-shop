// One calculation shared by the till and server. All intermediate amounts
// are integer hundredths of a riel, including USD cents times KHR/USD.
export function settle(total,rate,tender){
 if(!tender||tender.rate!==rate||!Number.isSafeInteger(rate)||rate<=0)return null
 const {riel,cents,mode,dollars}=tender
 if(![riel,cents,dollars,total].every(n=>Number.isSafeInteger(n)&&n>=0))return null
 if(!['riel','usd','mixed'].includes(mode))return null
 const paid=riel*100+cents*rate
 if(![paid,total*100,dollars*100*rate].every(Number.isSafeInteger))return null
 const balance=paid-total*100
 if(balance<0)return {short:Math.ceil(-balance/100)}
 const changeCents=mode==='usd'?Math.round(balance/rate):mode==='mixed'?dollars*100:0
 const remainder=balance-changeCents*rate
 if(mode==='mixed'&&remainder<0)return {excess:true}
 const changeRiel=mode==='usd'?0:Math.round(remainder/10000)*100
 return {rate,riel,cents,mode,changeCents,changeRiel,roundingHundredths:remainder-changeRiel*100}
}

export function amount(text,usd=false){
 const value=text.trim().replace(/[០-៩]/g,c=>String(c.charCodeAt(0)-0x17e0))
 if(!value)return 0
 if(!(usd?/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/:/^\d{1,12}$/).test(value))return NaN
 const [whole,fraction='']=value.split('.')
 return usd?Number(whole)*100+Number(fraction.padEnd(2,'0')):Number(whole)
}
