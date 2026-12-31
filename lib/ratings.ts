// PoyChess uses the requested fixed points: win +5, loss -3, draw 0.
export const INITIAL_RATING = 100;
export function eloChange(score:number) {
  return score===1?5:score===0?-3:0;
}
export function resultScore(result:string|null):number|null {
  if(result?.startsWith('Beyaz'))return 1;
  if(result?.startsWith('Siyah'))return 0;
  if(result?.toLowerCase().includes('beraber'))return .5;
  return null;
}
