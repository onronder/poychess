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
