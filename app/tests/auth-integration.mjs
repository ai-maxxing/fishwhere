import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
// Fully offline: only local source, Web Crypto and an in-memory node:sqlite database.
// No HTTP clients, no Cloudflare runtime and no external requests.
const require=createRequire(import.meta.resolve('vite'));
const {build}=require('esbuild');
await build({stdin:{contents:"export * from './app/api/auth/route';export {database,env} from 'cloudflare:workers';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:'.sites-runtime/offline-auth-test.mjs',plugins:[{name:'in-memory-d1',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'offline-db',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`import {DatabaseSync} from 'node:sqlite';
export const database=new DatabaseSync(':memory:');
export const env={DB:{async batch(statements){database.exec("BEGIN");try{const results=[];for(const statement of statements)results.push(await statement.run());database.exec("COMMIT");return results;}catch(error){database.exec("ROLLBACK");throw error;}},prepare(sql){let values=[];return {bind(...v){values=v;return this;},async first(){return database.prepare(sql).get(...values)||null;},async all(){return {results:database.prepare(sql).all(...values)};},async run(){const r=database.prepare(sql).run(...values);return {meta:{changes:Number(r.changes)}};}}}}};`,loader:'js'}));}}]});
const route=await import('../.sites-runtime/offline-auth-test.mjs');
const sql=await fs.readFile('drizzle/0000_tiresome_jazinda.sql','utf8');
route.database.exec(sql.replaceAll('--> statement-breakpoint',''));
await fs.readFile('drizzle/0001_task_order.sql','utf8').then(migration => route.database.exec(migration));
await fs.readFile('drizzle/0002_selected_world.sql','utf8').then(migration => route.database.exec(migration));
await fs.readFile('drizzle/0003_archive_previous_tasks.sql','utf8').then(migration => route.database.exec(migration));
const db=route.env.DB;
const oversized=await route.POST(new Request('https://fishwhere.test/api/auth',{
  method:'POST',headers:{Origin:'https://fishwhere.test'},body:'😌'.repeat(2050)
}));
assert.equal(oversized.status,413);
const worker={fetch:async(url,init)=>{const req=new Request(url,init);return req.method==='POST'?route.POST(req):route.GET(req);}};const origin='https://fishwhere.test';
try{
const a={cookie:''},b={cookie:''},c={cookie:''};const username='qa_test_user',password='Local testing only 727!',newPassword='Changed testing only 829!';
async function call(client,data,status=200){const r=await worker.fetch(origin+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:client.cookie,...(client.token?{Authorization:`Bearer ${client.token}`}:{})},body:JSON.stringify(data)});const out=await r.json();assert.equal(r.status,status,JSON.stringify(out));const cookie=r.headers.get('set-cookie');if(cookie){assert.match(cookie,/HttpOnly; SameSite=Lax; .*; Secure$/);client.cookie=cookie.split(';')[0];}return out;}
async function get(client){const r=await worker.fetch(origin+'/api/auth',{headers:{Cookie:client.cookie,...(client.token?{Authorization:`Bearer ${client.token}`}:{})}});assert.equal(r.status,200);return r.json();}
const first=await call(a,{action:'signup',username,password,allowTokenFallback:true},201);const key=first.recoveryKey;assert.ok(key);assert.deepEqual(first.tasks,[]);assert.equal((await get(a)).user.username,username);
assert.equal((await get({cookie:'platform=example;'+a.cookie})).user.username,username);
const cookieLess={cookie:'',token:first.sessionToken};
assert.equal((await get(cookieLess)).user.username,username);
await call(cookieLess,{action:'chooseWorld',worldId:'abyss'},409);
await call(cookieLess,{action:'chooseWorld',worldId:'unknown'},400);
const duplicate=await call(b,{action:'signup',username:username.toUpperCase(),password},409);assert.equal(duplicate.code,'username_taken');assert.equal((await get(b)).user,null);
await call(b,{action:'login',username,password:'Wrong password 55'},401);
await call(cookieLess,{action:'addTask',title:'Persistence test'});
await call(cookieLess,{action:'chooseWorld',worldId:'abyss'});
assert.equal((await get(a)).user.worldId,'abyss');
const login=await call(b,{action:'login',username,password});assert.equal(login.sessionToken,undefined);assert.equal(login.tasks[0].title,'Persistence test');assert.equal(login.user.worldId,'abyss');assert.equal((await get(b)).tasks[0].title,'Persistence test');
await call(b,{action:'reset',username,password:newPassword,recoveryKey:'wrong'},400);
const reset=await call(b,{action:'reset',username,password:newPassword,recoveryKey:key});assert.notEqual(reset.recoveryKey,key);assert.equal(reset.tasks[0].title,'Persistence test');assert.equal((await get(a)).user,null);assert.equal((await get(cookieLess)).user,null);
await call(a,{action:'login',username,password},401);
await call(a,{action:'login',username,password:newPassword});
await call(a,{action:'reset',username,password,recoveryKey:key},400);
await call(a,{action:'logout'});assert.equal((await get(a)).user,null);
await call(a,{action:'addTask',title:'Unauthorized'},401);
const csrf=await worker.fetch(origin+'/api/auth',{method:'POST',headers:{Origin:'https://other.test','Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});assert.equal(csrf.status,403);
const other=await call(c,{action:'signup',username:'different_user',password,allowTokenFallback:true},201);
assert.equal((await get({cookie:b.cookie,token:other.sessionToken})).user.username,username);
await call(c,{action:'addTask',title:'Stale-tab task',expectedUserId:reset.user.id},401);
await call(c,{action:'chooseWorld',worldId:'abyss',expectedUserId:reset.user.id},401);
assert.deepEqual((await get(c)).tasks,[]);const task=(await get(b)).tasks[0];await call(c,{action:'deleteTask',id:task.id});assert.equal((await get(b)).tasks.length,1);
const second = (await call(b, {action:'addTask', title:'Write the outline'})).task;
await call(b, {action:'editTask', id:task.id, title:'Review notes'});
await call(b, {action:'completeTask', id:task.id, done:true});
await call(b, {action:'reorderTasks', ids:[second.id, task.id]});
assert.deepEqual((await get(b)).tasks.map(({id,title,done}) => [id,title,done]), [
  [second.id, 'Write the outline', 0],
  [task.id, 'Review notes', 1],
]);
await call(c, {action:'editTask', id:task.id, title:'Unauthorized edit'}, 404);
await call(c, {action:'completeTask', id:task.id, done:false}, 404);
await call(b, {action:'reorderTasks', ids:[second.id, 'unknown']}, 409);
assert.deepEqual((await get(b)).tasks.map(({id}) => id), [second.id, task.id]);
await call(b, {action:'completeTask', id:task.id, done:false});
assert.equal((await get(b)).tasks[1].done, 0);
await call(b, {action:'deleteTask', id:second.id});
assert.deepEqual((await get(b)).tasks.map(({id}) => id), [task.id]);
await call(b, {action:'completeTask', id:task.id, done:true});
const pendingTask = (await call(b, {action:'addTask', title:'Carry over'})).task;
await call(b, {action:'archiveTasks', ids:[task.id]}, 409);
await call(c, {action:'archiveTasks', ids:[task.id, pendingTask.id]}, 409);
const archived = await call(b, {action:'archiveTasks', ids:[task.id, pendingTask.id]});
assert.deepEqual(archived.tasks, []);
assert.deepEqual(archived.previousTasks.map(({id,done}) => [id,done]), [[task.id,1],[pendingTask.id,0]]);
await call(b, {action:'chooseWorld', worldId:'zen-garden'}, 409);
await call(c, {action:'restoreTask', id:task.id}, 409);
await call(b, {action:'completeTask', id:task.id, done:false}, 404);
await call(b, {action:'deleteTask', id:pendingTask.id});
assert.deepEqual((await get(b)).previousTasks, archived.previousTasks);
const fresh = (await call(b, {action:'addTask', title:'New list'})).task;
const restored = await call(b, {action:'restoreTask', id:pendingTask.id});
assert.deepEqual(restored.tasks.map(({id,done}) => [id,done]), [[pendingTask.id,0],[fresh.id,0]]);
assert.deepEqual(restored.previousTasks, [archived.previousTasks[0]]);
const headerOnlyLogin = await call({cookie:''},{action:'login',username,password:newPassword,allowTokenFallback:true});
assert.deepEqual(headerOnlyLogin.previousTasks, restored.previousTasks);
const headerOnly = {cookie:'',token:headerOnlyLogin.sessionToken};
await call(headerOnly, {action:'logout'});
assert.equal((await get({cookie:'',token:headerOnlyLogin.sessionToken})).user,null);
assert.equal((await get(c)).user.worldId,null);
console.log('PASS: hosted-style cookie formatting, cookie-less task writes, world selection, session revocation and account isolation.');
console.log('PASS: task edits, completion, reopening, ordering, stale order protection and account isolation.');
console.log('PASS: archive and restore, stale-list protection, history persistence, and fresh-world eligibility.');

const salt = 'legacy-audit-salt';
const encoded = new TextEncoder();
const oldKey = await crypto.subtle.importKey('raw', encoded.encode(password), 'PBKDF2', false, ['deriveBits']);
const oldHash = Buffer.from(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoded.encode(salt),iterations:100000,hash:'SHA-256'},oldKey,256)).toString('hex');
await db.prepare('UPDATE users SET salt=?,password_hash=? WHERE username=?').bind(salt,oldHash,'different_user').run();
await call(c,{action:'login',username:'different_user',password});
assert.match((await db.prepare('SELECT password_hash FROM users WHERE username=?').bind('different_user').first()).password_hash,/^scrypt\$[a-f0-9]{64}$/);
const raw=await db.prepare('SELECT password_hash,recovery_hash FROM users WHERE username=?').bind(username).first();assert.match(raw.password_hash,/^scrypt\$[a-f0-9]{64}$/);assert.notEqual(raw.recovery_hash,reset.recoveryKey);
for(let i=0;i<12;i++)await call(a,{action:'login',username:'rate_limit_user',password},401);
await call(a,{action:'login',username:'rate_limit_user',password},429);
console.log('PASS: 15 authentication checks — account creation, cookies, uniqueness, login errors, saved tasks, recovery validation, reset, session revocation, rotated keys, logout, authorization, CSRF, data isolation, hashed storage, rate limiting.');
}finally{route.database.close();}
