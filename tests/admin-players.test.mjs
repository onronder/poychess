import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const base='http://127.0.0.1:5173',adminId='00000000-0000-4000-8000-000000000099';
const db=()=>{const dir=resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');return new DatabaseSync(resolve(dir,readdirSync(dir).find(f=>f.endsWith('.sqlite'))));};
async function api(path,method='GET',body,token='',extra={}){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{'X-Profile-Token':token}:{}),...extra},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});const raw=await r.text();let data;try{data=JSON.parse(raw);}catch{data={error:raw};}return {status:r.status,data};}
async function player(name='Moderation QA'){const r=await api('/api/profile','POST',{displayName:name,surname:crypto.randomUUID(),country:'TR',language:'en'});assert.equal(r.status,201);return r.data;}
const login=p=>api('/api/auth','POST',{action:'login',displayName:p.profile.displayName,surname:p.profile.surname,country:p.profile.country,code:p.loginCode});
let admin;
test.before(async()=>{
  admin=await player('Local moderator');const database=db();
  database.prepare('DELETE FROM player_sessions WHERE player_id=?').run(adminId);
  database.prepare('DELETE FROM players WHERE id=?').run(adminId);
  database.prepare('UPDATE players SET id=? WHERE id=?').run(adminId,admin.profile.id);database.close();admin.profile.id=adminId;
});
const remove=(p,body={},token=admin.token,extra={})=>api('/api/admin/players','DELETE',{playerId:p.profile.id,currentCode:admin.loginCode,confirm:true,...body},token,extra);

test('only the configured account can list or delete; Admin name and client role cannot grant access',async()=>{
  const imposter=await player('Admin'),target=await player();
  assert.equal(imposter.profile.isAdmin,false);
  for(const token of ['',imposter.token]){assert.equal((await api('/api/admin/players','GET',undefined,token)).status,403);assert.equal((await remove(target,{isAdmin:true},token)).status,403);}
  assert.equal((await api('/api/profile','GET',undefined,admin.token)).data.profile.isAdmin,true);
  assert.equal((await login(admin)).data.profile.isAdmin,true);
  const list=await api('/api/admin/players?q=Moderation','GET',undefined,admin.token);assert.equal(list.status,200);assert.ok(list.data.total>0);
  for(const row of list.data.players)assert.deepEqual(Object.keys(row).sort(),['country','games','id','name','rating']);
  assert.equal((await remove(admin)).status,403);
});

test('deletion requires confirmation, same origin, and the moderator current code',async()=>{
  const target=await player();
  assert.equal((await remove(target,{confirm:false})).status,400);
  assert.equal((await remove(target,{currentCode:''})).status,400);
  assert.equal((await remove(target,{currentCode:admin.loginCode==='123456'?'654321':'123456'})).status,401);
  assert.equal((await remove(target,{},admin.token,{Origin:'https://wrong.example'})).status,403);
  assert.equal((await api('/api/admin/players','DELETE','bad',admin.token)).status,400);
  assert.equal((await api('/api/profile','GET',undefined,target.token)).status,200);
});

test('admin deletion cancels active matches, preserves opponent Elo, revokes sessions and records one audit entry',async()=>{
  for(const color of ['w','b']){
    const target=await player(),opponent=await player('Moderation opponent'),session=await login(target);
    const white=color==='w'?target:opponent,black=color==='b'?target:opponent;
    const room=await api('/api/rooms','POST',{action:'create'},white.token);assert.equal(room.status,201);
    const joined=await api('/api/rooms','POST',{action:'join',code:room.data.code},black.token);assert.equal(joined.status,200);
    assert.equal((await remove(target)).status,200);
    for(const token of [target.token,session.data.token])assert.equal((await api('/api/profile','GET',undefined,token)).status,401);
    const remaining=await api('/api/profile','GET',undefined,opponent.token);assert.equal(remaining.data.profile.rating,100);assert.equal(remaining.data.profile.games,0);
    const database=db(),stored=database.prepare('SELECT * FROM rooms WHERE code=?').get(room.data.code);
    assert.equal(stored.status,'finished');assert.equal(stored.rated,0);assert.equal(stored.result,'Oda kapatıldı.');assert.equal(stored[color==='w'?'white_player_id':'black_player_id'],null);
    assert.equal(database.prepare('SELECT COUNT(*) n FROM admin_actions WHERE target_id=? AND actor_id=?').get(target.profile.id,adminId).n,1);
    assert.equal(database.prepare('PRAGMA foreign_key_check').all().length,0);database.close();
    assert.equal((await remove(target)).status,404);
  }
});

test('pagination is bounded and completed match ratings survive moderation',async()=>{
  assert.equal((await api('/api/admin/players?offset=-1','GET',undefined,admin.token)).status,400);
  const page=await api('/api/admin/players','GET',undefined,admin.token);assert.ok(page.data.players.length<=25);
  const target=await player(),opponent=await player();
  const room=await api('/api/rooms','POST',{action:'create'},target.token),joined=await api('/api/rooms','POST',{action:'join',code:room.data.code},opponent.token);
  assert.equal((await api('/api/rooms','POST',{action:'resign',code:room.data.code,version:joined.data.version},'',{'X-Player-Token':room.data.token})).status,200);
  assert.equal((await remove(target)).status,200);
  const other=await api('/api/profile','GET',undefined,opponent.token);assert.equal(other.data.profile.rating,105);assert.equal(other.data.profile.games,1);
});
