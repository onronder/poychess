import { env } from 'cloudflare:workers';
import { authenticatedPlayer } from '@/lib/players-server';
export async function GET(request:Request){
  const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  try{
    const db=env.DB,actor=db&&await authenticatedPlayer(db,request);
    if(!db||!env.POYCHESS_ADMIN_ID||actor?.id!==env.POYCHESS_ADMIN_ID)return json({error:'Bu işlem için yönetici yetkisi gerekli.'},403);
    const url=new URL(request.url),q=(url.searchParams.get('q')||'').trim(),status=url.searchParams.get('status')||'all',offset=Number(url.searchParams.get('offset')||0);
    if(q.length>64||!['all','active','banned'].includes(status)||!Number.isSafeInteger(offset)||offset<0||offset>100000)return json({error:'Geçersiz istek.'},400);
    const query='%'+q.replace(/[\\%_]/g,'\\$&')+'%',where=`(display_name LIKE ? ESCAPE '\\' OR surname LIKE ? ESCAPE '\\')${status==='all'?'':status==='banned'?' AND banned_at IS NOT NULL':' AND banned_at IS NULL'}`;
    const [list,count,stats]=await db.batch([
      db.prepare(`SELECT id,display_name AS name,surname,country,rating,games,wins,draws,losses,created_at AS createdAt,
        banned_at AS bannedAt,ban_reason AS banReason,play_ms AS playMs,activity_at AS lastSeen,tracking_since AS trackingSince
        FROM players WHERE ${where} ORDER BY created_at DESC,id LIMIT 25 OFFSET ?`).bind(query,query,offset),
      db.prepare(`SELECT COUNT(*) AS total FROM players WHERE ${where}`).bind(query,query),
      db.prepare('SELECT COUNT(*) AS players,COALESCE(SUM(banned_at IS NOT NULL),0) AS banned,COALESCE(SUM(play_ms),0) AS playMs FROM players'),
    ]);
    return json({players:list.results,total:(count.results[0] as {total:number}).total,stats:stats.results[0],offset});
  }catch{return json({error:'Oyuncular yüklenemedi. Tekrar dene.'},503);}
}
