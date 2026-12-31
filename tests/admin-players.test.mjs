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
  assert.equal(imposter.profile.admin,0);
  for(const token of ['',imposter.token]){assert.equal((await api('/api/admin/players','GET',undefined,token)).status,403);assert.equal((await remove(target,{isAdmin:true},token)).status,403);}
  assert.equal((await api('/api/profile','GET',undefined,admin.token)).data.profile.isAdmin,true);
  assert.equal((await api('/api/profile','GET',undefined,admin.token)).data.profile.admin,1);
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

test('private dashboard restricts surname and playtime to admin, supports surname search and bounds queries',async()=>{
  const target=await player('Directory QA');
  for(const token of ['',target.token])assert.equal((await api('/api/admin/dashboard','GET',undefined,token)).status,403);
  const result=await api('/api/admin/dashboard?q='+encodeURIComponent(target.profile.surname),'GET',undefined,admin.token);
  assert.equal(result.status,200);assert.equal(result.data.total,1);assert.equal(result.data.players[0].surname,target.profile.surname);
  assert.deepEqual(Object.keys(result.data.players[0]).sort(),['id','name','surname','country','rating','games','wins','draws','losses','createdAt','bannedAt','banReason','playMs','lastSeen','trackingSince'].sort());
  assert.equal((await api('/api/admin/dashboard?offset=-1','GET',undefined,admin.token)).status,400);
  assert.equal((await api('/api/admin/dashboard?status=invalid','GET',undefined,admin.token)).status,400);
  const publicData=await api('/api/leaderboard');assert.ok(!JSON.stringify(publicData.data).includes(target.profile.surname));
});

test('private profile reads and writes stay bound to the authenticated player; client admin flags cannot grant authority',async()=>{
  const owner=await player('Row Owner'),stranger=await player('Row Stranger');
  const read=await api('/api/profile?id='+owner.profile.id,'GET',undefined,stranger.token,{'X-Admin':'1'});
  assert.equal(read.data.profile.id,stranger.profile.id);assert.notEqual(read.data.profile.surname,owner.profile.surname);
  const write=await api('/api/profile','POST',{...stranger.profile,id:owner.profile.id,admin:1,isAdmin:true,rating:99999,language:'tr'},stranger.token);
  assert.equal(write.status,200);assert.equal(write.data.profile.id,stranger.profile.id);assert.equal(write.data.profile.admin,0);assert.equal(write.data.profile.rating,100);
  assert.equal((await api('/api/admin/dashboard?admin=1','GET',undefined,stranger.token,{'X-Admin':'1'})).status,403);
  assert.equal((await api('/api/profile','GET',undefined,owner.token)).data.profile.language,'en');
});

const ban=(p,body={},token=admin.token,extra={})=>api('/api/admin/players','PATCH',{playerId:p.profile.id,action:'ban',currentCode:admin.loginCode,reason:'Disposable local QA',confirm:true,...body},token,extra);
test('ban requires the configured administrator, fresh code, reason, origin and confirmation',async()=>{
  const target=await player();
  assert.equal((await ban(target,{},target.token)).status,403);
  assert.equal((await ban(admin)).status,403);
  assert.equal((await ban(target,{currentCode:'000000'})).status,401);
  assert.equal((await ban(target,{reason:''})).status,400);
  assert.equal((await ban(target,{confirm:false})).status,400);
  assert.equal((await ban(target,{},admin.token,{Origin:'https://wrong.example'})).status,403);
  assert.equal((await api('/api/profile','GET',undefined,target.token)).status,200);
});

test('ban closes active games without Elo loss, revokes all devices, unban requires new login and preserves profile',async()=>{
  const target=await player('Ban target QA'),opponent=await player('Ban opponent QA'),session=await login(target);
  const room=await api('/api/rooms','POST',{action:'create'},target.token),joined=await api('/api/rooms','POST',{action:'join',code:room.data.code},opponent.token);
  assert.equal(joined.status,200);assert.equal((await ban(target)).status,200);
  assert.equal((await login(target)).status,403);
  for(const token of [target.token,session.data.token]){
    assert.equal((await api('/api/profile','GET',undefined,token)).status,401);
    assert.equal((await api('/api/activity','POST',{playing:true},token)).status,401);
    assert.equal((await api('/api/rooms','POST',{action:'create'},token)).status,401);
    assert.equal((await api('/api/auth','POST',{action:'renew-code',confirm:true},token)).status,401);
  }
  assert.equal((await api('/api/rooms','POST',{action:'move',code:room.data.code,version:joined.data.version,from:'e2',to:'e4'},'',{'X-Player-Token':room.data.token})).status,403);
  const other=await api('/api/profile','GET',undefined,opponent.token);assert.equal(other.data.profile.rating,100);assert.equal(other.data.profile.games,0);
  const database=db(),stored=database.prepare('SELECT * FROM rooms WHERE code=?').get(room.data.code);assert.equal(stored.status,'finished');assert.equal(stored.rated,0);
  assert.equal(database.prepare('SELECT COUNT(*) n FROM player_sessions WHERE player_id=?').get(target.profile.id).n,0);
  assert.equal(database.prepare("SELECT COUNT(*) n FROM admin_actions WHERE target_id=? AND action='ban'").get(target.profile.id).n,1);database.close();
  assert.equal((await ban(target,{action:'unban'})).status,200);assert.equal((await api('/api/profile','GET',undefined,target.token)).status,401);
  const back=await login(target);assert.equal(back.status,200);assert.equal(back.data.profile.rating,100);assert.equal(back.data.profile.surname,target.profile.surname);
});

test('playtime uses server elapsed time, ignores client totals, idle time and long gaps, and counts concurrent requests once',async()=>{
  const p=await player('Playtime QA'),beat=playing=>api('/api/activity','POST',{playing},p.token);
  assert.equal((await api('/api/activity','POST',{playing:true})).status,401);
  assert.equal((await api('/api/activity','POST',{playing:'true'},p.token)).status,400);
  assert.equal((await beat(true)).status,200);
  let database=db();database.prepare('UPDATE players SET activity_at=?,play_ms=0,activity_playing=1 WHERE id=?').run(Date.now()-20000,p.profile.id);database.close();
  const results=await Promise.all(Array.from({length:6},()=>api('/api/activity','POST',{playing:true,seconds:999999},p.token)));assert.ok(results.every(r=>r.status===200));
  database=db();let stored=database.prepare('SELECT * FROM players WHERE id=?').get(p.profile.id);assert.ok(stored.play_ms>=20000&&stored.play_ms<25000);assert.ok(stored.tracking_since);
  const total=stored.play_ms;database.prepare('UPDATE players SET activity_at=? WHERE id=?').run(Date.now()-90000,p.profile.id);database.close();
  await beat(false);database=db();stored=database.prepare('SELECT * FROM players WHERE id=?').get(p.profile.id);assert.equal(stored.play_ms,total);database.prepare('UPDATE players SET activity_at=? WHERE id=?').run(Date.now()-20000,p.profile.id);database.close();
  await beat(true);database=db();assert.equal(database.prepare('SELECT play_ms FROM players WHERE id=?').get(p.profile.id).play_ms,total);database.close();
});
