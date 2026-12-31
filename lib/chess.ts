import { Chess } from '../public/chess.js';
import type { Square } from 'chess.js';
export { Chess };
export type QueenJumps = {w:number;b:number};
export type PlayedMove = { from: string; to: string; promotion?: string; queenJumps?:QueenJumps };
export const timeControls = [
  { label: '3 + 2', name: 'Yıldırım', minutes: 3, increment: 2 },
  { label: '5 + 0', name: 'Yıldırım', minutes: 5, increment: 0 },
  { label: '10 + 0', name: 'Hızlı', minutes: 10, increment: 0 },
  { label: '15 + 10', name: 'Hızlı', minutes: 15, increment: 10 },
];
export function replay(moves: PlayedMove[], fen?: string, queenJumps:QueenJumps={w:0,b:0}) {
  const game = new Chess(fen);
  for (const move of moves) {
    game.setQueenJumpLimits(move.queenJumps);
    game.move(move);
    if(move.queenJumps&&(move.queenJumps.w||move.queenJumps.b)) game.setComment(`PoyChess queen jumps: white=${move.queenJumps.w}, black=${move.queenJumps.b}`);
  }
  game.setQueenJumpLimits(queenJumps);
  if(queenJumps.w||queenJumps.b||moves.some(m=>m.queenJumps&&(m.queenJumps.w||m.queenJumps.b))) game.setHeader('Variant','PoyChess Queen Jump');
  return game;
}
export function queenSettingError(game:Chess, color:'w'|'b', limits:QueenJumps):string|null {
  const candidate=new Chess(game.fen());candidate.setQueenJumpLimits(limits);
  const opponent=color==='w'?'b':'w';
  const king=candidate.board().flat().find(p=>p?.type==='k'&&p.color===opponent);
  if(king&&candidate.isAttacked(king.square,color)) return 'Bu ayar hamle yapmadan rakip şaha saldırı oluşturuyor. Daha düşük bir sınır seç.';
  return null;
}
export function gameResult(game: Chess): string | null {
  if (game.isCheckmate()) return game.turn() === 'w' ? 'Siyah şah mat ile kazandı.' : 'Beyaz şah mat ile kazandı.';
  if (game.isStalemate()) return 'Pat — oyun berabere.';
  if (game.isThreefoldRepetition()) return 'Üç kez tekrar — oyun berabere.';
  if (game.isInsufficientMaterial()) return 'Yetersiz materyal — oyun berabere.';
  if (game.isDraw()) return '50 hamle kuralı — oyun berabere.';
  return null;
}
export function formatClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}
export const pieceNames: Record<string,string> = {p:'piyon',n:'at',b:'fil',r:'kale',q:'vezir',k:'şah'};
export const puzzleThemes = [
  { id: 'back-rank', title: 'Son sıraya dikkat', theme: 'Arka sıra matı', level: 'Başlangıç', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution: ['e1e8'], hint: 'Siyah şahın kaçış karelerini kendi piyonları kapatıyor. Kaleyi son sıraya getir.', lesson: 'Re8# ile mat! Kale sekizinci sırayı kontrol ederken f7, g7 ve h7 piyonları şahın kaçmasını engelliyor.' },
  { id: 'fork', title: 'Bir at, iki tehdit', theme: 'Çatal', level: 'Orta', fen: '3q3k/6pp/8/4N3/8/8/6PP/6K1 w - - 0 1', solution: ['e5f7','h8g8','f7d8'], hint: 'Atı f7 karesine getir. Hem şahı hem veziri aynı anda tehdit edebilirsin.', lesson: 'Nf7+ şah ve vezire çatal atar. Şah kaçtıktan sonra Nxd8 ile veziri kazanırsın. Zorlayıcı hamleleri önce ara.' },
  { id: 'queen-mate', title: 'Kralın etrafındaki ağ', theme: 'Bir hamlede mat', level: 'Başlangıç', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1', solution: ['g6g7'], hint: 'Veziri g7 karesine yerleştir. Beyaz şahın onu koruduğuna dikkat et.', lesson: 'Qg7# ile mat! Vezir kaçış karelerini kapatır, f6 üzerindeki şah da veziri korur. Taşların birlikte çalışması önemlidir.' },
  { id: 'rook-mate', title: 'Şahını oyuna kat', theme: 'Kale matı', level: 'Başlangıç', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', solution: ['a1a8'], hint: 'Beyaz şah g7 ve h7 karelerini kontrol ediyor. Kale hangi sıradan şah çekmeli?', lesson: 'Ra8# ile mat. Aktif şah kaçış karelerini kapatır; kale son sırada işi bitirir.' },
];

// Vary the starting square and reflect files without changing pawn direction.
// Original IDs remain valid so previously completed exercises retain progress.
const starts = [['e1','e2','e3','e4','e5','e6','e7'],['e5','d6','g5','h6'],['g6','g1','g2','g3','g4','g5'],['a1','a2','a3','a4','a5','a6','a7']];
const mirrorSquare = (square:string) => ('hgfedcba'['abcdefgh'.indexOf(square[0])]+square.slice(1)) as Square;
export function puzzleText(text:string, mirrored:boolean) {
  return mirrored ? text.replace(/[a-h][1-8]/g,mirrorSquare) : text;
}
export const puzzles = puzzleThemes.flatMap((base,themeIndex)=>starts[themeIndex].flatMap((start,variant)=>{
  const game=new Chess(base.fen);
  const piece=game.remove(base.solution[0].slice(0,2) as Square)!;
  game.put(piece,start as Square);
  const solution=[start+base.solution[0].slice(2),...base.solution.slice(1)];
  return [false,true].map(mirrored=>{
    const board=mirrored?new Chess():game;
    if(mirrored){board.clear();for(const p of game.board().flat())if(p)board.put(p,mirrorSquare(p.square));}
    return {...base,id:variant===0&&!mirrored?base.id:`${base.id}-${start}${mirrored?'-mirror':''}`,themeId:base.id,mirrored,
      fen:board.fen(),solution:solution.map(move=>mirrored?mirrorSquare(move.slice(0,2))+mirrorSquare(move.slice(2,4))+move.slice(4):move)};
  });
}));

export type PuzzleHistory = {seen:string[];lastId:string|null};
export function readPuzzleHistory(value:unknown):PuzzleHistory {
  const data=value&&typeof value==='object'?value as Partial<PuzzleHistory>:{};
  const ids=new Set(puzzles.map(p=>p.id));
  return {seen:Array.isArray(data.seen)?[...new Set(data.seen.filter(id=>ids.has(id)))]:[],lastId:typeof data.lastId==='string'&&ids.has(data.lastId)?data.lastId:null};
}
export function nextPuzzle(value:unknown,themeId?:string,random:()=>number=Math.random) {
  const history=readPuzzleHistory(value);
  const pool=puzzles.filter(p=>!themeId||p.themeId===themeId);
  const eligible=pool.length?pool:puzzles;
  let seen=history.seen;
  let candidates=eligible.filter(p=>!seen.includes(p.id)&&p.id!==history.lastId);
  if(!candidates.length){
    seen=seen.filter(id=>!eligible.some(p=>p.id===id));
    candidates=eligible.filter(p=>p.id!==history.lastId);
  }
  const previous=puzzles.find(p=>p.id===history.lastId);
  const differentTheme=candidates.filter(p=>p.themeId!==previous?.themeId);
  if(!themeId&&differentTheme.length)candidates=differentTheme;
  const chosen=candidates[Math.min(candidates.length-1,Math.max(0,Math.floor(random()*candidates.length)))];
  return {index:puzzles.indexOf(chosen),history:{seen:[...seen,chosen.id],lastId:chosen.id}};
}
