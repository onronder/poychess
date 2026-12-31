'use client';

import { useEffect, useRef, useState } from 'react';
import { type Square } from 'chess.js';
import { Swords, Puzzle, BookOpen, History, Settings2, CircleHelp, ChevronRight, ChevronLeft, ChevronsLeft, ChevronsRight, RotateCcw, RotateCw, Flag, Handshake, Copy, Check, X, Volume2, VolumeX, Zap, Clock3, Users, Bot, Crown, Sparkles, Download, Lightbulb, ShieldCheck, Menu, MonitorSmartphone, Play, Trophy, Target } from 'lucide-react';
import Piece from '@/components/piece';
import PlayerProfile from '@/components/player-profile';
import CoachPicker from '@/components/coach-picker';
import { coachById, type CoachId } from '@/lib/coaches';
import Leaderboard from '@/components/leaderboard';
import AdminPlayers from '@/components/admin-players';
import { usePlaytime } from '@/components/use-playtime';
import { type Profile, type Language } from '@/lib/profile';
import { translate, loadLocale } from '@/lib/i18n';
import { isLanguage, languageDirection } from '@/lib/languages';
import { BOT_LEVELS, botLevel } from '@/public/bot-levels.js';
import { Chess, replay, gameResult, formatClock, timeControls, puzzles, puzzleThemes, puzzleText, nextPuzzle, readPuzzleHistory, type PuzzleHistory, pieceNames, type QueenJumps, type PlayedMove } from '@/lib/chess';

const ENGINE_URL='/engine.js?v=20261231-easier';

type Room = {rated:boolean;whiteRating:number|null;blackRating:number|null;whiteCountry:string|null;blackCountry:string|null;ratingResult:{white_before:number;black_before:number;white_after:number;black_after:number}|null;code:string;whiteName:string;blackName:string|null;moves:PlayedMove[];status:string;result:string|null;whiteMs:number;blackMs:number;increment:number;updatedAt:number;serverNow:number;version:number;drawOffer:string|null;takebackOffer:'w'|'b'|null;queenJumps:QueenJumps;role:'w'|'b';turn:'w'|'b';token?:string};
type LocalGame = {botVersion?:number;id:string;moves:PlayedMove[];whiteMs:number;blackMs:number;stamp:number;active:boolean;result:string|null;color:'w'|'b';level:number;increment:number;queenJumps:QueenJumps};
type GameRecord = {id:string;date:string;opponent:string;result:string;pgn:string};
const fresh = ():LocalGame => ({id:Date.now().toString(),moves:[],whiteMs:600000,blackMs:600000,stamp:Date.now(),active:false,result:null,color:'w',level:1,botVersion:2,increment:0,queenJumps:{w:0,b:0}});
const lessons = [
  {title:'Taşlarını tanı',subtitle:'Satrancın alfabesi',icon:Crown,text:'Şah her yöne bir kare, vezir düz ve çapraz, kale düz, fil çapraz hareket eder. At L çizer ve taşların üzerinden atlayabilir. Piyon ileri gider, çapraz alır; ilk hamlesinde iki kare ilerleyebilir.',tip:'Taşların yaklaşık değeri: piyon 1, at ve fil 3, kale 5, vezir 9. Şahın değeri hesaplanmaz; onu korumalısın.'},
  {title:'Güçlü bir başlangıç',subtitle:'Açılışın üç altın kuralı',icon:Zap,text:'Önce merkezi kontrol et. e4 veya d4 ile başla, atlarını ve fillerini geliştir. Aynı taşı gereksiz yere tekrar oynama. Vezirini çok erken çıkarmak rakibe tempo kazandırabilir.',tip:'Şahını rok yaparak güvene al. Rok için şah ve kale hareket etmemiş olmalı; araları boş olmalı ve şah tehdit altındaki bir kareden geçmemelidir.'},
  {title:'Taktikleri fark et',subtitle:'Çatal, şiş ve açmaz',icon:Target,text:'Çatal, bir taşla iki tehdittir. Açmazda taş hareket ederse arkasındaki daha değerli taşı açığa çıkarır. Şişte önce değerli taş tehdit edilir, o kaçınca arkasındaki taş alınır.',tip:'Her hamlede önce şah çekişleri, sonra taş alışlarını, ardından doğrudan tehditleri incele. Taktik bölümünde bu düşünme biçimini çalış.'},
  {title:'Oyunu bitir',subtitle:'Mat ve beraberlik',icon:Trophy,text:'Şah tehdit altındaysa ve hiçbir yasal hamleyle kurtulamıyorsa mat olur. Şah tehdit altında değilken hiç yasal hamle yoksa pat olur: oyun beraberedir.',tip:'Piyon son sıraya ulaştığında vezir, kale, fil veya ata terfi eder. En güçlü taş çoğunlukla vezirdir; bazen at terfisi taktik kazandırır.'},
];

