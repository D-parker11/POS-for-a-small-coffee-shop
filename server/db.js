import {readFileSync} from 'node:fs'
import pg from 'pg'
export const sql = readFileSync(new URL('../db/setup.sql',import.meta.url),'utf8')
export async function connect(){
  if(process.env.DATABASE_URL) return new pg.Pool({connectionString:process.env.DATABASE_URL})
  const {PGlite}=await import('@electric-sql/pglite')
  const db=new PGlite()
  await db.exec(sql)
  return db
}
export async function menu(db){
  const {rows}=await db.query(`SELECT p.*, c.name AS category,c.kh AS category_kh,s.khr_per_usd AS rate
    FROM products p JOIN categories c ON p.category_id=c.id JOIN shops s ON c.shop_id=s.id
    WHERE s.id=$1 AND p.active ORDER BY p.id`,[1])
  return rows
}
