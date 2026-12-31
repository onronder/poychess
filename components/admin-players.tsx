'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { translate } from '@/lib/i18n';
import { countryFlag, countryName, type Language, type Profile } from '@/lib/profile';
type Entry={id:string;name:string;country:string;rating:number;games:number};
export default function AdminPlayers({profile,language}:{profile:Profile;language:Language}){
  const t=(s:string)=>translate(s,language);
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0);
  const [data,setData]=useState<{players:Entry[];total:number}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [selected,setSelected]=useState<Entry|null>(null),[code,setCode]=useState(''),[checked,setChecked]=useState(false),[deleting,setDeleting]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    fetch('/api/admin/players?'+new URLSearchParams({q:search,offset:String(offset)}),{headers:{'X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},signal:controller.signal})
      .then(async response=>{const result=await response.json() as {players:Entry[];total:number;error?:string};if(!response.ok)throw new Error(result.error);return result;})
      .then(result=>{setData(result);setLoading(false);})
      .catch(e=>{if(!controller.signal.aborted){setError(e.message||'Bağlantı kurulamadı. Tekrar dene.');setLoading(false);}});
    return()=>controller.abort();
  },[search,offset,refresh]);
  function cancel(){setSelected(null);setCode('');setChecked(false);setError('');}
  async function remove(event:React.FormEvent){
    event.preventDefault();if(!selected||!checked||deleting)return;
    setDeleting(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/admin/players',{method:'DELETE',headers:{'Content-Type':'application/json','X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},body:JSON.stringify({playerId:selected.id,currentCode:code,confirm:true})});
      const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error||'Hesap silinemedi. Tekrar dene.');
      cancel();setNotice('Hesap silindi.');setOffset(0);setRefresh(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:'Hesap silinemedi. Tekrar dene.');setCode('');}finally{setDeleting(false);}
  }
  return <section className="admin-players">
    <div className="profile-form-heading"><ShieldCheck size={25}/><h2>{t('Yönetici paneli')}</h2></div>
    {notice&&<p role="status">{t(notice)}</p>}
    {error&&<p className="error-text" role="alert">{t(error)}</p>}
    {selected?<form className="profile-form admin-confirm" onSubmit={remove}>
      <h3>{t('Seçili hesabı sil')}</h3><p><strong><bdi>{selected.name}</bdi></strong> · {countryFlag(selected.country)} {countryName(selected.country,language)} · {selected.rating} Elo</p>
      <p>{t('Bu hesap kalıcı olarak silinir. Tüm oturumları kapanır ve devam eden maçları puansız kapatılır. Bu işlem geri alınamaz.')}</p>
      <label htmlFor="admin-code">{t('Mevcut giriş kodu')}</label><input id="admin-code" type="password" inputMode="numeric" autoComplete="current-password" required minLength={6} maxLength={6} pattern="[0-9]{6}" value={code} disabled={deleting} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/>
      <label className="delete-account-check"><input type="checkbox" checked={checked} disabled={deleting} onChange={e=>setChecked(e.target.checked)}/><span>{t('Silmeyi onaylıyorum.')}</span></label>
      <div className="delete-account-actions"><button type="button" className="secondary-button" disabled={deleting} onClick={cancel}>{t('Vazgeç')}</button><button type="submit" className="danger-button" disabled={!checked||code.length!==6||deleting}>{t(deleting?'Siliniyor…':'Seçili hesabı sil')}</button></div>
    </form>:<>
      <form className="admin-search" onSubmit={e=>{e.preventDefault();setSearch(query.trim());setOffset(0);setRefresh(n=>n+1);}}><label className="sr-only" htmlFor="admin-search">{t('Oyuncu ara')}</label><input id="admin-search" maxLength={24} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Oyuncu ara')}/><button type="submit" className="secondary-button">{t('Oyuncu ara')}</button><button type="button" className="icon-btn" aria-label={t('Tekrar dene')} onClick={()=>setRefresh(n=>n+1)} disabled={loading}><RefreshCw size={18}/></button></form>
      {loading?<p role="status">{t('Oyuncular yükleniyor…')}</p>:data&&!data.players.length?<p>{t('Oyuncu bulunamadı.')}</p>:<div className="admin-list">{data?.players.map(p=><div className="admin-player" key={p.id}><div><strong><bdi>{p.name}</bdi></strong><span>{countryFlag(p.country)} {countryName(p.country,language)} · {p.rating} Elo</span></div>{p.id===profile.id?<span>{t('SEN')}</span>:<button type="button" className="delete-account-link" onClick={()=>{setSelected(p);setChecked(false);setCode('');setError('');setNotice('');}}>{t('Hesabı sil')}</button>}</div>)}</div>}
      <div className="admin-pagination"><button type="button" className="icon-btn" aria-label={t('Önceki sayfa')} disabled={loading||offset===0} onClick={()=>setOffset(n=>Math.max(0,n-25))}><ChevronLeft size={20}/></button><span>{Math.floor(offset/25)+1} / {Math.max(1,Math.ceil((data?.total||0)/25))}</span><button type="button" className="icon-btn" aria-label={t('Sonraki sayfa')} disabled={loading||offset+25>=(data?.total||0)} onClick={()=>setOffset(n=>n+25)}><ChevronRight size={20}/></button></div>
    </>}
  </section>;
}
