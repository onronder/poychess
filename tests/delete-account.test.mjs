import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const origin='http://127.0.0.1:5173';
async function api(path,method='GET',body,headers={}){
  const response=await fetch(origin+path,{method,headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
  const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}
  return {status:response.status,data};
}
async function profile(name='Disposable Delete QA'){
  const r=await api('/api/profile','POST',{displayName:name,surname:crypto.randomUUID(),country:'TR',language:'tr'});assert.equal(r.status,201);return r.data;
}
const auth=p=>({'X-Profile-Token':p.token});
const remove=(p,body={confirm:true},headers={})=>api('/api/profile','DELETE',body,{...auth(p),...headers});
async function create(p){const r=await api('/api/rooms','POST',{action:'create'},auth(p));assert.equal(r.status,201);return r.data;}
async function join(room,p){return api('/api/rooms','POST',{action:'join',code:room.code},auth(p));}
async function resign(room){return api('/api/rooms','POST',{action:'resign',code:room.code,version:room.version},{'X-Player-Token':room.token});}
function db(){const dir=resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');return new DatabaseSync(resolve(dir,readdirSync(dir).find(f=>f.endsWith('.sqlite'))));}

test('deletion requires the current profile token, same origin and explicit confirmation',async()=>{
  const p=await profile();
  assert.equal((await api('/api/profile','DELETE',{confirm:true})).status,401);
  assert.equal((await remove(p,{confirm:true},{'X-Profile-Token':'invalid'})).status,401);
  assert.equal((await remove(p,{confirm:true},{Origin:'https://unrelated.example'})).status,403);
  for(const body of [{},{confirm:false},null,'invalid'])assert.equal((await remove(p,body)).status,400);
  assert.equal((await remove(p,'x'.repeat(1025))).status,413);
  assert.equal((await api('/api/profile','GET',undefined,auth(p))).status,200);
  const other=await profile('Unaffected Delete QA');
  assert.equal((await remove(p,{confirm:true,id:other.profile.id})).status,200);
  assert.equal((await api('/api/profile','GET',undefined,auth(other))).status,200);
  assert.equal((await api('/api/profile','GET',undefined,auth(p))).status,401);
  assert.equal((await api('/api/profile','POST',{displayName:'Recreate',country:'TR',language:'tr'},auth(p))).status,401);
  assert.equal((await remove(p)).status,401);
});

test('deletion closes waiting rooms and revokes both profile and room credentials',async()=>{
  const p=await profile(),room=await create(p),opponent=await profile();
  assert.equal((await remove(p)).status,200);
  assert.equal((await api('/api/rooms?code='+room.code,'GET',undefined,{'X-Player-Token':room.token})).status,403);
  assert.equal((await join(room,opponent)).status,409);
  assert.equal((await api('/api/rooms','POST',{action:'create'},auth(p))).status,401);
  const database=db(),stored=database.prepare('SELECT * FROM rooms WHERE code=?').get(room.code);
  assert.equal(stored.status,'finished');assert.equal(stored.result,'Oda kapatıldı.');assert.equal(stored.white_player_id,null);assert.equal(stored.white_name,'Silinmiş oyuncu');assert.equal(stored.rated,0);
  assert.equal(database.prepare('SELECT * FROM players WHERE id=?').get(p.profile.id),undefined);database.close();
});

test('completed matches anonymize either color and preserve opponent ratings',async()=>{
  for(const color of ['w','b']){
    const p=await profile(),opponent=await profile(),white=color==='w'?p:opponent,black=color==='b'?p:opponent;
    const room=await create(white),joined=await join(room,black);assert.equal(joined.status,200);
    const own={...joined.data,token:color==='w'?room.token:joined.data.token};
    assert.equal((await resign(own)).status,200);
    assert.equal((await remove(p)).status,200);
    const other=await api('/api/profile','GET',undefined,auth(opponent));assert.equal(other.data.profile.rating,105);assert.equal(other.data.profile.games,1);
    const visible=await api('/api/rooms?code='+room.code,'GET',undefined,{'X-Player-Token':color==='w'?joined.data.token:room.token});
    assert.equal(visible.status,200);assert.equal(visible.data[color==='w'?'whiteName':'blackName'],'Silinmiş oyuncu');assert.equal(visible.data.rated,false);
    const board=await api('/api/leaderboard');assert.ok(!board.data.players.some(row=>row.id===p.profile.id));
    const database=db();assert.equal(database.prepare('SELECT COUNT(*) AS n FROM rating_results WHERE white_id=? OR black_id=?').get(p.profile.id,p.profile.id).n,0);
    assert.equal(database.prepare('SELECT COUNT(*) AS n FROM rooms WHERE white_player_id=? OR black_player_id=?').get(p.profile.id,p.profile.id).n,0);
    assert.equal(database.prepare('PRAGMA foreign_key_check').all().length,0);database.close();
    assert.equal((await api('/api/profile','GET',undefined,auth(opponent))).data.profile.rating,105);
  }
});

test('an active match prevents partial deletion; resigning allows deletion',async()=>{
  const p=await profile(),opponent=await profile(),room=await create(p),joined=await join(room,opponent);
  assert.equal((await remove(p)).status,409);
  assert.equal((await api('/api/profile','GET',undefined,auth(p))).status,200);
  const current=await api('/api/rooms?code='+room.code,'GET',undefined,{'X-Player-Token':room.token});
  assert.equal(current.data.rated,true);assert.equal(current.data.whiteName,p.profile.displayName);
  assert.equal((await resign({...joined.data,token:room.token})).status,200);
  assert.equal((await remove(p)).status,200);
});

test('an expired match settles before deletion, keeping the opponent result',async()=>{
  const p=await profile(),opponent=await profile(),room=await create(p);await join(room,opponent);
  const database=db();database.prepare('UPDATE rooms SET white_ms=1,updated_at=? WHERE code=?').run(Date.now()-5000,room.code);database.close();
  assert.equal((await remove(p)).status,200);
  const other=await api('/api/profile','GET',undefined,auth(opponent));assert.equal(other.data.profile.rating,105);assert.equal(other.data.profile.wins,1);
});

test('joining and deleting concurrently cannot leave an active room with a deleted player',async()=>{
  for(let i=0;i<4;i++){
    const p=await profile(),opponent=await profile(),room=await create(p);
    const [deletion,joining]=await Promise.all([remove(p),join(room,opponent)]);
    assert.ok([200,409].includes(deletion.status));
    const database=db(),stored=database.prepare('SELECT * FROM rooms WHERE code=?').get(room.code),player=database.prepare('SELECT id FROM players WHERE id=?').get(p.profile.id);database.close();
    if(deletion.status===200){assert.equal(player,undefined);assert.notEqual(stored.status,'active');assert.notEqual(joining.status,200);}
    else{assert.ok(player);assert.equal(stored.status,'active');assert.equal(stored.rated,1);}
  }
});
