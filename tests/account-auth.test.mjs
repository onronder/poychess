import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const origin='http://127.0.0.1:5173';
async function api(path,method='GET',body,token=''){
  const response=await fetch(origin+path,{method,headers:{'Content-Type':'application/json',...(token?{'X-Profile-Token':token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,data:await response.json()};
}
async function create(displayName='Cross device QA',surname=crypto.randomUUID()){
  const r=await api('/api/profile','POST',{displayName,surname,country:'TR',language:'tr'});assert.equal(r.status,201);return r.data;
}
const login=(p,code=p.loginCode)=>api('/api/auth','POST',{action:'login',displayName:p.profile.displayName,surname:p.profile.surname,country:p.profile.country,code});
function db(){const dir=resolve('.wrangler/state/v3/d1/miniflare-D1DatabaseObject');return new DatabaseSync(resolve(dir,readdirSync(dir).find(f=>f.endsWith('.sqlite'))));}

test('identity check finds exact normalized names without exposing account data or granting access',async()=>{
  const p=await create('Lookup Player');
  const check=(displayName,surname)=>api('/api/auth','POST',{action:'check-account',displayName,surname,country:'TR'});
  for(const name of ['Lookup Player','  lookup   player  ']){
    const result=await check(name,p.profile.surname);
    assert.equal(result.status,200);assert.deepEqual(result.data,{exists:true});
  }
  const absent=await check(p.profile.displayName,crypto.randomUUID());
  assert.equal(absent.status,200);assert.deepEqual(absent.data,{exists:false});
  assert.equal((await api('/api/profile')).status,401);
  for(const name of ['',42,'<bad>','x'.repeat(25)])assert.equal((await check(name,'')).status,400);
  assert.equal((await check('Lookup Player','x'.repeat(41))).status,400);
  assert.equal((await login(p)).status,200);
});

test('identity lookup is rate limited independently from password login',async()=>{
  const address='lookup-test-'+crypto.randomUUID();
  for(let i=0;i<31;i++){
    const response=await fetch(origin+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':address},body:JSON.stringify({action:'check-account',displayName:'No account',surname:address.slice(0,40),country:'TR'})});
    assert.equal(response.status,i<30?200:429);
    if(i===30)assert.equal(response.headers.get('Retry-After'),'900');
  }
});

test('country is required for lookup and login, and same names in different countries remain separate',async()=>{
  const p=await create('Country identity QA');
  const identity={displayName:p.profile.displayName,surname:p.profile.surname};
  const check=country=>api('/api/auth','POST',{action:'check-account',...identity,country});
  assert.deepEqual((await check('TR')).data,{exists:true});
  assert.deepEqual((await check('GB')).data,{exists:false});
  for(const country of [undefined,'','XX',42])assert.equal((await check(country)).status,400);
  for(const country of [undefined,'GB'])assert.equal((await api('/api/auth','POST',{action:'login',...identity,country,code:p.loginCode})).status,401);
  const second=await api('/api/profile','POST',{...identity,country:'GB',language:'en'});
  assert.equal(second.status,201);assert.notEqual(second.data.profile.id,p.profile.id);
  assert.deepEqual((await check('GB')).data,{exists:true});
  for(const account of [p,second.data]){const signed=await login(account);assert.equal(signed.status,200);assert.equal(signed.data.profile.id,account.profile.id);}
  assert.equal((await login(second.data,p.loginCode)).status,401);
  assert.equal((await api('/api/profile','POST',{...identity,country:'GB',language:'tr',currentCode:p.loginCode},p.token)).status,409);
  assert.equal((await api('/api/profile','GET',undefined,p.token)).data.profile.country,'TR');
});

test('changing country requires the current code and updates which identity can sign in',async()=>{
  const p=await create('Country change QA');
  const values={displayName:p.profile.displayName,surname:p.profile.surname,country:'DE',language:'tr'};
  assert.equal((await api('/api/profile','POST',values,p.token)).status,400);
  assert.equal((await api('/api/profile','POST',{...values,currentCode:p.loginCode},p.token)).status,200);
  assert.equal((await login(p)).status,401);
  p.profile.country='DE';assert.equal((await login(p)).status,200);
});

test('six-digit codes are unique and both devices access the same profile and rating',async()=>{
  const p=await create(),other=await create();assert.match(p.loginCode,/^\d{6}$/);assert.notEqual(p.loginCode,other.loginCode);assert.equal(p.profile.hasLoginCode,true);
  const second=await login(p);assert.equal(second.status,200);assert.equal(second.data.profile.id,p.profile.id);assert.notEqual(second.data.token,p.token);
  const database=db(),stored=database.prepare('SELECT * FROM players WHERE id=?').get(p.profile.id);
  assert.match(stored.password_hash,/^\$2[aby]\$10\$/);assert.equal(stored.code_digest.length,64);assert.notEqual(stored.code_digest,p.loginCode);
  database.prepare('UPDATE players SET rating=145,games=9,wins=9 WHERE id=?').run(p.profile.id);database.close();
  for(const token of [p.token,second.data.token]){const me=await api('/api/profile','GET',undefined,token);assert.equal(me.status,200);assert.equal(me.data.profile.rating,145);assert.equal(me.data.profile.surname,p.profile.surname);assert.equal(me.data.loginCode,undefined);assert.equal(me.data.profile.password_hash,undefined);}
  const standings=await api('/api/leaderboard');assert.ok(!JSON.stringify(standings.data).includes(p.profile.surname));assert.ok(!JSON.stringify(standings.data).includes(stored.code_digest));
});

test('same names require the code; wrong surname and another account code are rejected',async()=>{
  const p=await create(),other=await create();
  assert.equal((await api('/api/profile','POST',{displayName:p.profile.displayName,surname:p.profile.surname,country:'TR',language:'en'})).status,409);
  assert.equal((await login(p,other.loginCode)).status,401);
  assert.equal((await api('/api/auth','POST',{action:'login',displayName:p.profile.displayName,surname:'wrong',country:'TR',code:p.loginCode})).status,401);
  for(const code of ['',123456,'12345','1234567','abcdef'])assert.equal((await login(p,code)).status,400);
  assert.equal((await login(p)).status,200);
});

test('repeated wrong codes are rate limited before verification',async()=>{
  const p=await create(),wrong=p.loginCode==='123456'?'654321':'123456';
  for(let i=0;i<6;i++)assert.equal((await login(p,wrong)).status,401);
  assert.equal((await login(p,p.loginCode)).status,429);
  const database=db();database.prepare('UPDATE auth_limits SET resets_at=? WHERE key=?').run(Date.now()-1,'account:'+p.profile.id);database.close();
  assert.equal((await login(p)).status,200);
});

test('renaming requires the existing code; locale preferences do not',async()=>{
  const p=await create(),input={displayName:'Renamed device QA',surname:p.profile.surname,country:'TR',language:'en'};
  assert.equal((await api('/api/profile','POST',input,p.token)).status,400);
  assert.equal((await api('/api/profile','POST',{...input,currentCode:p.loginCode},p.token)).status,200);
  assert.equal((await login(p)).status,401);
  p.profile.displayName=input.displayName;assert.equal((await login(p)).status,200);
  assert.equal((await api('/api/profile','POST',{...input,language:'ja'},p.token)).status,200);
});

test('renewing a code invalidates the old code; logging out only revokes that device',async()=>{
  const p=await create(),second=await login(p);
  assert.equal((await api('/api/auth','POST',{action:'renew-code'},p.token)).status,400);
  const renewed=await api('/api/auth','POST',{action:'renew-code',confirm:true},p.token);assert.equal(renewed.status,200);assert.match(renewed.data.loginCode,/^\d{6}$/);assert.notEqual(renewed.data.loginCode,p.loginCode);
  assert.equal((await login(p)).status,401);p.loginCode=renewed.data.loginCode;assert.equal((await login(p)).status,200);
  assert.equal((await api('/api/auth','POST',{action:'logout'},second.data.token)).status,200);
  assert.equal((await api('/api/profile','GET',undefined,second.data.token)).status,401);
  assert.equal((await api('/api/profile','GET',undefined,p.token)).status,200);
});

test('account deletion revokes every device session',async()=>{
  const p=await create(),second=await login(p),third=await login(p);
  assert.equal((await api('/api/profile','DELETE',{confirm:true},p.token)).status,200);
  for(const token of [p.token,second.data.token,third.data.token])assert.equal((await api('/api/profile','GET',undefined,token)).status,401);
  assert.equal((await login(p)).status,401);
  const database=db();assert.equal(database.prepare('SELECT COUNT(*) n FROM player_sessions WHERE player_id=?').get(p.profile.id).n,0);assert.equal(database.prepare('PRAGMA foreign_key_check').all().length,0);database.close();
});

test('legacy owners can create a code without losing Elo and expired sessions are rejected',async()=>{
  const p=await create();let database=db();database.prepare('UPDATE players SET password_hash=NULL,code_digest=NULL,login_key=NULL,rating=177 WHERE id=?').run(p.profile.id);database.close();
  assert.equal((await login(p)).status,401);
  const saved=await api('/api/profile','POST',{displayName:p.profile.displayName,surname:p.profile.surname,country:'TR',language:'tr'},p.token);assert.equal(saved.status,200);assert.equal(saved.data.profile.rating,177);assert.match(saved.data.loginCode,/^\d{6}$/);
  p.loginCode=saved.data.loginCode;const session=await login(p);assert.equal(session.status,200);
  database=db();database.prepare('UPDATE player_sessions SET expires_at=? WHERE player_id=?').run(Date.now()-1,p.profile.id);database.close();
  assert.equal((await api('/api/profile','GET',undefined,session.data.token)).status,401);assert.equal((await api('/api/profile','GET',undefined,p.token)).status,200);
});
