'use client';
import { useState } from 'react';
import { ChevronDown, LogIn } from 'lucide-react';
import { languages } from '@/lib/languages';
import { loadLocale, translate } from '@/lib/i18n';
import type { Language, Profile } from '@/lib/profile';
export default function AccountSignIn({language,onLanguage,onSaved,onBack}:{language:Language;onLanguage:(language:Language)=>void;onSaved:(profile:Profile)=>void;onBack:()=>void}){
  const t=(text:string)=>translate(text,language);
  const [name,setName]=useState(''),[surname,setSurname]=useState(''),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function signIn(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{
      const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',displayName:name,surname,code})});
      const data=await response.json() as {profile:Profile;token:string;error?:string};
      if(!response.ok)throw new Error(data.error||'Giriş yapılamadı. Tekrar dene.');
      await loadLocale(data.profile.language);
      localStorage.setItem('poychess-profile-token',data.token);
      localStorage.setItem('poychess-name',data.profile.displayName);
      localStorage.setItem('poychess-family-name',data.profile.surname);
      localStorage.setItem('poychess-language',data.profile.language);
      setCode('');onSaved(data.profile);
    }catch(e){setError(e instanceof Error?e.message:'Giriş yapılamadı. Tekrar dene.');}finally{setBusy(false);}
  }
  return <form className="profile-form" onSubmit={signIn}>
    <div className="profile-form-heading"><LogIn size={25}/><div><h2>{t('Hesabına giriş yap')}</h2><p>{t('Ad ve soyad')}</p></div></div>
    <label htmlFor="profile-language">{t('Dil')}</label><div className="profile-select"><select id="profile-language" value={language} onChange={e=>onLanguage(e.target.value as Language)}>{languages.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select><ChevronDown size={18}/></div>
    <label htmlFor="login-name">{t('Adın veya takma adın')}</label><input id="login-name" autoComplete="username" required minLength={2} maxLength={24} value={name} onChange={e=>setName(e.target.value)}/>
    <label htmlFor="login-surname">{t('Soyadın (isteğe bağlı)')}</label><input id="login-surname" autoComplete="family-name" maxLength={40} value={surname} onChange={e=>setSurname(e.target.value)}/>
    <label htmlFor="login-code">{t('6 haneli giriş kodu')}</label><input id="login-code" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{6}" required minLength={6} maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/>
    {error&&<p className="error-text" role="alert">{t(error)}</p>}
    <button type="submit" className="primary-button" disabled={busy}>{t(busy?'Giriş yapılıyor…':'Hesabına giriş yap')}</button>
    <button type="button" className="text-button" disabled={busy} onClick={onBack}>{t('Yeni hesap oluştur')}</button>
    <p className="profile-device-note">{t('Kodunu kaybettiysen hesabının açık olduğu cihazdan yeni kod oluştur.')}</p>
  </form>;
}