export default function ChessApp() {
  const [section,setSection]=useState('play'); const [tab,setTab]=useState('ai');
  const [local,setLocal]=useState<LocalGame>(fresh); const [ready,setReady]=useState(false);
  const [room,setRoom]=useState<Room|null>(null); const roomRef=useRef<Room|null>(null); roomRef.current=room;
  const tokenRef=useRef(''); const serverOffset=useRef(0);
  const [profile,setProfile]=useState<Profile|null>(null); const [profileLoading,setProfileLoading]=useState(true);
  const [language,setLanguage]=useState<Language>('en');
  const [coachId,setCoachId]=useState<CoachId>('magnus');
  const coach=coachById(coachId);
  function chooseCoach(value:CoachId){setCoachId(value);try{localStorage.setItem('poychess-coach',value);}catch{}}
  const t=(text:string,values:Record<string,string|number>={})=>translate(text,language,values);
  const [languageLoading,setLanguageLoading]=useState(false);
  const languageRequest=useRef(0);
  const accountDeleted=useRef(false);
  const [name,setName]=useState(t("Satrançsever")); const [joinCode,setJoinCode]=useState('');
  const [control,setControl]=useState(2); const [level,setLevel]=useState(1); const [side,setSide]=useState('w');
  const [selected,setSelected]=useState<Square|null>(null); const [flipped,setFlipped]=useState(false);
  const [busy,setBusy]=useState(false); const [thinking,setThinking]=useState(false); const [error,setError]=useState('');
  const [toast,setToast]=useState(''); const [now,setNow]=useState(Date.now()); const [connected,setConnected]=useState(true);
  const [loginCode,setLoginCode]=useState('');
  const [modal,setModal]=useState<string|null>(null); const [menu,setMenu]=useState(false);
  const [sound,setSound]=useState(true); const [showLegal,setShowLegal]=useState(true); const [blue,setBlue]=useState(false);
  const [promotion,setPromotion]=useState<{from:string;to:string}|null>(null);
  const [review,setReview]=useState<number|null>(null); const [records,setRecords]=useState<GameRecord[]>([]);
  const [puzzleIndex,setPuzzleIndex]=useState(0); const [puzzleMoves,setPuzzleMoves]=useState<PlayedMove[]>([]);
  const puzzleHistory=useRef<PuzzleHistory>({seen:[],lastId:null});
  const [puzzleMessage,setPuzzleMessage]=useState(''); const [solved,setSolved]=useState<string[]>([]);
  const puzzle=puzzles[puzzleIndex]; const isPuzzle=section==='tactics';
  const moves=isPuzzle?puzzleMoves:room?room.moves:local.moves;
  const queenJumps:QueenJumps=isPuzzle?{w:0,b:0}:room?.queenJumps||local.queenJumps||{w:0,b:0};
  const game=replay(moves,isPuzzle?puzzle.fen:undefined,queenJumps);
  const shownGame=review!==null&&!isPuzzle?replay(moves.slice(0,review),undefined,review<moves.length?moves[review]?.queenJumps:queenJumps):game;
  const result=isPuzzle?null:room?room.result:local.result;
  const myColor=isPuzzle?'w':room?room.role:local.color;
  const isFlipped=flipped;
  const puzzleDone=puzzleMoves.length>=puzzle.solution.length;
  const lastMove=shownGame.history({verbose:true}).at(-1);
  const legal=selected?shownGame.moves({square:selected,verbose:true}):[];
  const currentFen=game.fen();
  usePlaytime(profile?.id,section==='play'&&(room?room.status==='active':local.active&&!local.result),expireSession);
  function expireSession(){
    localStorage.removeItem('poychess-profile-token');sessionStorage.removeItem('poychess-room');
    tokenRef.current='';setRoom(null);setLocal(s=>({...s,active:false}));setProfile(null);setModal(null);
    setError('Oturumun sona erdi. Yeniden giriş yap.');
  }

  useEffect(()=>{
    try {
      setCoachId(coachById(localStorage.getItem('poychess-coach')).id);
      const saved=localStorage.getItem('poychess-game'); if(saved){const data=JSON.parse(saved);replay(data.moves,undefined,data.queenJumps);setLocal({...fresh(),...data,level:data.botVersion===2?botLevel(data.level).id:([0,3,5,7][data.level]||5),botVersion:2});setFlipped(data.color==='b');}
      setName(localStorage.getItem('poychess-name')||t("Satrançsever"));
      setRecords(JSON.parse(localStorage.getItem('poychess-history')||'[]'));
      const completed=JSON.parse(localStorage.getItem('poychess-solved')||'[]');
      setSolved(Array.isArray(completed)?[...new Set(completed.filter((id:string)=>puzzles.some(p=>p.id===id)))]:[]);
      localStorage.removeItem('poychess-hints');
      const prefs=JSON.parse(localStorage.getItem('poychess-settings')||'{}'); setSound(prefs.sound!==false);setShowLegal(prefs.legal!==false);setBlue(!!prefs.blue);
      const session=JSON.parse(sessionStorage.getItem('poychess-room')||'null');
      if(session){tokenRef.current=session.token;fetch(`/api/rooms?code=${session.code}`,{headers:{'X-Player-Token':session.token}}).then(async r=>{const data=await r.json() as Room & {error?:string};if(!r.ok)throw new Error(data.error);acceptRoom(data);setTab('friend');setFlipped(data.role==='b');}).catch(e=>{setError(e.message);sessionStorage.removeItem('poychess-room');});}
      const code=new URLSearchParams(location.search).get('room');if(code){setJoinCode(code.toUpperCase());setTab('friend');}
    }catch{setError("Kaydedilmiş oyun açılamadı. Yeni bir oyun başlatabilirsin.");}
    void (async()=>{
      const savedLanguage=localStorage.getItem('poychess-language');
      if(isLanguage(savedLanguage))await chooseLanguage(savedLanguage);
      await refreshProfile();
    })().finally(()=>setProfileLoading(false));
    setReady(true);
    const interval=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(interval);
  },[]);
  useEffect(()=>{if(ready&&!accountDeleted.current)localStorage.setItem('poychess-game',JSON.stringify(local));},[local,ready]);
  useEffect(()=>{if(ready&&!accountDeleted.current)localStorage.setItem('poychess-settings',JSON.stringify({sound,legal:showLegal,blue}));},[sound,showLegal,blue,ready]);
  useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(''),3500);return()=>clearTimeout(t);}},[toast]);
  useEffect(()=>{setSelected(null);setReview(null);},[currentFen,section,queenJumps.w,queenJumps.b]);
  useEffect(()=>{const onStorage=(event:StorageEvent)=>{if(event.key==='poychess-profile-token'&&event.oldValue&&!event.newValue)profileDeleted();};window.addEventListener('storage',onStorage);return()=>window.removeEventListener('storage',onStorage);},[]);
  useEffect(()=>{document.documentElement.lang=language;document.documentElement.dir=languageDirection(language);},[language]);
  useEffect(()=>{if(!modal)return;const fn=(e:KeyboardEvent)=>{if(e.key==='Escape'&&modal!=='login-code')setModal(null);};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[modal]);
  useEffect(()=>{if(room?.status==='finished')void refreshProfile();},[room?.code,room?.ratingResult?.white_after,room?.ratingResult?.black_after]);
  useEffect(()=>{if(modal==='profile')void refreshProfile();},[modal]);
  async function refreshProfile(){
    const token=localStorage.getItem('poychess-profile-token');if(!token)return;
    try {
      const response=await fetch('/api/profile',{headers:{'X-Profile-Token':token}});
      if(response.status===401){expireSession();return;}
      if(!response.ok)throw new Error();
      const data=await response.json() as {profile:Profile};
      const chosen=isLanguage(data.profile.language)?data.profile.language:'en';
      await loadLocale(chosen);setProfile(data.profile);setName(data.profile.displayName);setLanguage(chosen);
    }catch{setError("Profil yüklenemedi. Tekrar dene.");}
  }
  function profileSaved(value:Profile,code?:string){setProfile(value);setName(value.displayName);setLanguage(value.language);setLoginCode(code||'');setModal(code?'login-code':null);setError('');}
  function profileDeleted(){
    accountDeleted.current=true;languageRequest.current++;tokenRef.current='';setReady(false);
    for(const storage of [localStorage,sessionStorage])for(const key of Object.keys(storage))if(key.startsWith('poychess-'))storage.removeItem(key);
    window.location.replace('/');
  }
  async function chooseLanguage(value:Language){
    const request=++languageRequest.current;setLanguageLoading(true);setError('');
    try{await loadLocale(value);if(request===languageRequest.current){setLanguage(value);localStorage.setItem('poychess-language',value);}}
    catch{if(request===languageRequest.current)setError('Bağlantı kurulamadı.');}
    finally{if(request===languageRequest.current)setLanguageLoading(false);}
  }

  function acceptRoom(data:Room){
    serverOffset.current=data.serverNow-Date.now();
    setRoom(previous=>previous&&previous.code===data.code&&previous.version>data.version?previous:data);
  }
  useEffect(()=>{
    if(!room?.code)return; let disposed=false;let timer:ReturnType<typeof setTimeout>;
    const code=room.code;
    const poll=async()=>{try{const response=await fetch(`/api/rooms?code=${code}`,{headers:{'X-Player-Token':tokenRef.current}});const data=await response.json() as Room & {error?:string};if(!response.ok)throw new Error(data.error);if(!disposed){acceptRoom(data);setConnected(true);}}catch{if(!disposed)setConnected(false);}finally{if(!disposed)timer=setTimeout(poll,1500);}};
    timer=setTimeout(poll,1000);return()=>{disposed=true;clearTimeout(timer);};
  },[room?.code]);
  useEffect(()=>{
    if(!ready||!profile||room||!local.active||local.result)return;
    const g=replay(local.moves,undefined,local.queenJumps);const remaining=(g.turn()==='w'?local.whiteMs:local.blackMs)-(now-local.stamp);
    if(remaining<=0)setLocal(s=>({...s,active:false,result:`${g.turn()==='w'?'Siyah':'Beyaz'} süre ile kazandı.`}));
  },[now,ready,room,local,profile]);
  useEffect(()=>{
    if(!ready||!profile||room||!local.active||local.result)return;
    const g=replay(local.moves,undefined,local.queenJumps);if(g.turn()===local.color)return;
    const worker=new Worker(ENGINE_URL,{type:'module'});setThinking(true);
    worker.onmessage=e=>{if(e.data)applyLocal(e.data);setThinking(false);};
    worker.onerror=()=>{setThinking(false);setError("Satranç motoru yüklenemedi. Sayfayı yenileyebilirsin.");};
    const timer=setTimeout(()=>worker.postMessage({moves:local.moves,queenJumps:local.queenJumps,level:local.level}),350);
    return()=>{clearTimeout(timer);worker.terminate();setThinking(false);};
  },[ready,profile?.id,room?.code,local.moves,local.active,local.result,local.color,local.level,local.queenJumps]);
  useEffect(()=>{
    if(!result||!ready)return;
    const id=room?room.code:local.id;
    setRecords(old=>{if(old.some(r=>r.id===id))return old;const next=[{id,date:new Date().toLocaleDateString(language),opponent:room?(room.role==='w'?room.blackName||t("Arkadaş"):room.whiteName):`PoyBot · ${botLevel(local.level).label}`,result,pgn:game.pgn()},...old].slice(0,50);localStorage.setItem('poychess-history',JSON.stringify(next));return next;});
  },[result,ready]);

  function ping(){if(!sound)return;try{const audio=new AudioContext();const osc=audio.createOscillator();const gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);osc.frequency.value=620;gain.gain.setValueAtTime(.05,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.1);osc.start();osc.stop(audio.currentTime+.1);osc.onended=()=>audio.close();}catch{}}
  function applyLocal(move:PlayedMove){
    setLocal(state=>{if(state.result)return state;const g=replay(state.moves,undefined,state.queenJumps);const turn=g.turn();const stamp=Date.now();const elapsed=state.active?stamp-state.stamp:0;
      if((turn==='w'?state.whiteMs:state.blackMs)<=elapsed)return {...state,result:`${turn==='w'?'Siyah':'Beyaz'} süre ile kazandı.`,active:false};
      try{g.move(move);}catch{return state;}
      const end=gameResult(g);return {...state,moves:[...state.moves,{...move,queenJumps:state.queenJumps}],whiteMs:turn==='w'?state.whiteMs-elapsed+state.increment:state.whiteMs,blackMs:turn==='b'?state.blackMs-elapsed+state.increment:state.blackMs,stamp,active:!end,result:end};
    });ping();setSelected(null);
  }
  async function roomAction(action:string,extra:Record<string,unknown>={}){
    setBusy(true);setError('');
    try{const response=await fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json','X-Player-Token':tokenRef.current,'X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},body:JSON.stringify({action,code:room?.code,version:room?.version,name,control:timeControls[control].label,...extra})});const data=await response.json() as Room & {error?:string};if(!response.ok)throw new Error(data.error||t("İşlem tamamlanamadı."));
      if(data.token){tokenRef.current=data.token;sessionStorage.setItem('poychess-room',JSON.stringify({code:data.code,token:data.token}));}
      acceptRoom(data);localStorage.setItem('poychess-name',name);setConnected(true);setFlipped(data.role==='b');
      if(action==='create'||action==='join'){setSection('play');setTab('friend');setLocal(s=>({...s,active:false}));}
      return data as Room;
    }catch(e){setError(e instanceof Error?e.message:t("Bağlantı kurulamadı."));return null;}finally{setBusy(false);}
  }
  function submitMove(move:PlayedMove){
    if(isPuzzle){
      const uci=move.from+move.to+(move.promotion||'');
      if(uci!==puzzle.solution[puzzleMoves.length]){setPuzzleMessage("Bu hamle hedefe ulaşmıyor. Şah çekişlerini ve tehditleri yeniden incele.");setSelected(null);return;}
      const next=[...puzzleMoves,move];const response=puzzle.solution[next.length];
      if(response)next.push({from:response.slice(0,2),to:response.slice(2,4),...(response.length>4?{promotion:response[4]}:{})});
      setPuzzleMoves(next);ping();setSelected(null);
      if(next.length>=puzzle.solution.length){setPuzzleMessage(puzzle.lesson);setSolved(old=>{const updated=[...new Set([...old,puzzle.id])];localStorage.setItem('poychess-solved',JSON.stringify(updated));return updated;});}else setPuzzleMessage("Doğru hamle! Rakip cevap verdi. Şimdi avantajını kazan.");
    }else if(room){void roomAction('move',move).then(data=>{if(data)ping();});setSelected(null);}else applyLocal(move);
  }
  function tryMove(from:string,to:string){
    if(busy||review!==null||result||(!isPuzzle&&(room?.status==='waiting'||game.turn()!==myColor))||(isPuzzle&&puzzleDone))return;
    const candidates=game.moves({square:from as Square,verbose:true}).filter(m=>m.to===to);if(!candidates.length)return;
    if(candidates.some(m=>m.promotion)){setPromotion({from,to});return;}submitMove({from,to});
  }
  function clickSquare(square:Square){
    if(review!==null||result||busy||(isPuzzle&&puzzleDone))return;
    if(selected&&legal.some(m=>m.to===square)){tryMove(selected,square);return;}
    const p=game.get(square);if(p&&p.color===game.turn()&&p.color===myColor)setSelected(selected===square?null:square);else setSelected(null);
  }
  function startGame(){
    if(room&&room.status==='active'){setError("Önce devam eden çevrim içi maçı bitir veya terk et.");return;}
    if(!room&&local.active&&local.moves.length){setModal('new');return;}newGame();
  }
  function newGame(){
    setRoom(null);tokenRef.current='';sessionStorage.removeItem('poychess-room');
    const color=side==='random'?(Math.random()<.5?'w':'b'):side as 'w'|'b';const c=timeControls[control];
    setLocal({...fresh(),whiteMs:c.minutes*60000,blackMs:c.minutes*60000,color,level,increment:c.increment*1000,active:true,queenJumps:{w:0,b:0}});
    setFlipped(color==='b');setReview(null);setSection('play');setTab('ai');setError('');setModal(null);
  }
  function startPuzzle(themeId?:string){
    try{const saved=localStorage.getItem('poychess-tactics-seen');if(saved)puzzleHistory.current=readPuzzleHistory(JSON.parse(saved));}catch{}
    const next=nextPuzzle(puzzleHistory.current,themeId);puzzleHistory.current=next.history;
    try{localStorage.setItem('poychess-tactics-seen',JSON.stringify(next.history));}catch{}
    setPuzzleIndex(next.index);setPuzzleMoves([]);setPuzzleMessage('');setSelected(null);setPromotion(null);setReview(null);setFlipped(false);setSection('tactics');setMenu(false);
  }
  function navigate(next:string){if(next==='tactics'){startPuzzle();return;}setSection(next);setMenu(false);setReview(null);setSelected(null);if(next==='tactics')setFlipped(false);else if(next==='play')setFlipped(myColor==='b');}
  async function copy(value:string){try{await navigator.clipboard.writeText(value);setToast("Panoya kopyalandı.");}catch{setToast("Kopyalanamadı. Kodu seçip elle kopyalayabilirsin.");}}
  function download(pgn:string){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}));a.download='poychess-oyun.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  function undoAgainstBot(){
    if(thinking||!local.moves.length||local.result)return;
    setLocal(s=>{
      const g=replay(s.moves,undefined,s.queenJumps),stamp=Date.now(),elapsed=s.active?stamp-s.stamp:0;
      const count=g.turn()===s.color?Math.min(2,s.moves.length):1;
      const remaining=s.moves.slice(0,-count),removed=g.history({verbose:true}).slice(-count);
      return {...s,moves:remaining,queenJumps:s.moves[remaining.length]?.queenJumps||{w:0,b:0},stamp,
        whiteMs:Math.max(0,s.whiteMs-(g.turn()==='w'?elapsed:0)-removed.filter(m=>m.color==='w').length*s.increment),
        blackMs:Math.max(0,s.blackMs-(g.turn()==='b'?elapsed:0)-removed.filter(m=>m.color==='b').length*s.increment)};
    });setToast("PoyBot geri alma isteğini kabul etti. Harcanan süre geri verilmedi.");
  }
  function clocks(color:'w'|'b'){
    const base=room?(color==='w'?room.whiteMs:room.blackMs):(color==='w'?local.whiteMs:local.blackMs);
    const active=room?room.status==='active':local.active;
    return base-(active&&!result&&game.turn()===color?Math.max(0,now+(room?serverOffset.current:0)-(room?room.updatedAt:local.stamp)):0);
  }
  const topColor=isFlipped?'w':'b', bottomColor=isFlipped?'b':'w';
  function player(color:'w'|'b'){
    const isMe=color===myColor;const title=isPuzzle?(color==='w'?t("Sıra beyazda"):t("Taktik tahtası")):room?(color==='w'?(room.whiteName==='Silinmiş oyuncu'&&room.whiteRating===null?t('Silinmiş oyuncu'):room.whiteName):(room.blackName==='Silinmiş oyuncu'&&room.blackRating===null?t('Silinmiş oyuncu'):room.blackName||t("Arkadaşın bekleniyor"))):isMe?name:'PoyBot';
    return <div className={`player-bar ${color===game.turn()&&!result?'player-turn':''}`}><div className={`avatar ${isMe?'you':'bot'}`}>{isMe?<span>{name.slice(0,1).toUpperCase()}</span>:isPuzzle?<Puzzle size={23}/>:room?<Users size={22}/>:<Bot size={25}/>}</div><div className="player-meta"><strong><bdi>{title}</bdi> {isMe&&!isPuzzle&&<span className="you-tag">{t("SEN")}</span>}</strong><span>{isPuzzle?t("Beyaz için en güçlü devam yolunu bul"):room?(room.status==='waiting'?t("Oda kodunu arkadaşınla paylaş"):`${(color==='w'?room.whiteRating:room.blackRating)??'—'} Elo · ${color==='w'?t("Beyaz taşlar"):t("Siyah taşlar")}`):isMe?`${profile?.rating??100} Elo`:`${t('Bot seviyesi')} · ${botLevel(local.level).label}`}</span></div>{!isPuzzle&&<div className={`clock ${game.turn()===color&&!result?'ticking':''} ${clocks(color)<30000?'low':''}`}><Clock3 size={18}/>{formatClock(clocks(color))}</div>}</div>;
  }
  function board(){
    const checkmated=shownGame.isCheckmate();
    const files=isFlipped?'hgfedcba':'abcdefgh', ranks=isFlipped?[1,2,3,4,5,6,7,8]:[8,7,6,5,4,3,2,1];
    return <div dir="ltr" className={`board ${blue?'board-blue':''}`} role="group" aria-label={t("Satranç tahtası")}>{ranks.flatMap((rank,row)=>files.split('').map((file,col)=>{
      const square=(file+rank) as Square;const piece=shownGame.get(square);const target=legal.some(m=>m.to===square);const checked=piece?.type==='k'&&piece.color===shownGame.turn()&&shownGame.isCheck();
      return <button key={square} className={`square ${(row+col)%2?'dark':'light'} ${selected===square?'selected':''} ${lastMove&&(lastMove.from===square||lastMove.to===square)?'last':''} ${checked?'check':''}`} aria-label={piece?t('{square} {color} {piece}',{square,color:t(piece.color==='w'?'Beyaz':'Siyah'),piece:t(pieceNames[piece.type])}):t('{square} boş',{square})} aria-pressed={selected===square} onClick={()=>clickSquare(square)} draggable={!!piece&&piece.color===myColor&&review===null} onDragStart={e=>{e.dataTransfer.setData('text/plain',square);setSelected(square);}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();tryMove(e.dataTransfer.getData('text/plain'),square);}}>
        {col===0&&<span className="rank-coordinate">{rank}</span>}{row===7&&<span className="file-coordinate">{file}</span>}{piece&&<Piece type={piece.type} color={piece.color}/>} {target&&showLegal&&<span className={piece?'legal-capture':'legal-dot'}/>}
        {checked&&checkmated&&<span className="checkmate-badge" role="status" aria-label={t("Şah mat")} title={t("Şah mat")}>#</span>}
      </button>;
    }))}</div>;
  }

  if(!ready||profileLoading)return <div className="loading-screen" role="status">PoyChess…</div>;
  if(!profile)return <PlayerProfile coachPicker={<CoachPicker value={coachId} onChange={chooseCoach} language={language}/>} errorMessage={error} profile={null} language={language} onLanguage={chooseLanguage} languageLoading={languageLoading} onSaved={profileSaved}/>;
  return <div className="app-shell" dir={languageDirection(language)}>
    <aside className={`sidebar ${menu?'mobile-open':''}`}>
      <a className="brand" href="/" aria-label={t("PoyChess ana sayfa")}><div className="brand-mark"><Piece type="n" color="w"/></div><span>poy<span>chess</span><small>{t("BİR HAMLE ÖNDE")}</small></span></a>
      <div className="nav-label">{t("SATRANÇ DÜNYAN")}</div>
      <nav>{[{id:'play',icon:Swords,label:t("Oyna")},{id:'tactics',icon:Puzzle,label:t("Taktikler"),tag:t("GELİŞ")},{id:'learn',icon:BookOpen,label:t("Öğren")},{id:'history',icon:History,label:t("Oyun geçmişi")},{id:'leaderboard',icon:Trophy,label:t("Liderlik tablosu")}].map(item=><button key={item.id} className={`nav-item ${section===item.id?'active':''}`} onClick={()=>navigate(item.id)}><item.icon size={20}/><span>{item.label}</span>{item.tag&&<small>{item.tag}</small>}</button>)}</nav>
      <div className="sidebar-note"><div className="note-icon"><Sparkles size={20}/></div><strong>{t("Küçük hamleler.")}<br/>{t("Büyük gelişim.")}</strong><p>{t("Her gün bir taktik çöz,")}<br/>{t("oyununu bir adım ileri taşı.")}</p><button onClick={()=>startPuzzle()}>{t("Bugünün taktiği ")}<ChevronRight size={16}/></button></div>
      <div className="sidebar-bottom"><button onClick={()=>setModal('settings')}><Settings2 size={18}/>{t("Ayarlar")}</button><button onClick={()=>setModal('help')}><CircleHelp size={18}/>{t("Nasıl oynanır?")}</button><div className="sidebar-profile"><div className="avatar you">{name.slice(0,1).toUpperCase()}</div><div><strong><bdi>{name}</bdi></strong><span>{profile.rating} Elo · {profile.games}{t(" maç")}</span></div></div></div>
    </aside>
    {menu&&<button className="menu-shade" aria-label={t("Menüyü kapat")} onClick={()=>setMenu(false)}/>}
    <main className="main-content">
      <header className="topbar"><div className="mobile-brand"><button className="icon-btn" aria-label={t("Menüyü aç")} onClick={()=>setMenu(!menu)}><Menu size={23}/></button><strong>poychess</strong></div><div className="breadcrumb">{t("Satranç dünyan ")}<ChevronRight size={14}/> <span>{{play:t("Oyun alanı"),tactics:t("Taktik antrenmanı"),learn:t("Satranç okulu"),history:t("Oyun geçmişi"),leaderboard:t("Liderlik tablosu")}[section]}</span></div><div className="topbar-right"><span className="free-badge"><ShieldCheck size={15}/>{t(" Özgürce oyna. Birlikte geliş.")}</span><button className="icon-btn" onClick={()=>setSound(!sound)} aria-label={sound?t("Sesi kapat"):t("Sesi aç")}>{sound?<Volume2 size={19}/>:<VolumeX size={19}/>}</button><div className="small-avatar">{name.slice(0,1).toUpperCase()}</div></div></header>
      <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">{isPuzzle?t("HER GÜN BİR ADIM İLERİ"):section==='learn'?t("BİLGİNİ TAHTAYA TAŞI"):section==='leaderboard'?t("HER HAMLEYLE YÜKSEL"):section==='history'?t("HER OYUN BİR HİKÂYE"):t("HAMLE SENDE")}</div><h1>{isPuzzle?t("Gör. Düşün. En iyisini bul."):section==='learn'?t("İyi oyun, sağlam temeller."):section==='leaderboard'?t("Tahtadan zirveye."):section==='history'?t("Tahtada bıraktığın izler."):t("Her oyun, yeni bir başlangıç.")}</h1><p>{isPuzzle?t("Doğru hamleyi bul, fikrini öğren, oyununda uygula."):section==='learn'?t("İlk hamleden son mata, satrancı adım adım keşfet."):section==='leaderboard'?t("Dünyadaki oyuncular arasında yerini bul."):section==='history'?t("Tamamladığın oyunları incele ve PGN olarak indir."):t("Bir arkadaşına meydan oku, bilgisayarla çalış veya yeni bir taktik keşfet.")}</p></div><div className="heading-tag"><span className="status-dot"/>{room?t("Oda bağlantısı"):t("Sınırsız satranç")}</div></div>
        {error&&<div role="alert" className="alert">{t(error)}<button aria-label={t("Uyarıyı kapat")} onClick={()=>setError('')}><X size={17}/></button></div>}
        {(section==='play'||isPuzzle)&&<>
          <div className="game-layout">
            <section className="board-column">
              <div className="board-topline"><span>{isPuzzle?<Puzzle size={15}/>:room?<Users size={15}/>:<Bot size={15}/>} {isPuzzle?t(puzzle.theme):room?(room.rated?t("Elo puanlı maç"):t("Arkadaş maçı")):t("Bilgisayara karşı")}<span className="separator">/</span>{isPuzzle?t(puzzle.level):(queenJumps.w||queenJumps.b)?t("Özel vezir kuralı"):t("Standart satranç")}</span><button className="icon-btn" aria-label={t("Tahtayı çevir")} title={t("Tahtayı çevir")} onClick={()=>setFlipped(!flipped)}><RotateCw size={17}/></button></div>
              {!isPuzzle&&(queenJumps.w>0||queenJumps.b>0)&&<div className="variant-notice" role="status"><Crown size={17}/><span>{t("Vezir atlama sınırı: beyaz ")}<strong>{queenJumps.w}</strong>{t(", siyah ")}<strong>{queenJumps.b}</strong>{t(" taş.")}</span></div>}
              {player(topColor)}
              <div className="board-frame">
                {board()}
              </div>
              {player(bottomColor)}
              <div className="board-footer"><span className={game.isCheck()?'check-label':''}>{review!==null?t("Geçmiş hamleyi inceliyorsun"):isPuzzle?(puzzleDone?t("Taktik tamamlandı!"):t("Beyaz oynar. En iyi hamleyi bul.")):t(result||'')|| (room?.status==='waiting'?t("Arkadaşının katılması bekleniyor…"):thinking?t("PoyBot düşünüyor…"):game.isCheck()?t("Şah! Şahını korumalısın."):game.turn()===myColor?t("Sıra sende. Güzel bir hamle yap."):t("Rakibin düşünüyor…"))}</span><div><button className="icon-btn" title={t("Tahtayı çevir")} aria-label={t("Tahtayı ters çevir")} onClick={()=>setFlipped(!flipped)}><RotateCw size={16}/></button><button className="icon-btn" title={t("Tahta ayarları")} aria-label={t("Tahta ayarları")} onClick={()=>setModal('settings')}><Settings2 size={16}/></button></div></div>
            </section>
            <aside className="game-panel"><section className={`panel coach-note coach-${coach.id}`} aria-label={t("Sanal eğitmen")}><div className="coach-note-heading"><span className="coach-avatar" aria-hidden="true">{coach.symbol}</span><div><small>{t("Sanal eğitmen")}</small><strong>{coach.fullName}</strong></div><button className="icon-btn" aria-label={t("Eğitmenini seç")} title={t("Eğitmenini seç")} onClick={()=>setModal("coach")}><Settings2 size={18}/></button></div><p>{t(isPuzzle?coach.prompt:coach.opening)}</p></section>{!isPuzzle&&room?.ratingResult&&<div className="panel rating-result" role="status"><Trophy size={25}/><div><h3>{t("Elo güncellendi")}</h3><strong>{myColor==='w'?room.ratingResult.white_after:room.ratingResult.black_after} Elo <span>{(()=>{const delta=myColor==='w'?room.ratingResult.white_after-room.ratingResult.white_before:room.ratingResult.black_after-room.ratingResult.black_before;return `${delta>=0?'+':''}${delta}`;})()}</span></strong></div><button className="text-button" onClick={()=>navigate('leaderboard')}>{t("Sıralamayı gör")}</button></div>}
              {isPuzzle?<div className="panel puzzle-panel"><div className="panel-eyebrow"><Puzzle size={18}/>{t(" TAKTİK ANTRENMANI")}</div><h2>{t(puzzle.title)}</h2><div className="puzzle-tags"><span>{t(puzzle.level)}</span><span>{t(puzzle.theme)}</span></div><p className="muted">{t("Pozisyonu incele ve beyaz için en güçlü hamleyi tahtada oyna.")}</p><div className={`puzzle-feedback ${puzzleDone?'success':''}`}><div>{puzzleDone?<Check size={22}/>:<Lightbulb size={22}/>}</div><p>{puzzleText(t(puzzleMessage),puzzle.mirrored)||t("Önce şah çekişlerini, sonra taş alışlarını ve tehditleri ara.")}</p></div>{<button className="primary-button" onClick={()=>startPuzzle()}>{t("Sıradaki taktik ")}<Puzzle size={17}/></button>}{!puzzleDone&&<button className="secondary-button" onClick={()=>setPuzzleMessage(puzzle.hint)}><Lightbulb size={17}/>{t(" Bir ipucu ver")}</button>}<div className="puzzle-progress"><span>{t("Tamamlanan taktikler")}</span><strong>{solved.length} / {puzzles.length}</strong></div><div className="progress-track"><div style={{width:`${solved.length/puzzles.length*100}%`}}/></div><div className="puzzle-list">{puzzleThemes.map(p=><button key={p.id} onClick={()=>startPuzzle(p.id)} className={p.id===puzzle.themeId?'current':''}><span><Target size={17}/></span>{t(p.title)}<small>{solved.filter(id=>puzzles.some(item=>item.id===id&&item.themeId===p.id)).length}/{puzzles.filter(item=>item.themeId===p.id).length}</small></button>)}</div></div>:<>
                <div className="panel setup-panel"><div className="panel-title"><h2>{t("Bir oyun başlat")}</h2><Swords size={19}/></div><div className="mode-tabs"><button className={tab==='ai'?'active':''} onClick={()=>setTab('ai')}><Bot size={17}/>{t("Bilgisayar")}</button><button className={tab==='friend'?'active':''} onClick={()=>setTab('friend')}><Users size={17}/>{t("Arkadaşınla")}</button></div>
                {room&&tab==='friend'?<div className="room-details"><div className="room-status"><span className={`status-dot ${!connected?'offline':''}`}/>{!connected?t("Yeniden bağlanılıyor…"):room.status==='waiting'?t("Arkadaşın bekleniyor"):room.status==='active'?t("Oyun devam ediyor"):t("Oyun tamamlandı")}</div><p>{t("Bu kodu diğer cihazda gir.")}</p><button className="room-code" dir="ltr" onClick={()=>copy(room.code)} aria-label={t('Oda kodunu kopyala {code}',{code:room.code})}>{room.code}<Copy size={21}/></button><button className="secondary-button" onClick={()=>copy(`${location.origin}/?room=${room.code}`)}><Copy size={16}/>{t(" Davet bağlantısını kopyala")}</button><small>{t("Kodu bilen ilk kişi siyah taşlarla katılır. Oda 24 saat geçerlidir.")}</small>{room.status!=='active'&&<button className="text-button" onClick={()=>{setRoom(null);sessionStorage.removeItem('poychess-room');tokenRef.current='';}}>{t("Odadan ayrıl")}</button>}</div>:<>
                  <label className="field-label">{t("ZAMAN KONTROLÜ")}</label><div className="time-grid">{timeControls.map((tc,i)=><button className={control===i?'active':''} key={tc.label} onClick={()=>setControl(i)}><strong>{tc.label}</strong><span>{i<2?<Zap size={12}/>:<Clock3 size={12}/>} {t(tc.name)}</span></button>)}</div>
                  {tab==='ai'?<><div className="field-line"><label className="field-label" htmlFor="difficulty">{t("ZORLUK SEVİYESİ")}</label><span>{botLevel(level).label}</span></div><div className="level-buttons bot-level-grid" id="difficulty" role="group" aria-label={t("Bot seviyesi")}>{BOT_LEVELS.map(item=><button key={item.id} aria-pressed={level===item.id} className={level===item.id?'active':''} onClick={()=>setLevel(item.id)}>{item.label}</button>)}</div><div className="field-line"><label className="field-label">{t("TAŞ RENGİN")}</label><div className="color-buttons"><button aria-label={t("Beyaz oyna")} className={side==='w'?'active':''} onClick={()=>setSide('w')}><span className="color-token white-token"/></button><button aria-label={t("Rastgele renk")} className={side==='random'?'active':''} onClick={()=>setSide('random')}><span className="color-token random-token"/></button><button aria-label={t("Siyah oyna")} className={side==='b'?'active':''} onClick={()=>setSide('b')}><span className="color-token black-token"/></button></div></div><button className="primary-button" onClick={startGame}><Swords size={18}/>{t("Oyuna başla")}</button><div className="panel-caption">{t("Kendi ritminde oyna, her hamlede geliş.")}</div></>:<><div className="field-label">{t("OYUNCU ADIN")}</div><div className="match-profile"><strong><bdi>{name}</bdi></strong><span>{profile.rating} Elo</span><button className="text-button" onClick={()=>setModal('profile')}>{t("Düzenle")}</button></div><p className="rated-note">{t("Arkadaş maçları Elo puanını etkiler.")}</p><button className="primary-button" disabled={busy||room?.status==='active'} onClick={()=>roomAction('create')}><Users size={17}/>{busy?t("Hazırlanıyor…"):t("Oda oluştur")}</button><div className="or-divider"><span/>{t("veya bir oyuna katıl")}<span/></div><form className="join-form" onSubmit={e=>{e.preventDefault();void roomAction('join',{code:joinCode});}}><input aria-label={t("Oda kodu")} maxLength={6} value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,''))} placeholder={t("6 haneli kod")} required/><button disabled={busy||joinCode.length!==6||room?.status==='active'}>{t("Katıl")}</button></form><div className="panel-caption"><MonitorSmartphone size={13}/>{t("İki cihaz, aynı tahta.")}</div></>}
                </>}
                </div>
                <div className="panel moves-panel"><div className="panel-title"><h3>{t("Hamleler")}</h3><span>{Math.ceil(moves.length/2)}{t(" hamle")}</span></div><div className="move-table" dir="ltr">{game.history().length?Array.from({length:Math.ceil(moves.length/2)},(_,i)=><div className="move-row" key={i}><span>{i+1}.</span>{[0,1].map(offset=><button key={offset} disabled={!game.history()[i*2+offset]} className={review===i*2+offset+1?'active':''} onClick={()=>setReview(i*2+offset+1)}>{game.history()[i*2+offset]||'—'}</button>)}</div>):<div className="empty-moves"><span>1.</span><span>{t("İlk hamle hikâyeyi başlatır.")}</span></div>}</div><div className="replay-controls"><button className="icon-btn" aria-label={t("İlk konum")} disabled={!moves.length} onClick={()=>setReview(0)}><ChevronsLeft size={17}/></button><button className="icon-btn" aria-label={t("Önceki hamle")} disabled={!moves.length} onClick={()=>setReview(Math.max(0,(review??moves.length)-1))}><ChevronLeft size={17}/></button><button className="live-button" onClick={()=>setReview(null)}>{review===null?t("CANLI"):t("OYUNA DÖN")}</button><button className="icon-btn" aria-label={t("Sonraki hamle")} disabled={!moves.length} onClick={()=>setReview(Math.min(moves.length,(review??moves.length)+1))}><ChevronRight size={17}/></button><button className="icon-btn" aria-label={t("Güncel konum")} onClick={()=>setReview(null)}><ChevronsRight size={17}/></button></div><div className="game-actions"><button disabled={!!result||(!room&&!local.moves.length)||room?.status==='waiting'} onClick={()=>setModal('resign')}><Flag size={15}/>{t("Terk et")}</button>{room?<button disabled={!!result||room.status!=='active'||busy} onClick={()=>roomAction('draw')}><Handshake size={15}/>{room.drawOffer&&room.drawOffer!==room.role?t("Kabul et"):room.drawOffer===room.role?t("Teklif gönderildi"):t("Beraberlik")}</button>:<button disabled={!!result||!local.moves.length||thinking} onClick={undoAgainstBot}><RotateCcw size={15}/>{t("Geri al")}</button>}{room&&<button disabled={!!result||room.status!=='active'||!moves.length||busy||!!room.takebackOffer} onClick={()=>roomAction('takeback')}><RotateCcw size={15}/>{t("Geri al")}</button>}<button aria-label={t("PGN indir")} disabled={!moves.length} onClick={()=>download(game.pgn())}><Download size={15}/></button></div>{room?.takebackOffer&&<div className="takeback-notice" role="status"><div><RotateCcw size={18}/><strong>{room.takebackOffer===room.role?t("Geri alma isteğin gönderildi."):t("Rakibin son hamleyi geri almak istiyor.")}</strong></div><p>{t("Son hamle, iki oyuncu da onayladığında geri alınır. Harcanan süre geri verilmez. Yeni bir hamle isteği iptal eder.")}</p><div className="takeback-buttons">{room.takebackOffer!==room.role&&<button className="primary-button" disabled={busy} onClick={()=>roomAction('takeback')}>{t("Geri almayı kabul et")}</button>}<button className="secondary-button" disabled={busy} onClick={()=>roomAction('takeback-decline')}>{room.takebackOffer===room.role?t("İsteği iptal et"):t("Reddet")}</button></div></div>}{room?.drawOffer&&room.drawOffer!==room.role&&<div className="draw-notice">{t("Rakibin beraberlik teklif etti. Hamle yaparak reddedebilir veya kabul edebilirsin.")}</div>}</div>
              </>}
            </aside>
          </div>
          {!isPuzzle&&<div className="discovery-grid"><button className="discovery-card tactic-card" onClick={()=>startPuzzle()}><div className="mini-board"><span>♜</span><span/><span/><span>♚</span><span/><span/><span>♙</span><span>♙</span><span/><span>♖</span><span/><span/><span/><span/><span>♔</span><span/></div><div><div className="card-eyebrow">{t("GÜNÜN TAKTİĞİ ")}<span>{t("BAŞLANGIÇ")}</span></div><h3>{t("Bir hamle. Büyük fark.")}</h3><p>{t("Matı görebiliyor musun?")}</p><span className="card-cta">{t("Taktiği çöz ")}<ChevronRight size={15}/></span></div></button><button className="discovery-card friend-card" onClick={()=>{setTab('friend');document.querySelector('.setup-panel')?.scrollIntoView({behavior:'smooth',block:'center'});}}><div className="friend-art"><Users size={40}/><span><MonitorSmartphone size={17}/></span></div><div><div className="card-eyebrow">{t("MESAFELER ÖNEMLİ DEĞİL")}</div><h3>{t("Aynı tahta, farklı yerler.")}</h3><p>{t("Odanı oluştur, kodu paylaş, oyuna başla.")}</p><span className="card-cta">{t("Arkadaşını davet et ")}<ChevronRight size={15}/></span></div></button></div>}
        </>}
        {section==='learn'&&<div className="lesson-grid">{lessons.map((lesson,i)=><article className="lesson-card" key={t(lesson.title)}><div className="lesson-icon"><lesson.icon size={28}/></div><span className="eyebrow">{t(lesson.subtitle)}</span><h2>{t(lesson.title)}</h2><p>{t(lesson.text)}</p><div className="lesson-tip"><Lightbulb size={20}/><p>{t(lesson.tip)}</p></div><button className="secondary-button" onClick={()=>i===2?startPuzzle('fork'):navigate('play')}>{i===2?t("Taktikle pekiştir"):t("Tahtada dene")}<Play size={16}/></button></article>)}</div>}
        {section==='history'&&<div className="history-panel panel">{records.length?<><div className="history-heading"><h2>{t("Tamamlanan oyunlar")}</h2><span>{records.length}{t(" oyun · Bu cihazda saklanır")}</span></div>{records.map(record=><div className="history-row" key={record.id}><div className="history-icon"><Swords size={21}/></div><div><strong>{record.opponent}</strong><p>{t(record.result)}</p></div><span>{record.date}</span><button className="secondary-button" onClick={()=>download(record.pgn)}><Download size={16}/> PGN</button></div>)}</>:<div className="empty-history"><History size={42}/><h2>{t("İlk hikâyen henüz yazılmadı.")}</h2><p>{t("Tamamladığın oyunlar burada görünecek.")}</p><button className="primary-button" onClick={()=>navigate('play')}><Swords size={18}/>{t(" Oyun alanına dön")}</button></div>}</div>}
        {section==='leaderboard'&&<Leaderboard profile={profile} language={language}/>}
        <footer className="page-footer"><span>poychess <span>{t("Satranç hepimiz için.")}</span></span><div><ShieldCheck size={14}/>{t(" Ücretsiz. Reklamsız. Sadece satranç.")}</div></footer>
      </div>
    </main>
    {toast&&<div className="toast" role="status"><Check size={18}/>{t(toast)}</div>}
    {promotion&&<div className="modal-backdrop"><div className="modal promotion-modal" role="dialog" aria-modal="true" aria-label={t("Piyon terfisi")}><h2>{t("Bir taş seç")}</h2><p>{t("Piyonun son sıraya ulaştı.")}</p><div className="promotion-options">{['q','r','b','n'].map(p=><button key={p} aria-label={t('{piece} olarak terfi et',{piece:t(pieceNames[p])})} onClick={()=>{submitMove({...promotion,promotion:p});setPromotion(null);}}><Piece type={p} color={myColor}/></button>)}</div></div></div>}
    {modal&&<div className="modal-backdrop" onClick={()=>{if(modal!=='login-code')setModal(null);}}><div className="modal" role="dialog" aria-modal="true" aria-label={modal==='admin'?t('Yönetici paneli'):modal==='login-code'?t('Giriş kodun'):modal==='settings'?t('Ayarlar'):modal==='help'?t('Nasıl oynanır?'):modal==='profile'?t('Oyuncu profili · Dil · Ülke'):t('Oyun işlemi')} onClick={e=>e.stopPropagation()}><button className="modal-close icon-btn" disabled={modal==='login-code'} aria-label={t("Pencereyi kapat")} onClick={()=>setModal(null)}><X size={21}/></button>
      {modal==='coach'?<><CoachPicker value={coachId} onChange={chooseCoach} language={language}/><button className="primary-button" onClick={()=>setModal(null)}>{t('Tamam')}</button></>:modal==='admin'&&profile.admin===1?<AdminPlayers profile={profile} language={language}/>:modal==='login-code'?<><h2>{t('Giriş kodun')}</h2><p>{t('Bu kod parolan. Başka cihazda adın, soyadın ve bu kodla giriş yapabilirsin.')}</p><div className="account-code-value" dir="ltr">{loginCode}</div><p>{t('Kodu güvenli bir yere kaydet. Bu ekranda yalnızca şimdi gösterilir.')}</p><button type="button" className="secondary-button" onClick={()=>copy(loginCode)}><Copy size={17}/>{t('Kodu kopyala')}</button><button type="button" className="primary-button" onClick={()=>{setLoginCode('');setModal(null);}}>{t('Kodu kaydettim')}</button></>:modal==='profile'?<PlayerProfile onDeleted={profileDeleted} errorMessage={error} profile={profile} language={language} onLanguage={chooseLanguage} languageLoading={languageLoading} onSaved={profileSaved} onCancel={()=>{void chooseLanguage(profile.language);setModal(null);}}/>:modal==='settings'?<><div className="lesson-icon"><Settings2 size={25}/></div><h2>{t("Sana göre bir tahta.")}</h2><button className="secondary-button" onClick={()=>setModal("coach")}>{t("Eğitmenini seç")} · {coach.name}</button><button className="secondary-button" onClick={()=>setModal('profile')}>{t("Oyuncu profili · Dil · Ülke")}</button>{profile.admin===1&&<button className="secondary-button" onClick={()=>setModal('admin')}><ShieldCheck size={18}/>{t('Yönetici paneli')}</button>}<label className="setting-row">{t("Hamle sesleri")}<input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)}/></label><label className="setting-row">{t("Yasal hamleleri göster")}<input type="checkbox" checked={showLegal} onChange={e=>setShowLegal(e.target.checked)}/></label><label className="setting-row">{t("Mavi tahta teması")}<input type="checkbox" checked={blue} onChange={e=>setBlue(e.target.checked)}/></label><button className="primary-button" onClick={()=>setModal(null)}>{t("Tamam")}</button></>:modal==='help'?<><div className="lesson-icon"><BookOpen size={25}/></div><h2>{t("Bir hamleyle başla.")}</h2><p>{t("Taşını seç, sonra gitmek istediğin kareye dokun. Bilgisayarda sürükleyip bırakabilirsin. Noktalar yasal hamleleri gösterir.")}</p><p><strong>{t("Arkadaşınla:")}</strong>{t(" “Arkadaşınla” sekmesinde oda oluştur. Altı karakterli kodu diğer cihazda aynı sekmeye yazıp “Katıl” düğmesine bas.")}</p><p><strong>{t("Bilgisayarla:")}</strong>{t(" Süreyi, seviyeyi ve taş rengini seç, ardından oyuna başla. Süre devam ederken sayfadan ayrılmak saati durdurmaz.")}</p><p><strong>{t("Taktikler:")}</strong>{t(" Beyaz için en iyi devam yolunu bul. Takılırsan açıklamalı ipucunu aç.")}</p><button className="primary-button" onClick={()=>setModal(null)}>{t("Anladım, oynayalım")}</button></>:<><div className="lesson-icon"><Flag size={25}/></div><h2>{modal==='resign'?t("Oyunu terk etmek istiyor musun?"):t("Yeni bir sayfa açalım mı?")}</h2><p>{modal==='resign'?t("Mevcut oyun rakibinin galibiyetiyle sona erecek."):t("Bilgisayarla devam eden oyunun sona erecek ve yeni bir oyun başlayacak.")}</p><div className="modal-actions"><button className="secondary-button" onClick={()=>setModal(null)}>{t("Oyuna dön")}</button><button className="primary-button" onClick={()=>{if(modal==='new')newGame();else{if(room)void roomAction('resign');else setLocal(s=>({...s,active:false,result:`${myColor==='w'?'Siyah':'Beyaz'} kazandı. Oyunu terk ettin.`}));setModal(null);}}}>{modal==='new'?t("Yeni oyuna başla"):t("Terk et")}</button></div></>}
    </div></div>}
  </div>;
}

