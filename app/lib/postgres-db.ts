import { Pool, type PoolClient } from "pg";

const globalPool = globalThis as typeof globalThis & {fishwherePool?: Pool};
function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return globalPool.fishwherePool ??= new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:10000});
}
export async function transaction<T>(fn:(client:PoolClient)=>Promise<T>):Promise<T> {
  const client=await pool().connect();
  try {await client.query("BEGIN");const result=await fn(client);await client.query("COMMIT");return result;}
  catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
}
function placeholders(sql:string):string {
 let n=0;
 return sql.replace(/\?/g,()=>`$${++n}`);
}
class Prepared {
 constructor(private sql:string,private args:unknown[]=[] ){}
 bind(...args:unknown[]){return new Prepared(this.sql,args);}
 async run(){const result=await pool().query(placeholders(this.sql),this.args);return {meta:{changes:result.rowCount ?? 0}};}
 async first<T>(){const result=await pool().query(placeholders(this.sql),this.args);return (result.rows[0] ?? null) as T|null;}
 async all<T>(){const result=await pool().query(placeholders(this.sql),this.args);return {results:result.rows as T[]};}
}
export const db={prepare(sql:string){return new Prepared(sql);}};
