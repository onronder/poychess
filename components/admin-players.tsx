'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock3, RefreshCw, ShieldCheck } from 'lucide-react';
import { translate } from '@/lib/i18n';
import { countryFlag, countryName, type Language, type Profile } from '@/lib/profile';
type Entry={id:string;name:string;surname:string;country:string;rating:number;games:number;playMs:number;trackingSince:number|null;bannedAt:number|null;banReason:string|null};
const duration=(ms:number)=>{const n=Math.floor(ms/1000);return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(n=>String(n).padStart(2,'0')).join(':');};
export default function AdminPlayers({profile,language}:{profile:Profile;language:Language}){
  const t=(s:string)=>translate(s,language);
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0);
  const [data,setData]=useState<{players:Entry[];total:number}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [selected,setSelected]=useState<Entry|null>(null),[action,setAction]=useState<'delete'|'ban'|'unban'|null>(null),[reason,setReason]=useState('');
  const [code,setCode]=useState(''),[checked,setChecked]=useState(false),[saving,setSaving]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');
    fetch('/api/admin/dashboard?'+new URLSearchParams({q:search,offset:String(offset)}),{cache:'no-store',headers:{'X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},signal:controller.signal})
      .then(async response=>{const result=await response.json() as {players:Entry[];total:number;error?:string};if(!response.ok)throw new Error(result.error);return result;})
      .then(result=>{setData(result);setLoading(false);})
      .catch(e=>{if(!controller.signal.aborted){setError(e.message||'Bağlantı kurulamadı. Tekrar dene.');setLoading(false);}});
    return()=>controller.abort();
  },[search,offset,refresh]);
  function cancel(){setSelected(null);setAction(null);setCode('');setChecked(false);setReason('');setError('');}
  async function submit(event:React.FormEvent){
    event.preventDefault();if(!selected||!action||!checked||saving)return;
    setSaving(true);setError('');setNotice('');
    try{
      const response=await fetch('/api/admin/players',{method:action==='delete'?'DELETE':'PATCH',headers:{'Content-Type':'application/json','X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},body:JSON.stringify({playerId:selected.id,currentCode:code,confirm:true,action,reason})});
      const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error||'İşlem tamamlanamadı.');
      setNotice(action==='delete'?'Hesap silindi.':action==='ban'?'Hesap banlandı.':'Ban kaldırıldı.');cancel();setOffset(0);setRefresh(n=>n+1);
    }catch(e){setError(e instanceof Error?e.message:'İşlem tamamlanamadı.');setCode('');}finally{setSaving(false);}
  }
  const actionTitle=action==='delete'?'Seçili hesabı sil':action==='ban'?'Hesabı banla':'Banı kaldır';
  return <section className="admin-players">
    <div className="profile-form-heading"><ShieldCheck size={25}/><h2>{t('Yönetici paneli')}</h2></div>
    {notice&&<p className="admin-notice" role="status">{t(notice)}</p>}
    {error&&<p className="error-text" role="alert">{t(error)}</p>}
    {selected?<div className="admin-details">
      <h3><bdi>{selected.name}</bdi> <span className={selected.bannedAt?'admin-status banned':'admin-status'}>{t(selected.bannedAt?'Banlı':'Aktif')}</span></h3>
      <dl><div><dt>{t('Adın veya takma adın')}</dt><dd><bdi>{selected.name}</bdi></dd></div><div><dt>{t('Soyadın (isteğe bağlı)')}</dt><dd><bdi>{selected.surname||'—'}</bdi></dd></div><div><dt>{t('Ülke')}</dt><dd>{countryFlag(selected.country)} {countryName(selected.country,language)}</dd></div><div><dt>Elo</dt><dd>{selected.rating}</dd></div><div><dt>{t('Oynama süresi')}</dt><dd dir="ltr">{selected.trackingSince?duration(selected.playMs):t('Henüz ölçülmedi')}</dd></div></dl>
      {selected.bannedAt&&<p className="admin-ban-reason"><strong>{t('Ban nedeni')}:</strong> {selected.banReason}</p>}
      {action?<form className="profile-form admin-confirm" onSubmit={submit}>
        <h3>{t(actionTitle)}</h3><p>{t(action==='delete'?'Bu hesap kalıcı olarak silinir. Tüm oturumları kapanır ve devam eden maçları puansız kapatılır. Bu işlem geri alınamaz.':action==='ban'?'Oturumlar ve devam eden maçlar kapatılır. Hesap ve Elo korunur. Banı daha sonra kaldırabilirsin.':'Oyuncu mevcut giriş koduyla yeniden giriş yapabilir.')}</p>
        {action==='ban'&&<><label htmlFor="admin-reason">{t('Ban nedeni')}</label><input id="admin-reason" required maxLength={200} value={reason} disabled={saving} onChange={e=>setReason(e.target.value)}/></>}
        <label htmlFor="admin-code">{t('Mevcut giriş kodu')}</label><input id="admin-code" type="password" inputMode="numeric" autoComplete="current-password" required minLength={6} maxLength={6} pattern="[0-9]{6}" value={code} disabled={saving} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/>
        <label className="delete-account-check"><input type="checkbox" checked={checked} disabled={saving} onChange={e=>setChecked(e.target.checked)}/><span>{t(action==='delete'?'Silmeyi onaylıyorum.':'İşlemi onaylıyorum.')}</span></label>
        <div className="delete-account-actions"><button type="button" className="secondary-button" disabled={saving} onClick={()=>{setAction(null);setCode('');setChecked(false);setError('');}}>{t('Vazgeç')}</button><button type="submit" className={action==='unban'?'primary-button':'danger-button'} disabled={!checked||code.length!==6||saving}>{t(saving?'Kaydediliyor…':actionTitle)}</button></div>
      </form>:<div className="admin-detail-actions">{selected.id!==profile.id&&<><button type="button" className="secondary-button" onClick={()=>setAction(selected.bannedAt?'unban':'ban')}>{t(selected.bannedAt?'Banı kaldır':'Hesabı banla')}</button><button type="button" className="delete-account-link" onClick={()=>setAction('delete')}>{t('Hesabı sil')}</button></>}<button type="button" className="secondary-button" onClick={cancel}>{t('Vazgeç')}</button></div>}
    </div>:<>
      <form className="admin-search" onSubmit={e=>{e.preventDefault();setSearch(query.trim());setOffset(0);setRefresh(n=>n+1);}}><label className="sr-only" htmlFor="admin-search">{t('Oyuncu ara')}</label><input id="admin-search" maxLength={64} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Ad ve soyad')}/><button type="submit" className="secondary-button">{t('Oyuncu ara')}</button><button type="button" className="icon-btn" aria-label={t('Tekrar dene')} onClick={()=>setRefresh(n=>n+1)} disabled={loading}><RefreshCw size={18}/></button></form>
      {loading?<p role="status">{t('Oyuncular yükleniyor…')}</p>:data&&!data.players.length?<p>{t('Oyuncu bulunamadı.')}</p>:<div className="admin-list">{data?.players.map(p=><div className="admin-player" key={p.id}><div><strong><bdi>{p.name}</bdi>{p.id===profile.id&&<> · {t('SEN')}</>}</strong><span><bdi>{p.surname||'—'}</bdi> · {countryFlag(p.country)} {countryName(p.country,language)} · {p.rating} Elo</span><span className="admin-time"><Clock3 size={14}/>{t('Oynama süresi')}: <bdi>{p.trackingSince?duration(p.playMs):t('Henüz ölçülmedi')}</bdi></span><span className={p.bannedAt?'admin-status banned':'admin-status'}>{t(p.bannedAt?'Banlı':'Aktif')}</span></div><button type="button" className="secondary-button" onClick={()=>{setSelected(p);setAction(null);setChecked(false);setCode('');setError('');setNotice('');}}>{t('Hesabı yönet')}</button></div>)}</div>}
      <div className="admin-pagination"><button type="button" className="icon-btn" aria-label={t('Önceki sayfa')} disabled={loading||offset===0} onClick={()=>setOffset(n=>Math.max(0,n-25))}><ChevronLeft size={20}/></button><span>{Math.floor(offset/25)+1} / {Math.max(1,Math.ceil((data?.total||0)/25))}</span><button type="button" className="icon-btn" aria-label={t('Sonraki sayfa')} disabled={loading||offset+25>=(data?.total||0)} onClick={()=>setOffset(n=>n+25)}><ChevronRight size={20}/></button></div>
    </>}
    <p className="admin-time-note">{t('Süre, güncellemeden sonraki bot ve çevrim içi maçlarda oyun ekranı açıkken yaklaşık olarak ölçülür. Eski süreler dahil değildir.')} <bdi>HH:MM:SS</bdi></p>
  </section>;
}
