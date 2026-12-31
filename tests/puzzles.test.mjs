import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess, puzzles, puzzleThemes, nextPuzzle, puzzleText, readPuzzleHistory } from '../lib/chess.ts';

test('48 unique positions have legal solutions, valid starting kings, and the promised outcome',()=>{
  assert.equal(puzzles.length,48);
  assert.equal(new Set(puzzles.map(p=>p.fen)).size,48);
  assert.equal(new Set(puzzles.map(p=>p.id)).size,48);
  for(const puzzle of puzzles){
    const game=new Chess(puzzle.fen);
    const blackKing=game.board().flat().find(p=>p?.type==='k'&&p.color==='b');
    assert.equal(game.isAttacked(blackKing.square,'w'),false,puzzle.id+' starts legally');
    assert.equal(game.isGameOver(),false,puzzle.id);
    const moves=puzzle.solution.map(uci=>game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]}));
    if(puzzle.themeId==='fork'){assert.equal(moves.at(-1).captured,'q',puzzle.id);assert.equal(moves.at(-1).piece,'n');}
    else assert.ok(game.isCheckmate(),puzzle.id);
    assert.ok(puzzleText(puzzle.lesson,puzzle.mirrored).includes(moves[0].san),puzzle.id+' explanation matches board');
  }
});
test('random stream visits all positions before repeating, including across reloads and cycle boundaries',()=>{
  let history={seen:[],lastId:null},previous=null;
  for(let cycle=0;cycle<3;cycle++){
    const ids=new Set();
    for(let i=0;i<puzzles.length;i++){
      const next=nextPuzzle(JSON.parse(JSON.stringify(history)),undefined,()=>((i*17)%48)/48);
      const chosen=puzzles[next.index];
      assert.notEqual(chosen.id,previous);
      assert.equal(ids.has(chosen.id),false);
      ids.add(chosen.id);history=next.history;previous=chosen.id;
    }
    assert.equal(ids.size,48);
  }
});
test('theme practice cycles its own positions without consecutive repeats',()=>{
  for(const theme of puzzleThemes){
    let history={seen:[],lastId:null};const seen=new Set();
    const count=puzzles.filter(p=>p.themeId===theme.id).length;
    for(let i=0;i<count+1;i++){
      const next=nextPuzzle(history,theme.id,()=>0);const chosen=puzzles[next.index];
      assert.equal(chosen.themeId,theme.id);assert.notEqual(chosen.id,history.lastId);
      if(i<count){assert.equal(seen.has(chosen.id),false);seen.add(chosen.id);}
      history=next.history;
    }
  }
});
test('stale or malformed saved history is repaired and old solved IDs remain valid',()=>{
  for(const value of [null,[],42,{seen:'broken',lastId:9},{seen:['deleted','deleted',null],lastId:'deleted'}]){
    assert.deepEqual(readPuzzleHistory(value),{seen:[],lastId:null});assert.ok(puzzles[nextPuzzle(value).index]);
  }
  for(const p of puzzleThemes)assert.ok(puzzles.some(item=>item.id===p.id));
  assert.equal(puzzleText('Nf7+ Nxd8; f6 g7 h7',true),'Nc7+ Nxe8; c6 b7 a7');
});
