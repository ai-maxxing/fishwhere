import { scrypt } from "node:crypto";

// OWASP scrypt profile for a 32 MiB memory cost.
const currentPrefix = "scrypt$";
export const isLegacyHash = (hash: string) => !hash.startsWith(currentPrefix);

export async function hashNewPassword(password: string, salt: string): Promise<string> {
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 40 * 1024 * 1024 }, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
  return currentPrefix + key.toString("hex");
}
export function randomToken(bytes=32){return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),b=>b.toString(16).padStart(2,"0")).join("");}
export async function digest(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");}
export async function hashLegacyPassword(password:string,salt:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:100000,hash:"SHA-256"},key,256);return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,"0")).join("");}
export function equal(a:string,b:string){if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
export function normalize(s:unknown){return typeof s==="string"?s.trim().toLowerCase():"";}
export function validUsername(s:string){return /^[a-z0-9_]{3,24}$/.test(s);}
export function validPassword(s:unknown):s is string{return typeof s==="string"&&s.length>=12&&s.length<=128;}
export function recoveryKey(){return randomToken(20).match(/.{1,8}/g)!.join("-");}
export function cleanKey(s:unknown){return typeof s==="string"?s.toLowerCase().replace(/[^a-f0-9]/g,""):"";}
