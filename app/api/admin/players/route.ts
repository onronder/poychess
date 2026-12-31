import { env } from 'cloudflare:workers';
import { authenticatedPlayer, settlePendingRatings, tokenHash } from '@/lib/players-server';
import { consumeLimit, networkLimit, validCode, verifyCode } from '@/lib/account-auth';
import { deletePlayer } from '@/lib/delete-player';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...(status===429?{'Retry-After':'900'}:{})}});
const denied=()=>json({error:'Bu işlem için yönetici yetkisi gerekli.'},403);
export async function GET(request:Request){
  try{
    if(!env.DB||!env.POYCHESS_ADMIN_ID)return denied();
    const actor=await authenticatedPlayer(env.DB,request);
    if(!actor||actor.id!==env.POYCHESS_ADMIN_ID)return denied();
    const url=new URL(request.url),search=(url.searchParams.get('q')||'').trim(),offset=Number(url.searchParams.get('offset')||0);
    if(search.length>24||!Number.isSafeInteger(offset)||offset<0||offset>100000)return json({error:'Geçersiz istek.'},400);
    const query='%'+search.replace(/[\\%_]/g,'\\$&')+'%';
    const [list,count]=await env.DB.batch([
      env.DB.prepare("SELECT id,display_name AS name,country,rating,games FROM players WHERE display_name LIKE ? ESCAPE '\\' ORDER BY created_at DESC,id LIMIT 25 OFFSET ?").bind(query,offset),
      env.DB.prepare("SELECT COUNT(*) AS total FROM players WHERE display_name LIKE ? ESCAPE '\\'").bind(query),
    ]);
    return json({players:list.results,total:(count.results[0] as {total:number}).total,offset});
  }catch{return json({error:'Bağlantı kurulamadı. Tekrar dene.'},503);}
}
export async function DELETE(request:Request){
  try{
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return denied();
    if(!env.DB||!env.POYCHESS_ADMIN_ID)return denied();
    const actor=await authenticatedPlayer(env.DB,request);
    if(!actor||actor.id!==env.POYCHESS_ADMIN_ID)return denied();
    const raw=await request.text();if(raw.length>1024)return json({error:'İstek çok büyük.'},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    if(body?.confirm!==true||typeof body?.playerId!=='string'||!body.playerId||body.playerId.length>100)return json({error:'Hesap silme onayı gerekli.'},400);
    if(body.playerId===actor.id)return denied();
    if(!validCode(body.currentCode))return json({error:'Giriş kodu tam 6 rakam olmalı.'},400);
    if(!await networkLimit(env.DB,request,'admin-delete',100)||!await consumeLimit(env.DB,'admin-delete:'+actor.id,6))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
    if(!await verifyCode(actor,body.currentCode,env.POYCHESS_CODE_KEY))return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
    await env.DB.prepare('DELETE FROM auth_limits WHERE key=?').bind('admin-delete:'+actor.id).run();
    if(!await env.DB.prepare('SELECT id FROM players WHERE id=?').bind(body.playerId).first())return json({error:'Oyuncu profili bulunamadı.'},404);
    if(!await deletePlayer(env.DB,body.playerId,actor.id))return json({error:'Maç sonuçların işleniyor. Birazdan tekrar dene.'},409);
    return json({deleted:true,playerId:body.playerId});
  }catch{return json({error:'Hesap silinemedi. Tekrar dene.'},503);}
}

export async function PATCH(request:Request){
  try{
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return denied();
    const db=env.DB,actor=db&&await authenticatedPlayer(db,request);
    if(!db||!env.POYCHESS_ADMIN_ID||actor?.id!==env.POYCHESS_ADMIN_ID)return denied();
    const raw=await request.text();if(raw.length>1024)return json({error:'İstek çok büyük.'},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    if(body?.confirm!==true||!['ban','unban'].includes(body.action)||typeof body.playerId!=='string'||body.playerId.length>100)return json({error:'Geçersiz istek.'},400);
    if(body.playerId===actor.id)return denied();
    if(!validCode(body.currentCode))return json({error:'Giriş kodu tam 6 rakam olmalı.'},400);
    if(!await networkLimit(db,request,'admin-ban',100)||!await consumeLimit(db,'admin-ban:'+actor.id,6))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
    if(!await verifyCode(actor,body.currentCode,env.POYCHESS_CODE_KEY))return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
    await db.prepare('DELETE FROM auth_limits WHERE key=?').bind('admin-ban:'+actor.id).run();
    const reason=typeof body.reason==='string'?body.reason.trim():'';
    if(reason.length>200||/[\u0000-\u001f\u007f<>]/.test(reason))return json({error:'Ban nedeni en fazla 200 karakter olmalı.'},400);
    if(body.action==='ban'&&!reason)return json({error:'Ban nedenini yaz.'},400);
    const target=await db.prepare('SELECT id,banned_at FROM players WHERE id=?').bind(body.playerId).first<{id:string;banned_at:number|null}>();
    if(!target)return json({error:'Oyuncu profili bulunamadı.'},404);
    const banning=body.action==='ban',now=Date.now();
    if(banning)await settlePendingRatings(db,target.id);
    // All writes commit together; no account or completed rating is deleted.
    const statements=[db.prepare('UPDATE players SET banned_at=?,ban_reason=?,activity_playing=0,activity_at=NULL WHERE id=?').bind(banning?now:null,banning?reason:null,target.id)];
    if(banning)statements.push(
      db.prepare('DELETE FROM player_sessions WHERE player_id=?').bind(target.id),
      db.prepare('UPDATE players SET token_hash=? WHERE id=?').bind(await tokenHash(crypto.randomUUID()),target.id),
      db.prepare(`UPDATE rooms SET status='finished',result='Oda kapatıldı.',rated=0,draw_offer=NULL,takeback_offer=NULL,
        white_token=CASE WHEN white_player_id=? THEN ? ELSE white_token END,
        black_token=CASE WHEN black_player_id=? THEN ? ELSE black_token END,version=version+1
        WHERE status IN ('waiting','active') AND (white_player_id=? OR black_player_id=?)`)
        .bind(target.id,crypto.randomUUID(),target.id,crypto.randomUUID(),target.id,target.id),
    );
    statements.push(db.prepare('INSERT INTO admin_actions(id,actor_id,target_id,action,created_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM players WHERE id=?)').bind(crypto.randomUUID(),actor.id,target.id,body.action,now,target.id));
    const results=await db.batch(statements);
    if(!results[0].meta.changes)return json({error:'Oyuncu profili bulunamadı.'},404);
    return json({updated:true,banned:banning,playerId:target.id});
  }catch{return json({error:'Ban işlemi tamamlanamadı. Tekrar dene.'},503);}
}
