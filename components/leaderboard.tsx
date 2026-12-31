'use client';
import { useEffect, useState } from 'react';
import { translate } from '@/lib/i18n';
import { ChevronDown, RefreshCw, Trophy } from 'lucide-react';
import { countryFlag, countryName, type Language, type Profile } from '@/lib/profile';
type Entry={id:string;name:string;country:string;rating:number;games:number;wins:number;draws:number;losses:number;rank:number};
export default function Leaderboard({profile,language}:{profile:Profile;language:Language}) {
  const t=(text:string)=>translate(text,language);
  const [country,setCountry]=useState(''),[refresh,setRefresh]=useState(0);
  const [data,setData]=useState<{players:Entry[];me:Entry|null}|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(true);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError(false);
    fetch('/api/leaderboard'+(country?'?country='+country:''),{headers:{'X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},signal:controller.signal})
      .then(async r=>{if(!r.ok)throw new Error();return r.json() as Promise<{players:Entry[];me:Entry|null}>;}).then(result=>{setData(result);setLoading(false);}).catch(()=>{if(!controller.signal.aborted){setError(true);setLoading(false);}});
    return()=>controller.abort();
  },[country,refresh]);
  function row(p:Entry){return <tr key={p.id} className={p.id===profile.id?'leader-me':''}><td><span className={'rank rank-'+p.rank}>{p.rank<=3?<Trophy size={19}/>:null}{p.rank}</span></td><th scope="row"><span className="leader-name"><bdi>{p.name}</bdi>{p.id===profile.id&&<small>{t("SEN")}</small>}</span><span className="leader-country">{countryFlag(p.country)} {countryName(p.country,language)}</span></th><td className="elo-value">{p.rating}</td><td>{p.games}</td><td className="leader-record">{p.wins} / {p.draws} / {p.losses}</td></tr>;}
  return <section className="leaderboard">
    <div className="rating-cards"><div><span>{t("Elo puanın")}</span><strong>{data?.me?.rating??profile.rating}</strong><small>{t("PoyChess puanı")}</small></div><div><span>{t("Sıralaman")}</span><strong>{data?.me?'#'+data.me.rank:'—'}</strong><small>{t("Maç tamamlayan oyuncular arasında")}</small></div><div><span>{t("Puanlı maçlar")}</span><strong>{data?.me?.games??profile.games}</strong><small>{t("Oyna, öğren, geliş")}</small></div></div>
    <div className="panel leaderboard-panel"><div className="leaderboard-toolbar"><div><Trophy size={22}/><h2>{t("Liderlik tablosu")}</h2></div><div><div className="profile-select"><select aria-label={t("Sıralama bölgesi")} value={country} onChange={e=>setCountry(e.target.value)}><option value="">{t("Dünya geneli")}</option><option value={profile.country}>{countryName(profile.country,language)}</option></select><ChevronDown size={17}/></div><button className="icon-btn" aria-label={t("Liderlik tablosunu yenile")} disabled={loading} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={19}/></button></div></div>
      {loading?<p className="leaderboard-message" role="status">{t("Sıralama yükleniyor…")}</p>:error?<div className="leaderboard-message" role="alert"><p>{t("Liderlik tablosu yüklenemedi.")}</p><button className="secondary-button" onClick={()=>setRefresh(n=>n+1)}>{t("Tekrar dene")}</button></div>:!data?.players.length?<div className="leaderboard-message"><Trophy size={40}/><h3>{t("İlk sıra seni bekliyor.")}</h3><p>{t("Bir arkadaş maçını tamamla, liderlik tablosunda yerini al.")}</p></div>:<div className="leaderboard-scroll"><table><caption className="sr-only">{t("En iyi 50 PoyChess oyuncusu")}</caption><thead><tr><th scope="col">#</th><th scope="col">{t("Oyuncu")}</th><th scope="col">Elo</th><th scope="col">{t("Maç")}</th><th scope="col" className="leader-record">{t("G / B / M")}</th></tr></thead><tbody>{data.players.map(row)}{data.me&&!data.players.some(p=>p.id===data.me!.id)&&row(data.me)}</tbody></table></div>}
    </div><p className="rating-explainer">{t("100 Elo ile başlarsın. İki farklı oyuncunun standart maçları puanını etkiler; bot, taktik ve eski özel kurallı maçlar etkilemez. Galibiyet +5 Elo, mağlubiyet −3 Elo getirir. Beraberlikte puan değişmez. Bu puan PoyChess’e aittir, resmî federasyon puanı değildir.")}</p>
  </section>;
}
