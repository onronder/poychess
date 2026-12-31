import { env } from 'cloudflare:workers';
import { replay, gameResult, timeControls, type PlayedMove } from '@/lib/chess';
import { authenticatedPlayer, settleRating, type PlayerRow, type RatingResult } from '@/lib/players-server';
type Room = { white_player_id:string|null;black_player_id:string|null;rated:number;code:string; white_token:string; black_token:string|null; white_name:string; black_name:string|null; moves:string; status:string; result:string|null; white_ms:number; black_ms:number; increment:number; updated_at:number; expires_at:number; version:number; draw_offer:string|null; white_hint_count:number; black_hint_count:number; white_hint_at:number; black_hint_at:number; takeback_offer:string|null;white_queen_jumps:number;black_queen_jumps:number };
const limits=(room:Room)=>({w:room.white_queen_jumps,b:room.black_queen_jumps});
const roomGame=(room:Room)=>replay(JSON.parse(room.moves),undefined,limits(room));
const json = (data:unknown, status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const hash = async (value:string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(b=>b.toString(16).padStart(2,'0')).join('');
async function view(room:Room, role:string) {
  const [white,black,ratingResult]=await Promise.all([
    room.white_player_id?env.DB!.prepare('SELECT * FROM players WHERE id=?').bind(room.white_player_id).first<PlayerRow>():null,
    room.black_player_id?env.DB!.prepare('SELECT * FROM players WHERE id=?').bind(room.black_player_id).first<PlayerRow>():null,
    env.DB!.prepare('SELECT white_before,black_before,white_after,black_after FROM rating_results WHERE room_code=?').bind(room.code).first<RatingResult>(),
  ]);
  const game = roomGame(room);
  return {rated:!!room.rated,whiteRating:white?.rating??null,blackRating:black?.rating??null,whiteCountry:white?.country??null,blackCountry:black?.country??null,ratingResult,code:room.code,whiteName:room.white_name,blackName:room.black_name,moves:JSON.parse(room.moves),status:room.status,result:room.result,whiteMs:room.white_ms,blackMs:room.black_ms,increment:room.increment,updatedAt:room.updated_at,serverNow:Date.now(),version:room.version,drawOffer:room.draw_offer,takebackOffer:room.takeback_offer,queenJumps:limits(room),role,turn:game.turn(),hintCount:role==='w'?room.white_hint_count:room.black_hint_count,hintAt:role==='w'?room.white_hint_at:room.black_hint_at};
}
async function load(code:string):Promise<Room|null> {
  if (!env.DB) throw new Error('DB unavailable');
  const room = await env.DB.prepare('SELECT * FROM rooms WHERE code = ?').bind(code).first<Room>();
  if (!room || room.expires_at < Date.now()) return null;
  if (room.status === 'active') {
    const game = roomGame(room);
    const clock = game.turn() === 'w' ? room.white_ms : room.black_ms;
    if (Date.now() - room.updated_at >= clock) {
      const result = `${game.turn() === 'w' ? 'Siyah' : 'Beyaz'} süre ile kazandı.`;
      const expiredWhite=game.turn()==='w'?0:room.white_ms;
      const expiredBlack=game.turn()==='b'?0:room.black_ms;
      const update = await env.DB.prepare('UPDATE rooms SET status = ?, result = ?, white_ms = ?, black_ms = ?, version = version + 1 WHERE code = ? AND version = ?').bind('finished',result,expiredWhite,expiredBlack,code,room.version).run();
      if (update.meta.changes) {room.status='finished';room.result=result;room.white_ms=expiredWhite;room.black_ms=expiredBlack;room.version++;}
      else return load(code);
    }
  }
  await settleRating(env.DB,room);
  return room;
}
export async function GET(request:Request) {
  try {
    const code = new URL(request.url).searchParams.get('code')?.toUpperCase() || '';
    if (!/^[A-Z2-9]{6}$/.test(code)) return json({error:'Geçerli bir 6 karakterli oda kodu gir.'},400);
    const room = await load(code);
    if (!room) return json({error:'Oda bulunamadı veya süresi doldu.'},404);
    const token = await hash(request.headers.get('X-Player-Token') || '');
    const role = token===room.white_token ? 'w' : token===room.black_token ? 'b' : null;
    if (!role) return json({error:'Bu odaya önce katılmalısın.'},403);
    return json(await view(room,role));
  } catch {return json({error:'Odaya ulaşılamıyor. Birazdan tekrar dene.'},503);}
}
export async function POST(request:Request) {
  try {
    const origin = request.headers.get('Origin');
    if (origin && origin !== new URL(request.url).origin) return json({error:'Geçersiz istek kaynağı.'},403);
    if (!env.DB) throw new Error('DB unavailable');
    const raw = await request.text();
    if (raw.length > 2048) return json({error:'İstek çok büyük.'},413);
    let body;
    try {body=JSON.parse(raw);} catch {return json({error:'Geçersiz istek.'},400);}
    if (!body || typeof body !== 'object') return json({error:'Geçersiz istek.'},400);
    const now = Date.now();
    if (body.action === 'create') {
      const profile=await authenticatedPlayer(env.DB,request);
      if(!profile)return json({error:'Önce oyuncu profilini tamamla.'},401);
      const control = timeControls.find(t=>t.label===body.control) || timeControls[2];
      const token=crypto.randomUUID(); const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      for(let attempt=0;attempt<5;attempt++) {
        const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('');
        const inserted=await env.DB.prepare('INSERT OR IGNORE INTO rooms (code,white_token,white_name,white_ms,black_ms,increment,updated_at,expires_at,white_player_id,rated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM players WHERE id=? AND banned_at IS NULL)').bind(code,await hash(token),profile.display_name,control.minutes*60000,control.minutes*60000,control.increment*1000,now,now+86400000,profile.id,1,profile.id).run();
        if(inserted.meta.changes) return json({...await view((await load(code))!,'w'),token},201);
      }
      return json({error:'Oda oluşturulamadı. Tekrar dene.'},503);
    }
    const code=typeof body.code==='string' ? body.code.toUpperCase() : '';
    if(!/^[A-Z2-9]{6}$/.test(code)) return json({error:'Geçerli bir 6 karakterli oda kodu gir.'},400);
    const room=await load(code);
    if(!room) return json({error:'Oda bulunamadı veya 24 saatlik süresi doldu.'},404);
    const tokenHash=await hash(request.headers.get('X-Player-Token') || '');
    const role=tokenHash===room.white_token ? 'w' : tokenHash===room.black_token ? 'b' : null;
    if(body.action==='join') {
      if(role) return json(await view(room,role));
      if(room.status!=='waiting') return json({error:'Bu oda dolu veya oyun sona erdi.'},409);
      const profile=await authenticatedPlayer(env.DB,request);
      if(!profile)return json({error:'Önce oyuncu profilini tamamla.'},401);
      if(profile.id===room.white_player_id)return json({error:'Kendi odana rakip olarak katılamazsın.'},409);
      const token=crypto.randomUUID();
      const updated=await env.DB.prepare('UPDATE rooms SET black_token=?,black_name=?,black_player_id=?,status=?,updated_at=?,version=version+1 WHERE code=? AND version=? AND status=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND banned_at IS NULL)').bind(await hash(token),profile.display_name,profile.id,'active',now,code,room.version,'waiting',profile.id).run();
      if(!updated.meta.changes) return json({error:'Bu odaya başka bir oyuncu katıldı.'},409);
      return json({...await view((await load(code))!,'b'),token});
    }
    if(!role) return json({error:'Bu oyun için yetkin yok.'},403);
    if(body.action==='queen-jumps'||body.action==='hint')return json({error:'Gizli özellikler kaldırıldı.'},410);
    if(room.status!=='active') return json({error:room.status==='waiting'?'Arkadaşının katılması bekleniyor.':'Oyun sona erdi.'},409);
    if(body.version!==room.version) return json({error:'Oyun güncellendi. Hamleni tekrar dene.'},409);
    let moves:PlayedMove[]=JSON.parse(room.moves); const game=roomGame(room);
    let result=room.result, status=room.status, draw=room.draw_offer;
    let takeback=room.takeback_offer;
    let queenJumps=limits(room);
    let white=room.white_ms,black=room.black_ms,updatedAt=room.updated_at;
    if(body.action==='move') {
      if(game.turn()!==role) return json({error:'Şu anda rakibinin sırası.'},409);
      try {
        const move=game.move({from:body.from,to:body.to,promotion:body.promotion||'q'});
        moves=[...moves,{from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{}),queenJumps:limits(room)}];
      } catch {return json({error:'Bu hamle geçerli değil.'},400);}
      const elapsed=now-room.updated_at;
      if(role==='w') white=Math.max(0,white-elapsed)+room.increment; else black=Math.max(0,black-elapsed)+room.increment;
      updatedAt=now; result=gameResult(game); if(result) status='finished';
      if(draw && draw!==role) draw=null;
      takeback=null;
    } else if(body.action==='takeback') {
      if(!moves.length)return json({error:'Geri alınacak hamle yok.'},409);
      if(takeback===role)return json({error:'Rakibinin onayı bekleniyor.'},409);
      if(takeback) {
        // Approval from the other player removes exactly one ply. Spent time is not refunded.
        const elapsed=Math.max(0,now-room.updated_at);
        if(game.turn()==='w')white=Math.max(0,white-elapsed);else black=Math.max(0,black-elapsed);
        const mover=game.turn()==='w'?'b':'w';
        if(mover==='w')white=Math.max(0,white-room.increment);else black=Math.max(0,black-room.increment);
        queenJumps=moves.at(-1)?.queenJumps||{w:0,b:0};
        moves=moves.slice(0,-1);updatedAt=now;takeback=null;draw=null;
      } else takeback=role;
    } else if(body.action==='takeback-decline') {
      if(!takeback)return json({error:'Bekleyen geri alma isteği yok.'},409);
      takeback=null;
    } else if(body.action==='resign') {
      status='finished';result=`${role==='w'?'Siyah':'Beyaz'} kazandı. Rakibi terk etti.`;
    } else if(body.action==='draw') {
      if(draw && draw!==role){status='finished';result='Anlaşmalı beraberlik.';draw=null;} else draw=role;
    } else return json({error:'Geçersiz işlem.'},400);
    if(status==='finished'&&body.action!=='move'){
      const elapsed=Math.max(0,now-room.updated_at);
      if(game.turn()==='w')white=Math.max(0,white-elapsed);else black=Math.max(0,black-elapsed);
      updatedAt=now;
    }
    const updated=await env.DB.prepare('UPDATE rooms SET moves=?,white_ms=?,black_ms=?,updated_at=?,status=?,result=?,draw_offer=?,takeback_offer=?,white_queen_jumps=?,black_queen_jumps=?,version=version+1 WHERE code=? AND version=?').bind(JSON.stringify(moves),white,black,updatedAt,status,result,draw,takeback,queenJumps.w,queenJumps.b,code,room.version).run();
    if(!updated.meta.changes) return json({error:'Oyun güncellendi. Lütfen tekrar dene.'},409);
    return json(await view((await load(code))!,role));
  } catch {return json({error:'Sunucuya ulaşılamıyor. Lütfen tekrar dene.'},503);}
}
