import {createServer as createHttpServer} from 'node:http'
import {once} from 'node:events'
import {api} from './api.js'
import express from 'express'
import {createServer as createViteServer} from 'vite'
import {connect} from './db.js'

const port=Number(process.env.PORT || 5181)
const host='127.0.0.1'
const url='http://'+host+':'+port
const app=express()
let ready=false
const server=createHttpServer((req,res)=>{
 if(ready)return app(req,res)
 res.writeHead(503,{'Retry-After':'2'})
 res.end('CoffeePOS is starting. Refresh in a moment.')
})

// Reserve the register port before opening the single-process local database.
try{
 server.listen(port,host)
 await once(server,'listening')
}catch(err){
 if(err.code!=='EADDRINUSE')throw err
 console.error('Port '+port+' is already in use. Check '+url+' for an existing CoffeePOS server.')
 process.exit(1)
}

let db,vite
async function shutdown(){
 ready=false
 const closed=new Promise(resolve=>server.close(resolve))
 await vite?.close()
 await closed
 if(db?.end)await db.end()
 else await db?.close()
}
try{
 db=await connect()
 app.use('/api',api(db))
 vite=await createViteServer({server:{middlewareMode:true,hmr:{server}},appType:'spa'})
 app.use(vite.middlewares)
 ready=true
 console.log('CoffeePOS ready at '+url)
 process.once('SIGINT',shutdown)
 process.once('SIGTERM',shutdown)
}catch(err){
 await shutdown()
 throw err
}
