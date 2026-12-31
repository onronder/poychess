import { env } from 'cloudflare:workers';
import { validateProfile } from '@/lib/profile';
import { cleanSurname, consumeLimit, createCode, createSession, loginKey, networkLimit, validCode, verifyCode } from '@/lib/account-auth';
import { authenticatedPlayer, publicPlayer, settlePendingRatings, tokenHash, type PlayerRow } from '@/lib/players-server';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...(status===429?{'Retry-After':'900'}:{})}});
export async function POST(request:Request){
  try{
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Geçersiz istek kaynağı.'},403);
    if(!env.DB)throw new Error('DB unavailable');
    const raw=await request.text();if(raw.length>1024)return json({error:'İstek çok büyük.'},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    if(!body||typeof body!=='object')return json({error:'Geçersiz istek.'},400);
    if(body.action==='check-account'){
      const name=validateProfile({displayName:body.displayName,country:body.country,language:'tr'});
      const surname=cleanSurname(body.surname??'');
      if(!name||surname===null)return json({error:'Bilgilerin veya giriş kodun yanlış.'},400);
      if(!await networkLimit(env.DB,request,'account-check',30))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
      const found=await env.DB.prepare('SELECT id FROM players WHERE login_key=? AND country=?').bind(loginKey(name.displayName,surname),name.country).first();
      // Only reveal whether this exact identity exists; never return profile data or a session.
      return json({exists:!!found});
    }
    if(body.action==='login'){
      if(!validCode(body.code))return json({error:'Giriş kodu tam 6 rakam olmalı.'},400);
      const identity=validateProfile({displayName:body.displayName,country:body.country,language:'tr'});
      const surname=cleanSurname(body.surname??'');
      if(!identity||typeof body.displayName!=='string'||body.displayName.length>24||surname===null)return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
      if(!await networkLimit(env.DB,request,'login',100))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
      const key=loginKey(body.displayName,surname);
      const player=await env.DB.prepare('SELECT * FROM players WHERE login_key=? AND country=?').bind(key,identity.country).first<PlayerRow>();
      const bucket=player?'account:'+player.id:'unknown:'+await tokenHash(key+':'+identity.country);
      if(!await consumeLimit(env.DB,bucket,6))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
      if(!await verifyCode(player,body.code,env.POYCHESS_CODE_KEY))return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
      if(player!.banned_at)return json({error:'Hesap banlandı.',banned:true},403);
      await settlePendingRatings(env.DB,player!.id);
      const token=await createSession(env.DB,player!.id);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM auth_limits WHERE key=? OR resets_at<?').bind(bucket,Date.now()-86400000),
        env.DB.prepare('DELETE FROM player_sessions WHERE expires_at<?').bind(Date.now()),
      ]);
      const current=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(player!.id).first<PlayerRow>();
      if(!current)return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
      return json({profile:publicPlayer(current,env.POYCHESS_ADMIN_ID),token});
    }
    const player=await authenticatedPlayer(env.DB,request);
    if(!player)return json({error:'Oturumun sona erdi. Yeniden giriş yap.'},401);
    if(body.action==='logout'){
      const hash=await tokenHash(request.headers.get('X-Profile-Token')!);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM player_sessions WHERE token_hash=? AND player_id=?').bind(hash,player.id),
        env.DB.prepare('UPDATE players SET token_hash=? WHERE id=? AND token_hash=?').bind(await tokenHash(crypto.randomUUID()),player.id,hash),
      ]);
      return json({loggedOut:true});
    }
    if(body.action==='renew-code'){
      if(body.confirm!==true)return json({error:'Geçersiz istek.'},400);
      if(!await consumeLimit(env.DB,'renew:'+player.id,5))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
      const code=await createCode(env.DB,env.POYCHESS_CODE_KEY);
      const updated=await env.DB.prepare('UPDATE players SET code_digest=?,password_hash=?,login_key=? WHERE id=?').bind(code.digest,code.hash,loginKey(player.display_name,player.surname),player.id).run();
      if(!updated.meta.changes)return json({error:'Oturumun sona erdi. Yeniden giriş yap.'},401);
      return json({loginCode:code.code});
    }
    return json({error:'Geçersiz işlem.'},400);
  }catch{return json({error:'Giriş yapılamadı. Tekrar dene.'},503);}
}
