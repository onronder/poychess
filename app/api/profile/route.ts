import { env } from 'cloudflare:workers';
import { deletePlayer } from '@/lib/delete-player';
import { cleanSurname, loginKey, createCode, verifyCode, validCode, consumeLimit, networkLimit } from '@/lib/account-auth';
import { INITIAL_RATING } from '@/lib/ratings';
import { validateProfile } from '@/lib/profile';
import { authenticatedPlayer, publicPlayer, tokenHash, settlePendingRatings, type PlayerRow } from '@/lib/players-server';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request:Request) {
  try {
    if(!env.DB)throw new Error('DB unavailable');
    let player=await authenticatedPlayer(env.DB,request);
    if(player){await settlePendingRatings(env.DB,player.id);player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();}
    return player?json({profile:publicPlayer(player,env.POYCHESS_ADMIN_ID)}):json({error:'Oyuncu profili bulunamadı.'},401);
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
    const surname=cleanSurname(parsed.surname??existing?.surname??'');
    if(surname===null)return json({error:'Soyadını en fazla 40 karakter olarak gir.'},400);
    const key=loginKey(values.displayName,surname);
    if(existing?.password_hash&&(key!==existing.login_key||values.country!==existing.country)){
      if(!validCode(parsed.currentCode))return json({error:'Profil bilgilerini değiştirmek için mevcut giriş kodunu gir.'},400);
      if(!await networkLimit(env.DB,request,'login',100)||!await consumeLimit(env.DB,'account:'+existing.id,6))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
      if(!await verifyCode(existing,parsed.currentCode,env.POYCHESS_CODE_KEY))return json({error:'Bilgilerin veya giriş kodun yanlış.'},401);
      await env.DB.prepare('DELETE FROM auth_limits WHERE key=?').bind('account:'+existing.id).run();
    }
    if(await env.DB.prepare('SELECT id FROM players WHERE login_key=? AND country=? AND id<>?').bind(key,values.country,existing?.id||'').first())return json({error:'Bu bilgilerle bir hesap var. 6 haneli kodunla giriş yap.'},409);
    if(existing){
      const code=existing.password_hash?null:await createCode(env.DB,env.POYCHESS_CODE_KEY);
      await env.DB.prepare('UPDATE players SET display_name=?,surname=?,country=?,language=?,login_key=?,code_digest=COALESCE(?,code_digest),password_hash=COALESCE(?,password_hash) WHERE id=?')
        .bind(values.displayName,surname,values.country,values.language,key,code?.digest??null,code?.hash??null,existing.id).run();
      const current=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(existing.id).first<PlayerRow>();
      if(!current)return json({error:'Oyuncu profili bulunamadı.'},401);
      return json({profile:publicPlayer(current,env.POYCHESS_ADMIN_ID),...(code?{loginCode:code.code}:{})});
    }
    if(!await networkLimit(env.DB,request,'create',300))return json({error:'Çok fazla deneme yaptın. 15 dakika sonra tekrar dene.'},429);
    const newToken=crypto.randomUUID(),id=crypto.randomUUID();
    for(let attempt=0;attempt<5;attempt++){
      const code=await createCode(env.DB,env.POYCHESS_CODE_KEY);
      try{
        await env.DB.prepare('INSERT INTO players (id,token_hash,display_name,surname,country,language,created_at,rating,login_key,code_digest,password_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
          .bind(id,await tokenHash(newToken),values.displayName,surname,values.country,values.language,Date.now(),INITIAL_RATING,key,code.digest,code.hash).run();
        const player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(id).first<PlayerRow>();
        return json({profile:publicPlayer(player!,env.POYCHESS_ADMIN_ID),token:newToken,loginCode:code.code},201);
      }catch(error){if(String(error).includes('code_digest'))continue;throw error;}
    }
    throw new Error('Code allocation unavailable');
  }catch(error){return json({error:String(error).includes('login_key')?'Bu bilgilerle bir hesap var. 6 haneli kodunla giriş yap.':'Profil kaydedilemedi. Tekrar dene.'},String(error).includes('login_key')?409:503);}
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
    const id=player.id;
    const deleted=await deletePlayer(env.DB,id);
    if(!deleted){
      const active=await env.DB.prepare("SELECT code FROM rooms WHERE (white_player_id=? OR black_player_id=?) AND status='active' LIMIT 1").bind(id,id).first();
      return json({error:active?'Önce devam eden çevrim içi maçını bitir veya terk et.':'Maç sonuçların işleniyor. Birazdan tekrar dene.'},409);
    }
    return json({deleted:true});
  }catch{return json({error:'Hesap silinemedi. Tekrar dene.'},503);}
}
