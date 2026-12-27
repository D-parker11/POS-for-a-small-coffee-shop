import {sql, connect} from './db.js'
if(!process.env.DATABASE_URL) throw Error('Set DATABASE_URL first')
const db=await connect()
try {await db.query(sql)} finally {await db.end()}
