import { db, transaction } from "@/lib/postgres-db";
export const runtime = "nodejs";
import {randomToken,digest,hashLegacyPassword,hashNewPassword,isLegacyHash,equal,normalize,validUsername,validPassword,recoveryKey,cleanKey} from "@/lib/auth";
import {findWorld} from "@/lib/worlds";
export const dynamic="force-dynamic";
const COOKIE="fishwhere_session";
const ttl=7*24*60*60*1000;
function reply(data:unknown,status=200,cookie?:string){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...(cookie?{"Set-Cookie":cookie}:{})}});}
function cookie(token:string,maxAge:number,req:Request){return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(req.url).protocol==="https:"?"; Secure":""}`;}
function sessionToken(req: Request) {
  const header = req.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  const cookie = req.headers.get("cookie")?.match(/(?:^|;\s*)fishwhere_session=([^;]+)/)?.[1];
  return cookie && /^[a-f0-9]{64}$/.test(cookie) ? cookie : header ?? null;
}
async function session(req: Request) {
  const token = sessionToken(req);
  if (!token) return null;
  return db.prepare(
    "SELECT users.id, users.username, users.world_id AS \"worldId\" FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.hash=? AND sessions.expires_at>?"
  ).bind(await digest(token), Date.now()).first<{id: string; username: string; worldId: string | null}>();
}
async function signedIn(req: Request, user: {id: string; username: string; worldId: string | null}, status: number, salt: string, allowTokenFallback: boolean, recoveryKey?: string) {
  const token = randomToken();
  const lists = status === 201 ? {tasks: [], previousTasks: []} : await readTaskLists(user.id);
  const now = Date.now();
  const inserted = await db.prepare(
    "INSERT INTO sessions (hash,user_id,expires_at) SELECT ?,id,? FROM users WHERE id=? AND salt=?"
  ).bind(await digest(token), now + ttl, user.id, salt).run();
  if (!inserted.meta.changes) return reply({error: "Your credentials changed. Please log in again."}, 401);
  return reply({user, ...lists, recoveryKey, ...(allowTokenFallback ? {sessionToken: token} : {})}, status, cookie(token, ttl / 1000, req));
}
async function listTasks(userId: string) {
  const result = await db.prepare(
    "SELECT id,title,done FROM tasks WHERE user_id=? AND archived_at IS NULL ORDER BY sort_order NULLS LAST, created_at, id"
  ).bind(userId).all();
  return result.results;
}
async function readTaskLists(userId: string) {
  type TaskRow = {id: string; title: string; done: number; archived: number};
  const {results} = await db.prepare(`
    SELECT id,title,done,(archived_at IS NOT NULL)::int AS archived FROM tasks
    WHERE user_id=? ORDER BY archived_at DESC NULLS LAST, sort_order NULLS LAST, created_at, id
  `).bind(userId).all<TaskRow>();
  const tasks: Omit<TaskRow, 'archived'>[] = [];
  const previousTasks: typeof tasks = [];
  for (const {archived, ...task} of results) (archived ? previousTasks : tasks).push(task);
  return {tasks, previousTasks};
}

const taskActions = ["addTask", "deleteTask", "editTask", "completeTask", "reorderTasks", "archiveTasks", "restoreTask"];

async function updateTasks(req: Request, body: Record<string, unknown>) {
  const user = await session(req);
  if (!user) return reply({error: "Please log in again."}, 401);
  if (body.expectedUserId !== undefined && body.expectedUserId !== user.id) {
    return reply({error: "Your signed-in account changed. Please log in again."}, 401);
  }
  const db = db;
  const {action, id} = body;
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (action === "addTask" || action === "editTask") {
    if (!title || title.length > 120) return reply({error: "Enter a task of 1–120 characters."}, 400);
  }
  if (action === "addTask") {
    const task = {id: crypto.randomUUID(), title, done: 0};
    const result = await db.prepare(
      "INSERT INTO tasks (id,user_id,title,done,created_at) SELECT ?,?,?,0,? WHERE (SELECT count(*) FROM tasks WHERE user_id=? AND archived_at IS NULL) < 100"
    ).bind(task.id, user.id, title, Date.now(), user.id).run();
    if (!result.meta.changes) return reply({error: "You can add up to 100 tasks."}, 400);
    return reply({task, tasks: await listTasks(user.id)});
  }
  if (action === "reorderTasks" || action === "archiveTasks") {
    const {ids} = body;
    const archive = action === "archiveTasks";
    if (!Array.isArray(ids) || ids.length < (archive ? 1 : 2) || ids.length > 100 ||
        ids.some(value => typeof value !== "string" || !value || value.length > 64) ||
        new Set(ids).size !== ids.length) {
      return reply({error: archive ? "Invalid task list." : "Invalid task order."}, 400);
    }
    const result = await transaction(async client => {
      const current = await client.query<{id: string}>(
        "SELECT id FROM tasks WHERE user_id=$1 AND archived_at IS NULL ORDER BY sort_order NULLS LAST, created_at, id FOR UPDATE", [user.id]);
      if (current.rows.length !== ids.length || current.rows.some(row => !ids.includes(row.id))) return {meta:{changes:0}};
      if (archive) {
        await client.query("UPDATE tasks SET archived_at=$1 WHERE user_id=$2 AND id=ANY($3::text[])", [Date.now(),user.id,ids]);
      } else {
        for (let i=0;i<ids.length;i++) await client.query("UPDATE tasks SET sort_order=$1 WHERE id=$2 AND user_id=$3", [i,ids[i],user.id]);
      }
      return {meta:{changes:ids.length}};
    });
    if (!result.meta.changes) return reply({error: "Your list changed. Try again.", ...await readTaskLists(user.id)}, 409);
    if (archive) return reply({ok: true, ...await readTaskLists(user.id)});
    return reply({ok: true, tasks: await listTasks(user.id)});
  }
  if (typeof id !== "string" || !id || id.length > 64) {
    return reply({error: "Invalid task."}, 400);
  }
  if (action === "restoreTask") {
    const result = await db.prepare(`
      UPDATE tasks SET archived_at=NULL, sort_order=NULL
      WHERE id=? AND user_id=? AND archived_at IS NOT NULL
        AND (SELECT count(*) FROM tasks WHERE user_id=? AND archived_at IS NULL)<100
    `).bind(id, user.id, user.id).run();
    const lists = await readTaskLists(user.id);
    if (!result.meta.changes) {
      const error = lists.tasks.length >= 100 ? "You can add up to 100 tasks." : "This task is no longer in your previous lists.";
      return reply({error, ...lists}, 409);
    }
    return reply({ok: true, ...lists});
  }
  if (action === "deleteTask") {
    await db.prepare("DELETE FROM tasks WHERE id=? AND user_id=? AND archived_at IS NULL").bind(id, user.id).run();
  } else if (action === "editTask") {
    const result = await db.prepare("UPDATE tasks SET title=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(title, id, user.id).run();
    if (!result.meta.changes) return reply({error: "This task is no longer available.", tasks: await listTasks(user.id)}, 404);
  } else {
    if (typeof body.done !== "boolean") return reply({error: "Invalid completion status."}, 400);
    const result = await db.prepare("UPDATE tasks SET done=? WHERE id=? AND user_id=? AND archived_at IS NULL").bind(Number(body.done), id, user.id).run();
    if (!result.meta.changes) return reply({error: "This task is no longer available.", tasks: await listTasks(user.id)}, 404);
  }
  return reply({ok: true, tasks: await listTasks(user.id)});
}

export async function GET(req: Request) {
  const user = await session(req);
  return user ? reply({user, ...await readTaskLists(user.id)}) : reply({user: null});
}
const maxRequestBytes = 8192;

async function readRequestText(request: Request) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > maxRequestBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, {stream: true});
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: Request) {
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"Please submit this form from Fishwhere."},403);
 if(Number(req.headers.get("content-length")||0)>maxRequestBytes)return reply({error:"Request too large."},413);
 let body;
 try {
   const raw = await readRequestText(req);
   if (raw === null) return reply({error:"Request too large."},413);
   body = JSON.parse(raw);
 } catch {
   return reply({error:"Invalid request."},400);
 }
 if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400);
 const {action}=body;
 const allowTokenFallback = body.allowTokenFallback === true;
 if(action==="logout"){const token=sessionToken(req);if(token)await db.prepare("DELETE FROM sessions WHERE hash=?").bind(await digest(token)).run();return reply({ok:true},200,cookie("",0,req));}
 if (taskActions.includes(action)) return updateTasks(req, body);
 if (action === "chooseWorld") {
   const user = await session(req);
   if (!user) return reply({error: "Please log in again."}, 401);
   if (body.expectedUserId !== undefined && body.expectedUserId !== user.id) {
     return reply({error: "Your signed-in account changed. Please log in again."}, 401);
   }
   const world = findWorld(body.worldId);
   if (!world) return reply({error: "Choose one of the available worlds."}, 400);
   const result = await db.prepare(
     "UPDATE users SET world_id=? WHERE id=? AND EXISTS (SELECT 1 FROM tasks WHERE user_id=? AND archived_at IS NULL)"
   ).bind(world.id, user.id, user.id).run();
   if (!result.meta.changes) return reply({error: "Add at least one task before choosing a world."}, 409);
   return reply({user: {...user, worldId: world.id}});
 }
 if(!["signup","login","reset"].includes(action))return reply({error:"Unknown action."},400);
 const username=normalize(body.username);if(!validUsername(username))return reply({error:"Use 3–24 letters, numbers or underscores for your username."},400);
 const bucket=Math.floor(Date.now()/900000);const ip=req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
 if (!ip) return reply({error:"Unable to verify request origin."},503);const keys=[await digest(`ip:${ip}:${bucket}`),await digest(`user:${username}:${bucket}`)];
 for(let i=0;i<keys.length;i++){const r=await db.prepare("INSERT INTO attempts (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=attempts.count+1 RETURNING count").bind(keys[i],Date.now()+900000).first<{count:number}>();if((r?.count||0)>(i===0?60:12))return reply({error:"Too many attempts. Please try again in 15 minutes."},429);}
 await db.prepare("DELETE FROM attempts WHERE expires_at<?").bind(Date.now()).run();
 if(action==="signup"){
 if(!validPassword(body.password))return reply({error:"Use a password between 12 and 128 characters."},400);
 const id=crypto.randomUUID(),salt=randomToken(16),key=recoveryKey();const hash=await hashNewPassword(body.password,salt);
 try{await db.prepare("INSERT INTO users (id,username,password_hash,salt,recovery_hash,created_at) VALUES (?,?,?,?,?,?)").bind(id,username,hash,salt,await digest(cleanKey(key)),Date.now()).run();}catch(e){if((e as {code?: string}).code === "23505")return reply({error:"That username already has an account. Log in if it’s yours, or choose another username.",code:"username_taken"},409);throw e;}
 return signedIn(req,{id,username,worldId:null},201,salt,allowTokenFallback,key);}
 const user=await db.prepare("SELECT id,username,password_hash,salt,recovery_hash,world_id AS \"worldId\" FROM users WHERE username=?").bind(username).first<{id:string,username:string,password_hash:string,salt:string,recovery_hash:string,worldId:string|null}>();
 if (action === "login") {
   if (!validPassword(body.password)) return reply({error: "Username or password is incorrect."}, 401);
   const legacy = !!user && isLegacyHash(user.password_hash);
   const computeHash = legacy ? hashLegacyPassword : hashNewPassword;
   const hash = await computeHash(body.password, user?.salt ?? "not-a-real-account-salt");
   if (!user || !equal(hash, user.password_hash)) return reply({error: "Username or password is incorrect."}, 401);
   if (legacy) {
     const upgraded = await hashNewPassword(body.password, user.salt);
     await db.prepare("UPDATE users SET password_hash=? WHERE id=? AND salt=? AND password_hash=?")
       .bind(upgraded, user.id, user.salt, user.password_hash).run();
   }
   return signedIn(req, {id: user.id, username: user.username, worldId: user.worldId}, 200, user.salt, allowTokenFallback);
 }
 if (!validPassword(body.password)) return reply({error: "Use a new password between 12 and 128 characters."}, 400);
 const supplied = await digest(cleanKey(body.recoveryKey));
 if (!user || !equal(supplied, user.recovery_hash)) return reply({error: "Username or recovery key is incorrect."}, 400);
 const salt = randomToken(16), key = recoveryKey();
 const hash = await hashNewPassword(body.password, salt);
 const recoveryHash = await digest(cleanKey(key));
 const db = db;
 const update = await transaction(async client => {
   const result = await client.query(
     "UPDATE users SET password_hash=$1,salt=$2,recovery_hash=$3 WHERE id=$4 AND recovery_hash=$5",
     [hash,salt,recoveryHash,user.id,user.recovery_hash]);
   if (result.rowCount) await client.query("DELETE FROM sessions WHERE user_id=$1", [user.id]);
   return {meta:{changes:result.rowCount ?? 0}};
 });
 if (!update.meta.changes) return reply({error: "This recovery key has already been used."}, 400);
 return signedIn(req, {id: user.id, username: user.username, worldId: user.worldId}, 200, salt, allowTokenFallback, key);
}
