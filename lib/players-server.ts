import type { Profile, Language } from './profile';
import { eloChange, resultScore } from './ratings';
export type PlayerRow = {id:string;banned_at:number|null;ban_reason:string|null;play_ms:number;activity_at:number|null;activity_playing:number;tracking_since:number|null;token_hash:string;display_name:string;surname:string;login_key:string|null;code_digest:string|null;password_hash:string|null;country:string;language:Language;rating:number;games:number;wins:number;draws:number;losses:number;rating_version:number;created_at:number};
export const tokenHash=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(b=>b.toString(16).padStart(2,'0')).join('');
// This is the owner's profile view. Public standings use a separate allowlist.
export const publicPlayer=(p:PlayerRow,adminId?:string):Profile=>({admin:adminId&&p.id===adminId?1:0,playMs:p.play_ms,trackingSince:p.tracking_since,isAdmin:!!adminId&&p.id===adminId,id:p.id,displayName:p.display_name,surname:p.surname,hasLoginCode:!!p.password_hash,country:p.country,language:p.language,rating:p.rating,games:p.games,wins:p.wins,draws:p.draws,losses:p.losses});
export async function authenticatedPlayer(db:D1Database, request:Request) {
  const token=request.headers.get('X-Profile-Token');
  if(!token||token.length>100)return null;
  const hash=await tokenHash(token);
  return db.prepare('SELECT * FROM players WHERE banned_at IS NULL AND (token_hash=? OR id IN (SELECT player_id FROM player_sessions WHERE token_hash=? AND expires_at>?))').bind(hash,hash,Date.now()).first<PlayerRow>();
}
export type RatedRoom={code:string;status:string;result:string|null;rated:number;white_player_id:string|null;black_player_id:string|null;white_queen_jumps:number;black_queen_jumps:number;white_hint_count:number;black_hint_count:number;moves:string};
export type RatingResult={white_before:number;black_before:number;white_after:number;black_after:number};
export async function settleRating(db:D1Database,room:RatedRoom) {
  const score=resultScore(room.result);
  if(room.status!=='finished'||!room.rated||score===null||!room.white_player_id||!room.black_player_id||room.white_player_id===room.black_player_id||room.white_hint_count||room.black_hint_count||room.white_queen_jumps||room.black_queen_jumps)return;
  if(JSON.parse(room.moves).some((m:{queenJumps?:{w:number;b:number}})=>m.queenJumps&&(m.queenJumps.w||m.queenJumps.b)))return;
  for(let attempt=0;attempt<5;attempt++) {
    if(await db.prepare('SELECT room_code FROM rating_results WHERE room_code=?').bind(room.code).first())return;
    const [white,black]=await Promise.all([db.prepare('SELECT * FROM players WHERE id=?').bind(room.white_player_id).first<PlayerRow>(),db.prepare('SELECT * FROM players WHERE id=?').bind(room.black_player_id).first<PlayerRow>()]);
    if(!white||!black)return;
    const whiteChange=eloChange(score), blackChange=eloChange(1-score), id=crypto.randomUUID();
    // D1 batch is atomic. Both rating versions must match the snapshot. The unique
    // room ledger + settlement ID makes polling, retries and concurrent games safe.
    const result=await db.batch([
      db.prepare(`INSERT OR IGNORE INTO rating_results (room_code,settlement_id,white_id,black_id,white_before,black_before,white_after,black_after,score,created_at)
        SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM players WHERE id=? AND rating_version=?) AND EXISTS(SELECT 1 FROM players WHERE id=? AND rating_version=?)`)
        .bind(room.code,id,white.id,black.id,white.rating,black.rating,white.rating+whiteChange,black.rating+blackChange,score*2,Date.now(),white.id,white.rating_version,black.id,black.rating_version),
      db.prepare(`UPDATE players SET rating=?,games=games+1,wins=wins+?,draws=draws+?,losses=losses+?,rating_version=rating_version+1 WHERE id=? AND EXISTS(SELECT 1 FROM rating_results WHERE room_code=? AND settlement_id=?)`)
        .bind(white.rating+whiteChange,score===1?1:0,score===.5?1:0,score===0?1:0,white.id,room.code,id),
      db.prepare(`UPDATE players SET rating=?,games=games+1,wins=wins+?,draws=draws+?,losses=losses+?,rating_version=rating_version+1 WHERE id=? AND EXISTS(SELECT 1 FROM rating_results WHERE room_code=? AND settlement_id=?)`)
        .bind(black.rating+blackChange,score===0?1:0,score===.5?1:0,score===1?1:0,black.id,room.code,id),
    ]);
    if(result[0].meta.changes)return;
  }
}
// Reconcile abandoned clocks on the next profile/standings request, even after
// the room's join window has expired. No client clock or reported score is used.
export async function settlePendingRatings(db:D1Database,playerId?:string) {
  type Pending=RatedRoom&{white_ms:number;black_ms:number;updated_at:number;version:number};
  const now=Date.now();
  const rows=await db.prepare(`SELECT r.* FROM rooms r WHERE r.rated=1 AND r.black_player_id IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM rating_results rr WHERE rr.room_code=r.code)
    AND (r.status='finished' OR (r.status='active' AND r.updated_at+CASE WHEN json_array_length(r.moves)%2=0 THEN r.white_ms ELSE r.black_ms END<=?))
    ${playerId?'AND (r.white_player_id=? OR r.black_player_id=?)':''} ORDER BY r.updated_at LIMIT 20`)
    .bind(now,...(playerId?[playerId,playerId]:[])).all<Pending>();
  for(const room of rows.results) {
    if(room.status==='active') {
      const whiteTurn=JSON.parse(room.moves).length%2===0;
      const result=whiteTurn?'Siyah süre ile kazandı.':'Beyaz süre ile kazandı.';
      const update=await db.prepare('UPDATE rooms SET status=?,result=?,white_ms=?,black_ms=?,version=version+1 WHERE code=? AND version=? AND status=?')
        .bind('finished',result,whiteTurn?0:room.white_ms,whiteTurn?room.black_ms:0,room.code,room.version,'active').run();
      if(!update.meta.changes)continue;
      room.status='finished';room.result=result;
    }
    await settleRating(db,room);
  }
}
