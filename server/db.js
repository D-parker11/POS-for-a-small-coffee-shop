import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import pg from 'pg'
const migration=readFileSync(new URL('../db/settings.sql',import.meta.url),'utf8')+readFileSync(new URL('../db/orders.sql',import.meta.url),'utf8')+readFileSync(new URL('../db/products.sql',import.meta.url),'utf8')+readFileSync(new URL('../db/shifts.sql',import.meta.url),'utf8')+readFileSync(new URL('../db/inventory.sql',import.meta.url),'utf8')
const refundSchema=readFileSync(new URL('../db/refunds.sql',import.meta.url),'utf8')
export const sql = readFileSync(new URL('../db/setup.sql',import.meta.url),'utf8')+migration+refundSchema
export async function connect(){
  if(process.env.DATABASE_URL) return new pg.Pool({connectionString:process.env.DATABASE_URL})
  return openLocal(fileURLToPath(new URL('../.coffee-data',import.meta.url)))
}
export async function openLocal(path){
  const {PGlite}=await import('@electric-sql/pglite')
  const db=new PGlite(path)
  const {rows}=await db.query("SELECT to_regclass('public.shops') AS existing")
  await db.exec(rows[0].existing?migration+refundSchema:sql)
  return db
}
export async function menu(db){
  const {rows}=await db.query(`SELECT p.*, c.name AS category,c.kh AS category_kh,s.shot_khr,s.khr_per_usd AS rate
    FROM products p JOIN categories c ON p.category_id=c.id JOIN shops s ON c.shop_id=s.id
    WHERE s.id=$1 AND p.active ORDER BY p.id`,[1])
  return rows
}
