'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import AccountSignIn from './account-sign-in';
import AccountAccess from './account-access';
import { languages, languageDirection } from '@/lib/languages';
import { translate } from '@/lib/i18n';
import { ChevronDown, Globe2, ShieldCheck, Swords, Trash2 } from 'lucide-react';
import { countries, countryName, countryFlag, type Language, type Profile } from '@/lib/profile';
export default function PlayerProfile({profile,language,onLanguage,onSaved,onCancel,onDeleted,languageLoading=false,errorMessage='',coachPicker}:{profile:Profile|null;language:Language;onLanguage:(language:Language)=>void;onSaved:(profile:Profile,code?:string)=>void;onCancel?:()=>void;onDeleted?:()=>void;languageLoading?:boolean;errorMessage?:string;coachPicker?:React.ReactNode}) {
  const t=(text:string)=>translate(text,language);
  const [name,setName]=useState(profile?.displayName||'');
  const [surname,setSurname]=useState(()=>profile?.surname||(typeof window==='undefined'?'':localStorage.getItem('poychess-family-name')||''));
  const [signIn,setSignIn]=useState(true),[accountFound,setAccountFound]=useState(false),[currentCode,setCurrentCode]=useState('');
  const [country,setCountry]=useState(profile?.country||'');
  const identityChanged=!!profile?.hasLoginCode&&(name!==profile.displayName||surname!==profile.surname||country!==profile.country);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [confirmDelete,setConfirmDelete]=useState(false),[deleteChecked,setDeleteChecked]=useState(false),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState('');
  const cancelDelete=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if(confirmDelete)cancelDelete.current?.focus();},[confirmDelete]);
  const choices=useMemo(()=>countries.map(code=>({code,name:countryName(code,language)})).sort((a,b)=>a.name.localeCompare(b.name,language)),[language]);
  async function save(event:React.FormEvent) {
    if(deleting){event.preventDefault();return;}
    event.preventDefault();setBusy(true);setError('');
    try {
      const token=localStorage.getItem('poychess-profile-token')||'';
      const response=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json',...(token?{'X-Profile-Token':token}:{})},body:JSON.stringify({displayName:name,surname,country,language,currentCode})});
      const data=await response.json() as {profile:Profile;token?:string;loginCode?:string;error?:string};
      if(!profile&&response.status===409){setAccountFound(true);setSignIn(true);return;}
      if(!response.ok)throw new Error(data.error||'Profil kaydedilemedi. Tekrar dene.');
      if(data.token)localStorage.setItem('poychess-profile-token',data.token);
      localStorage.setItem('poychess-family-name',surname.trim());
      localStorage.setItem('poychess-language',language);
      localStorage.setItem('poychess-name',data.profile.displayName);
      onSaved(data.profile,data.loginCode);
    }catch(e){setError(e instanceof Error?e.message:(t("Bağlantı kurulamadı. Tekrar dene.")));}finally{setBusy(false);}
  }
  async function deleteAccount(){
    if(!profile||!onDeleted||!deleteChecked||busy||deleting)return;
    setDeleting(true);setDeleteError('');
    try{
      const response=await fetch('/api/profile',{method:'DELETE',headers:{'Content-Type':'application/json','X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},body:JSON.stringify({confirm:true})});
      const data=await response.json() as {deleted?:boolean;error?:string};
      if(!response.ok||!data.deleted)throw new Error(data.error||'Hesap silinemedi. Tekrar dene.');
      onDeleted();
    }catch(e){setDeleteError(e instanceof Error?e.message:'Hesap silinemedi. Tekrar dene.');setDeleting(false);}
  }
  return <section dir={languageDirection(language)} className={onCancel?'profile-editor':'welcome-screen'}>
    {!onCancel&&<div className="welcome-story"><a href="/" className="welcome-brand">♞ poy<span>chess</span></a><span className="eyebrow">{t("YENİ HAMLELERİN BURADA BAŞLIYOR")}</span><h1><>{t('Senin tahtan.')}<br/>{t('Senin hikâyen.')}</></h1><p>{t("Arkadaşlarınla oyna, PoyBot’a meydan oku ve liderlik tablosunda kendi yerini bul.")}</p><div className="welcome-chess" aria-hidden="true"><span>♜</span><span>♞</span><span>♝</span><span>♛</span><span>♚</span><span>♝</span><span>♞</span><span>♜</span></div><div className="welcome-stats"><div><strong>100</strong><span>{t("Başlangıç Elo’su")}</span></div><div><strong>2</strong><span>{t("Cihaz, aynı oyun")}</span></div><div><strong>∞</strong><span>{t("Yeni olasılık")}</span></div></div>{coachPicker}</div>}
    {signIn&&!profile?<AccountSignIn language={language} onLanguage={onLanguage} onSaved={onSaved} initialName={name} initialSurname={surname} initialCountry={country} accountFound={accountFound} languageLoading={languageLoading} onCreate={(nextName,nextSurname,nextCountry)=>{setName(nextName);setSurname(nextSurname);setCountry(nextCountry);setError('');setAccountFound(false);setSignIn(false);}}/>:<form className="profile-form" onSubmit={save}>
      <div className="profile-form-heading"><Globe2 size={25}/><div><h2>{onCancel?(t("Oyuncu profilin")):(t("İlk hamlenden önce"))}</h2><p>{t("Tahtada nasıl görüneceğini seç.")}</p></div></div>
      <label htmlFor="profile-language">{t("Dil")}</label><div className="profile-select"><select aria-busy={languageLoading} id="profile-language" value={language} onChange={e=>onLanguage(e.target.value as Language)}>{languages.map(item=><option key={item.code} value={item.code} lang={item.code}>{item.name}</option>)}</select><ChevronDown size={18}/></div>
      <label htmlFor="profile-country">{t("Ülke")}</label><div className="profile-select"><select id="profile-country" required value={country} onChange={e=>setCountry(e.target.value)}><option value="" disabled>{t("Ülkeni seç")}</option>{choices.map(c=><option key={c.code} value={c.code}>{countryFlag(c.code)} {c.name}</option>)}</select><ChevronDown size={18}/></div>
      <label htmlFor="profile-name">{t("Adın veya takma adın")}</label><input id="profile-name" required minLength={2} maxLength={24} autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)} placeholder={t("Sana nasıl seslenelim?")}/>
      <label htmlFor="profile-surname">{t("Soyadın (isteğe bağlı)")}</label><input id="profile-surname" maxLength={40} autoComplete="off" value={surname} onChange={e=>setSurname(e.target.value)} placeholder={t("Boş bırakabilirsin")}/>
      {identityChanged&&<><label htmlFor="current-code">{t('Mevcut giriş kodu')}</label><input id="current-code" type="password" inputMode="numeric" autoComplete="current-password" required pattern="[0-9]{6}" minLength={6} maxLength={6} value={currentCode} onChange={e=>setCurrentCode(e.target.value.replace(/\D/g,''))}/><p className="profile-device-note">{t('Profil bilgilerini değiştirmek için mevcut giriş kodunu gir.')}</p></>}
      <p className="profile-privacy"><ShieldCheck size={18}/><span>{t("Ad, ülke ve Elo herkese açıktır. Soyad ve oynama süresi yalnızca sana ve yöneticiye açıktır. Gerçek adını kullanman gerekmez.")}</span></p>
      {profile&&<p className="profile-device-note">{t('Oynama süresi')}: {profile.trackingSince?<bdi>{[Math.floor((profile.playMs||0)/3600000),Math.floor((profile.playMs||0)/60000)%60,Math.floor((profile.playMs||0)/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')}</bdi>:t('Henüz ölçülmedi')}</p>}
      {(error||errorMessage)&&<p className="error-text" role="alert">{t(error||errorMessage)}</p>}
      <button className="primary-button" disabled={busy||languageLoading||deleting} type="submit"><Swords size={19}/>{busy?(t("Kaydediliyor…")):onCancel?(t("Profili kaydet")):(t("PoyChess’e katıl"))}</button>
      {onCancel&&<button type="button" className="text-button" disabled={deleting} onClick={onCancel}>{t("Vazgeç")}</button>}
      <p className="profile-device-note">{t("Oyuncu bilgilerin ve Elo puanın cihazlar arasında korunur. Oyun geçmişi ve taktik ilerlemesi bu cihazda saklanır.")}</p>
      {!profile&&<button type="button" className="text-button" disabled={busy} onClick={()=>{setAccountFound(false);setSignIn(true);}}>{t('Vazgeç')}</button>}
      {profile&&onDeleted&&<AccountAccess profile={profile} language={language} disabled={busy||deleting||languageLoading} onCode={code=>onSaved({...profile,hasLoginCode:true},code)} onLogout={onDeleted}/>}
      {profile&&onDeleted&&<div className="delete-account-section">
        {!confirmDelete?<button type="button" className="delete-account-link" disabled={busy||languageLoading} onClick={()=>{setDeleteError('');setDeleteChecked(false);setConfirmDelete(true);}}><Trash2 size={18}/>{t('Hesabı sil')}</button>:<div className="delete-account-confirm" role="group" aria-labelledby="delete-account-title" aria-describedby="delete-account-description" aria-busy={deleting}>
          <h3 id="delete-account-title">{t('Hesabını silmek istiyor musun?')}</h3>
          <p id="delete-account-description">{t('Profilin, Elo puanın ve bu cihazdaki oyun verilerin kalıcı olarak silinir. Tamamlanan maçlarda rakiplerinin puanları korunur. Bu işlem geri alınamaz.')}</p>
          <p>{t('Önce devam eden çevrim içi maçını bitir veya terk et.')}</p>
          <label className="delete-account-check"><input type="checkbox" checked={deleteChecked} disabled={deleting} onChange={e=>setDeleteChecked(e.target.checked)}/><span>{t('Silmeyi onaylıyorum.')}</span></label>
          {deleteError&&<p className="error-text" role="alert">{t(deleteError)}</p>}
          <div className="delete-account-actions"><button ref={cancelDelete} type="button" className="secondary-button" disabled={deleting} onClick={()=>setConfirmDelete(false)}>{t('Vazgeç')}</button><button type="button" className="danger-button" disabled={!deleteChecked||deleting||busy||languageLoading} onClick={deleteAccount}>{t(deleting?'Siliniyor…':'Evet, hesabımı sil')}</button></div>
        </div>}
      </div>}
    </form>}
  </section>;
}
