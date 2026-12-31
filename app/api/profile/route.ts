import { env } from 'cloudflare:workers';
import { INITIAL_RATING } from '@/lib/ratings';
import { validateProfile } from '@/lib/profile';
import { authenticatedPlayer, publicPlayer, tokenHash, settlePendingRatings, type PlayerRow } from '@/lib/players-server';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request) {
  try {
    if(!env.DB)throw new Error('DB unavailable');
    let player=await authenticatedPlayer(env.DB,request);
    if(player){await settlePendingRatings(env.DB,player.id);player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();}
    return player?json({profile:publicPlayer(player)}):json({error:'Oyuncu profili bulunamadı.'},401);
  }catch{return json({error:'Profil yüklenemedi. Tekrar dene.'},503);}
}
export async function POST(request:Request) {
  try {
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Geçersiz istek kaynağı.'},403);
    if(!env.DB)throw new Error('DB unavailable');
    const raw=await request.text();if(raw.length>1024)return json({error:'İstek çok büyük.'},413);
    let parsed;try{parsed=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    const values=validateProfile(parsed);
    if(!values)return json({error:'2–24 karakterlik bir ad, ülke ve dil seç.'},400);
    const token=request.headers.get('X-Profile-Token');
    const existing=await authenticatedPlayer(env.DB,request);
    if(token&&!existing)return json({error:'Oyuncu profili bulunamadı.'},401);
    if(existing) {
      await env.DB.prepare('UPDATE players SET display_name=?,country=?,language=? WHERE id=?').bind(values.displayName,values.country,values.language,existing.id).run();
      const current=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(existing.id).first<PlayerRow>();
      return json({profile:publicPlayer(current!)});
    }
    const newToken=crypto.randomUUID(),id=crypto.randomUUID();
    await env.DB.prepare('INSERT INTO players (id,token_hash,display_name,country,language,created_at,rating) VALUES (?,?,?,?,?,?,?)').bind(id,await tokenHash(newToken),values.displayName,values.country,values.language,Date.now(),INITIAL_RATING).run();
    const player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(id).first<PlayerRow>();
    return json({profile:publicPlayer(player!),token:newToken},201);
  }catch{return json({error:'Profil kaydedilemedi. Tekrar dene.'},503);}
}

export async function DELETE(request:Request) {
  try {
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Geçersiz istek kaynağı.'},403);
    if(!env.DB)throw new Error('DB unavailable');
    const player=await authenticatedPlayer(env.DB,request);
    if(!player)return json({error:'Oyuncu profili bulunamadı.'},401);
    const raw=await request.text();
    if(raw.length>1024)return json({error:'İstek çok büyük.'},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    if(body?.confirm!==true)return json({error:'Hesap silme onayı gerekli.'},400);
    await settlePendingRatings(env.DB,player.id);
    // Each statement has the same guard inside one atomic batch. A concurrent
    // join or unfinished rating settlement must not let deletion erase a result.
    const canDelete=`NOT EXISTS (SELECT 1 FROM rooms pending WHERE
      (pending.white_player_id=? OR pending.black_player_id=?) AND
      (pending.status='active' OR (pending.status='finished' AND pending.rated=1
        AND pending.black_player_id IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM rating_results rr WHERE rr.room_code=pending.code))))`;
    const id=player.id;
    const deleted=await env.DB.batch([
      env.DB.prepare(`UPDATE rooms SET rated=0 WHERE (white_player_id=? OR black_player_id=?) AND ${canDelete}`).bind(id,id,id,id),
      env.DB.prepare(`DELETE FROM rating_results WHERE (white_id=? OR black_id=?) AND ${canDelete}`).bind(id,id,id,id),
      env.DB.prepare(`UPDATE rooms SET
        white_name=CASE WHEN white_player_id=? THEN 'Silinmiş oyuncu' ELSE white_name END,
        black_name=CASE WHEN black_player_id=? THEN 'Silinmiş oyuncu' ELSE black_name END,
        white_token=CASE WHEN white_player_id=? THEN ? ELSE white_token END,
        black_token=CASE WHEN black_player_id=? THEN ? ELSE black_token END,
        white_player_id=CASE WHEN white_player_id=? THEN NULL ELSE white_player_id END,
        black_player_id=CASE WHEN black_player_id=? THEN NULL ELSE black_player_id END,
        result=CASE WHEN status='waiting' THEN 'Oda kapatıldı.' ELSE result END,
        status=CASE WHEN status='waiting' THEN 'finished' ELSE status END,
        draw_offer=NULL,takeback_offer=NULL,version=version+1
        WHERE (white_player_id=? OR black_player_id=?) AND ${canDelete}`)
        .bind(id,id,id,crypto.randomUUID(),id,crypto.randomUUID(),id,id,id,id,id,id),
      env.DB.prepare(`DELETE FROM players WHERE id=? AND ${canDelete}`).bind(id,id,id),
    ]);
    if(!deleted[3].meta.changes){
      const active=await env.DB.prepare("SELECT code FROM rooms WHERE (white_player_id=? OR black_player_id=?) AND status='active' LIMIT 1").bind(id,id).first();
      return json({error:active?'Önce devam eden çevrim içi maçını bitir veya terk et.':'Maç sonuçların işleniyor. Birazdan tekrar dene.'},409);
    }
    return json({deleted:true});
  }catch{return json({error:'Hesap silinemedi. Tekrar dene.'},503);}
}
