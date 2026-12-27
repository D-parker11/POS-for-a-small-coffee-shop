import express from 'express'
import {createServer} from 'vite'
import {connect,menu} from './db.js'
const db=await connect()
const app=express()
app.get('/api/menu',async(req,res)=>res.json(await menu(db)))
const vite=await createServer({server:{middlewareMode:true},appType:'spa'})
app.use(vite.middlewares)
const port=Number(process.env.PORT || 5173)
app.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
