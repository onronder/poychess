import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { eloChange, resultScore } from '../lib/ratings.ts';
import { validateProfile } from '../lib/profile.ts';
import { languages } from '../lib/languages.ts';
const origin='http://127.0.0.1:5173';
async function api(path,body,headers={}) {
  const r=await fetch(origin+path,{...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{'Content-Type':'application/json',...headers}});
  return {status:r.status,data:await r.json()};
}
async function profile(displayName='Rating Tester',country='TR') {const r=await api('/api/profile',{displayName,country,language:'en',surname:crypto.randomUUID(),rating:9999});assert.equal(r.status,201);return r.data;}
async function me(p){const r=await api('/api/profile',null,{'X-Profile-Token':p.token});assert.equal(r.status,200);return r.data.profile;}
async function match(white,black) {
  const c=await api('/api/rooms',{action:'create'}, {'X-Profile-Token':white.token});assert.equal(c.status,201);
  const j=await api('/api/rooms',{action:'join',code:c.data.code},{'X-Profile-Token':black.token});assert.equal(j.status,200);
  return {code:c.data.code,w:c.data.token,b:j.data.token,room:j.data};
}
async function act(m,action,role,extra={}){const r=await api('/api/rooms',{action,code:m.code,version:m.room.version,...extra},{'X-Player-Token':m[role]});if(r.status===200)m.room=r.data;return r;}
function db(){const dir=resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');return new DatabaseSync(resolve(dir,readdirSync(dir).find(f=>f.endsWith('.sqlite'))));}
test('fixed Elo awards +5 for a win, -3 for a loss and zero for a draw',()=>{
  assert.equal(eloChange(1),5);assert.equal(eloChange(0),-3);assert.equal(eloChange(.5),0);
  assert.equal(resultScore('Beyaz şah mat ile kazandı.'),1);assert.equal(resultScore('Siyah süre ile kazandı.'),0);assert.equal(resultScore('Pat — oyun berabere.'),.5);assert.equal(resultScore(null),null);
});
test('profile validates inputs, persists preferences and keeps private surnames out of public standings and ignores client ratings',async()=>{
  assert.equal(validateProfile({displayName:'x',country:'TR',language:'tr'}),null);
  for(const bad of [{displayName:'<script>'},{country:'XX'},{language:'xx'}])assert.equal((await api('/api/profile',{displayName:'Test Player',country:'TR',language:'tr',...bad})).status,400);
  const p=await profile();assert.equal(p.profile.rating,100);assert.equal(p.profile.games,0);
  assert.equal((await me(p)).id,p.profile.id);
  assert.equal((await api('/api/profile',null,{'X-Profile-Token':'wrong'})).status,401);
  const update=await api('/api/profile',{displayName:'New Nickname',country:'GB',language:'tr',rating:9999,currentCode:p.loginCode}, {'X-Profile-Token':p.token});
  assert.equal(update.status,200);assert.equal(update.data.profile.rating,100);assert.equal(update.data.profile.country,'GB');assert.equal(update.data.profile.language,'tr');
  const database=db();const stored=database.prepare('SELECT * FROM players WHERE id=?').get(p.profile.id);database.close();
  assert.ok(stored.surname);assert.ok(!JSON.stringify(stored).includes(p.loginCode));assert.notEqual(stored.token_hash,p.token);
  assert.equal((await api('/api/rooms',{action:'create'})).status,401);
  const c=await api('/api/rooms',{action:'create',name:'Spoofed'}, {'X-Profile-Token':p.token});assert.equal(c.data.whiteName,'New Nickname');
  assert.equal((await api('/api/rooms',{action:'join',code:c.data.code},{'X-Profile-Token':p.token})).status,409);
});
test('mate changes Elo once and leaderboard exposes only public fields',async()=>{
  const w=await profile('Mate White'),b=await profile('Mate Black','GB'),m=await match(w,b);
  for(const [role,from,to] of [['w','f2','f3'],['b','e7','e5'],['w','g2','g4'],['b','d8','h4']])assert.equal((await act(m,'move',role,{from,to})).status,200);
  assert.equal(m.room.status,'finished');assert.match(m.room.result,/Siyah şah mat/);
  assert.deepEqual(m.room.ratingResult,{white_before:100,black_before:100,white_after:97,black_after:105});
  await Promise.all(Array.from({length:8},()=>api('/api/rooms?code='+m.code,null,{'X-Player-Token':m.w})));
  assert.equal((await me(w)).games,1);assert.equal((await me(w)).losses,1);assert.equal((await me(b)).wins,1);
  const board=await api('/api/leaderboard',null,{'X-Profile-Token':b.token});assert.equal(board.status,200);assert.equal(board.data.me.rating,105);
  const list=board.data.players;for(let i=1;i<list.length;i++)assert.ok(list[i-1].rating>=list[i].rating);
  assert.deepEqual(Object.keys(board.data.me).sort(),['country','draws','games','id','losses','name','rank','rating','wins'].sort());
  assert.ok(!JSON.stringify(board.data).includes(b.token));
  const filtered=await api('/api/leaderboard?country=GB');assert.ok(filtered.data.players.every(p=>p.country==='GB'));
});
test('draw, resignation and concurrent results are not lost or counted twice',async()=>{
  const p=await profile('Multi Game'),a=await profile('Opponent One'),b=await profile('Opponent Two');
  const m1=await match(p,a),m2=await match(p,b);
  const outcomes=await Promise.all([act(m1,'resign','b'),act(m2,'resign','b')]);assert.ok(outcomes.every(x=>x.status===200));
  const after=await me(p);assert.equal(after.games,2);assert.equal(after.wins,2);assert.equal(after.rating,110);
  const database=db();assert.equal(database.prepare('SELECT COUNT(*) AS count FROM rating_results WHERE room_code IN (?,?)').get(m1.code,m2.code).count,2);database.close();
  const d1=await profile('Draw White'),d2=await profile('Draw Black'),draw=await match(d1,d2);
  await act(draw,'draw','w');await act(draw,'draw','b');assert.equal((await me(d1)).rating,100);assert.equal((await me(d1)).draws,1);assert.equal((await me(d2)).games,1);
  assert.equal((await act(draw,'resign','w')).status,409);
});
test('abandoned expired rooms settle on profile access, legacy rooms stay unrated',async()=>{
  const w=await profile('Clock White'),b=await profile('Clock Black'),m=await match(w,b);
  let database=db();database.prepare('UPDATE rooms SET white_ms=1,updated_at=?,expires_at=? WHERE code=?').run(Date.now()-5000,Date.now()-100,m.code);database.close();
  assert.equal((await me(w)).losses,1);assert.equal((await me(b)).rating,105);
  const old=await match(w,b);database=db();database.prepare('UPDATE rooms SET rated=0 WHERE code=?').run(old.code);database.close();
  await act(old,'resign','b');assert.equal((await me(w)).games,1);assert.equal(old.room.ratingResult,null);
});

test('all 32 language preferences persist through the profile API without changing Elo',async()=>{
  const p=await profile('Locale Tester');
  for(const {code} of languages){
    const update=await api('/api/profile',{displayName:'Locale Tester',country:'TR',language:code},{'X-Profile-Token':p.token});
    assert.equal(update.status,200,code);
    const saved=await me(p);assert.equal(saved.language,code);assert.equal(saved.rating,100);assert.equal(saved.games,0);
  }
});
