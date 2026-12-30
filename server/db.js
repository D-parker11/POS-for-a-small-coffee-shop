import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import pg from 'pg'

// Load dependencies in order. Existing local shops skip setup and its sample data.
const readSchema = name => readFileSync(new URL(`../db/${name}.sql`, import.meta.url), 'utf8')
const migration = ['settings', 'orders', 'products', 'shifts', 'inventory', 'refunds']
  .map(readSchema).join('\n')
export const sql = readSchema('setup') + '\n' + migration

export async function connect(){
  if(process.env.DATABASE_URL) return new pg.Pool({connectionString:process.env.DATABASE_URL})
  return openLocal(fileURLToPath(new URL('../.coffee-data',import.meta.url)))
}
export async function openLocal(path){
  const {PGlite}=await import('@electric-sql/pglite')
  const db=new PGlite(path)
  const {rows}=await db.query("SELECT to_regclass('public.shops') AS existing")
  await db.exec(rows[0].existing?migration:sql)
  return db
}
export async function menu(db){
  const {rows}=await db.query(`SELECT p.*, c.name AS category,c.kh AS category_kh,s.shot_khr,s.khr_per_usd AS rate
    FROM products p JOIN categories c ON p.category_id=c.id JOIN shops s ON c.shop_id=s.id
    WHERE s.id=$1 AND p.active ORDER BY p.id`,[1])
  return rows
}
