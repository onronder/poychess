import { settlePendingRatings } from './players-server';

// Authorization is the caller's responsibility. All writes share an atomic guard.
export async function deletePlayer(db:D1Database,id:string,adminId?:string){
  await settlePendingRatings(db,id);
  const guard=`NOT EXISTS (SELECT 1 FROM rooms pending WHERE
    (pending.white_player_id=? OR pending.black_player_id=?) AND
    (${adminId?'':'pending.status=\'active\' OR '}(pending.status='finished' AND pending.rated=1
      AND pending.black_player_id IS NOT NULL AND NOT EXISTS
      (SELECT 1 FROM rating_results rr WHERE rr.room_code=pending.code))))
    ${adminId?'AND EXISTS(SELECT 1 FROM players WHERE id=?)':''}`;
  const guardValues=adminId?[id,id,adminId]:[id,id];
  const guarded=(sql:string,...values:(string|number)[])=>db.prepare(sql+' AND '+guard).bind(...values,...guardValues);
  const pending=adminId?"status IN ('waiting','active')":"status='waiting'";
  const results=await db.batch([
    ...(adminId?[guarded(`INSERT INTO admin_actions(id,actor_id,target_id,action,created_at)
      SELECT ?,?,?,'delete-player',? WHERE EXISTS(SELECT 1 FROM players WHERE id=?)`,crypto.randomUUID(),adminId,id,Date.now(),id)]:[]),
    guarded('UPDATE rooms SET rated=0 WHERE (white_player_id=? OR black_player_id=?)',id,id),
    guarded('DELETE FROM rating_results WHERE (white_id=? OR black_id=?)',id,id),
    guarded(`UPDATE rooms SET
      white_name=CASE WHEN white_player_id=? THEN 'Silinmiş oyuncu' ELSE white_name END,
      black_name=CASE WHEN black_player_id=? THEN 'Silinmiş oyuncu' ELSE black_name END,
      white_token=CASE WHEN white_player_id=? THEN ? ELSE white_token END,
      black_token=CASE WHEN black_player_id=? THEN ? ELSE black_token END,
      white_player_id=CASE WHEN white_player_id=? THEN NULL ELSE white_player_id END,
      black_player_id=CASE WHEN black_player_id=? THEN NULL ELSE black_player_id END,
      result=CASE WHEN ${pending} THEN 'Oda kapatıldı.' ELSE result END,
      status=CASE WHEN ${pending} THEN 'finished' ELSE status END,
      draw_offer=NULL,takeback_offer=NULL,version=version+1
      WHERE (white_player_id=? OR black_player_id=?)`,id,id,id,crypto.randomUUID(),id,crypto.randomUUID(),id,id,id,id),
    guarded('DELETE FROM player_sessions WHERE player_id=?',id),
    guarded('DELETE FROM players WHERE id=?',id),
  ]);
  return !!results.at(-1)!.meta.changes;
}
