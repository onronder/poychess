import { env } from 'cloudflare:workers';
import { countries } from '@/lib/profile';
import { authenticatedPlayer, settlePendingRatings, type PlayerRow } from '@/lib/players-server';
const entry=(p:PlayerRow&{rank:number})=>({id:p.id,name:p.display_name,country:p.country,rating:p.rating,games:p.games,wins:p.wins,draws:p.draws,losses:p.losses,rank:p.rank});
export async function GET(request:Request) {
  const headers={'Cache-Control':'no-store'};
  try {
    if(!env.DB)throw new Error('DB unavailable');
    const country=new URL(request.url).searchParams.get('country')||'';
    if(country&&!countries.includes(country))return Response.json({error:'Geçersiz ülke.'},{status:400,headers});
    await settlePendingRatings(env.DB);
    const query=`SELECT *,ROW_NUMBER() OVER (ORDER BY rating DESC,wins DESC,games ASC,id ASC) AS rank FROM players WHERE games>0${country?' AND country=?':''}`;
    const rows=await env.DB.prepare(`SELECT * FROM (${query}) LIMIT 50`).bind(...(country?[country]:[])).all<PlayerRow&{rank:number}>();
    const me=await authenticatedPlayer(env.DB,request);
    const mine=me?await env.DB.prepare(`SELECT * FROM (${query}) WHERE id=?`).bind(...(country?[country]:[]),me.id).first<PlayerRow&{rank:number}>():null;
    return Response.json({players:rows.results.map(entry),me:mine?entry(mine):null},{headers});
  }catch{return Response.json({error:'Liderlik tablosu yüklenemedi. Tekrar dene.'},{status:503,headers});}
}
