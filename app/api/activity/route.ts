import { env } from 'cloudflare:workers';
import { authenticatedPlayer } from '@/lib/players-server';
export async function POST(request:Request){
  const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  try{
    if(request.headers.get('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Geçersiz istek.'},403);
    const db=env.DB,player=db&&await authenticatedPlayer(db,request);if(!db||!player)return json({error:'Oturumun sona erdi. Yeniden giriş yap.'},401);
    const raw=await request.text();if(raw.length>100)return json({error:'İstek çok büyük.'},413);
    let body;try{body=JSON.parse(raw);}catch{return json({error:'Geçersiz istek.'},400);}
    if(typeof body?.playing!=='boolean')return json({error:'Geçersiz istek.'},400);
    const now=Date.now();
    // Server elapsed time only. A gap over 45 seconds accrues nothing; all devices
    // share one timestamp so simultaneous tabs cannot multiply total playtime.
    await db.prepare(`UPDATE players SET play_ms=play_ms+CASE WHEN activity_playing=1 AND activity_at IS NOT NULL AND ?-activity_at BETWEEN 0 AND 45000 THEN ?-activity_at ELSE 0 END,
      activity_at=?,activity_playing=?,tracking_since=COALESCE(tracking_since,?) WHERE id=? AND banned_at IS NULL`)
      .bind(now,now,now,body.playing?1:0,now,player.id).run();
    return json({ok:true});
  }catch{return json({error:'Süre kaydedilemedi.'},503);}
}
