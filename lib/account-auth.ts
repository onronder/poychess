import bcrypt from 'bcryptjs';
import { tokenHash, type PlayerRow } from './players-server';

export const loginKey=(name:string,surname:string)=>JSON.stringify([name,surname].map(value=>value.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr')));
export const validCode=(code:unknown):code is string=>typeof code==='string'&&/^\d{6}$/.test(code);
export const cleanSurname=(value:unknown):string|null=>typeof value==='string'&&value.trim().length<=40&&!/[\u0000-\u001f\u007f<>]/.test(value)?value.trim().replace(/\s+/g,' '):null;
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function keyedCode(code:string,secret:string|undefined,purpose:string){
  if(!secret||!/^[a-f0-9]{64}$/.test(secret))throw new Error('Account key unavailable');
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(purpose+':'+code)));
}
// Never store a six-digit code or an unkeyed fingerprint. The secret key is
// outside D1; distinct HMAC domains separate uniqueness from bcrypt verification.
export async function createCode(db:D1Database,secret:string|undefined){
  for(let attempt=0;attempt<12;attempt++){
    const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
    const digest=await keyedCode(code,secret,'unique');
    if(await db.prepare('SELECT id FROM players WHERE code_digest=?').bind(digest).first())continue;
    return {code,digest,hash:await bcrypt.hash(await keyedCode(code,secret,'verify'),10)};
  }
  throw new Error('Code allocation unavailable');
}
const DUMMY_HASH='$2b$10$2dEHhUzer7e34TiL/Ms5wu2WeuXOFNSt5aSwdjYir.W4.Kiu3MUI2';
export async function verifyCode(player:PlayerRow|null,code:string,secret:string|undefined){
  const valid=await bcrypt.compare(await keyedCode(code,secret,'verify'),player?.password_hash||DUMMY_HASH);
  return !!player?.password_hash&&valid;
}
export async function consumeLimit(db:D1Database,key:string,limit:number,windowMs=900000){
  const now=Date.now();
  const row=await db.prepare(`INSERT INTO auth_limits (key,attempts,resets_at) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN auth_limits.resets_at<=? THEN 1 ELSE auth_limits.attempts+1 END,
      resets_at=CASE WHEN auth_limits.resets_at<=? THEN excluded.resets_at ELSE auth_limits.resets_at END RETURNING attempts`)
    .bind(key,now+windowMs,now,now).first<{attempts:number}>();
  return !!row&&row.attempts<=limit;
}
export async function networkLimit(db:D1Database,request:Request,action:string,limit:number){
  const network=request.headers.get('CF-Connecting-IP')||'local-or-unknown';
  return consumeLimit(db,'network:'+action+':'+await tokenHash(network),limit);
}
export async function createSession(db:D1Database,id:string){
  const token=hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
  await db.prepare('INSERT INTO player_sessions (token_hash,player_id,expires_at) VALUES (?,?,?)').bind(await tokenHash(token),id,Date.now()+90*86400000).run();
  return token;
}
