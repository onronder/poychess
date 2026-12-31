'use client';
import { useMemo, useState } from 'react';
import { ChevronDown, LogIn } from 'lucide-react';
import { languages } from '@/lib/languages';
import { loadLocale, translate } from '@/lib/i18n';
import { countries, countryName, countryFlag, type Language, type Profile } from '@/lib/profile';
export default function AccountSignIn({language,onLanguage,onSaved,onCreate,initialName='',initialSurname='',initialCountry='',accountFound=false,languageLoading=false}:{language:Language;onLanguage:(language:Language)=>void;onSaved:(profile:Profile)=>void;onCreate:(name:string,surname:string,country:string)=>void;initialName?:string;initialSurname?:string;initialCountry?:string;accountFound?:boolean;languageLoading?:boolean}){
  const t=(text:string)=>translate(text,language);
  const [name,setName]=useState(initialName),[surname,setSurname]=useState(initialSurname),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [country,setCountry]=useState(initialCountry);
  const choices=useMemo(()=>countries.map(code=>({code,name:countryName(code,language)})).sort((a,b)=>a.name.localeCompare(b.name,language)),[language]);
  const [found,setFound]=useState(accountFound);
  function changeIdentity(setValue:(value:string)=>void,value:string){setValue(value);setFound(false);setCode('');setError('');}
  async function signIn(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{
      if(!found){
        const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'check-account',displayName:name,surname,country})});
        const data=await response.json() as {exists?:boolean;error?:string};
        if(!response.ok||typeof data.exists!=='boolean')throw new Error(data.error||'Giriş yapılamadı. Tekrar dene.');
        if(data.exists)setFound(true);else onCreate(name,surname,country);
        return;
      }
      const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',displayName:name,surname,country,code})});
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
    <div className="profile-form-heading"><LogIn size={25}/><div><h2>{t(found?'Hesabına giriş yap':'İlk hamlenden önce')}</h2><p>{t('Ad ve soyad')}</p></div></div>
    <label htmlFor="profile-language">{t('Dil')}</label><div className="profile-select"><select id="profile-language" value={language} onChange={e=>onLanguage(e.target.value as Language)}>{languages.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select><ChevronDown size={18}/></div>
    <label htmlFor="login-country">{t('Ülke')}</label><div className="profile-select"><select id="login-country" required disabled={busy} value={country} onChange={e=>changeIdentity(setCountry,e.target.value)}><option value="" disabled>{t('Ülkeni seç')}</option>{choices.map(c=><option key={c.code} value={c.code}>{countryFlag(c.code)} {c.name}</option>)}</select><ChevronDown size={18}/></div>
    <label htmlFor="login-name">{t('Adın veya takma adın')}</label><input id="login-name" autoComplete="username" disabled={busy} required minLength={2} maxLength={24} value={name} onChange={e=>changeIdentity(setName,e.target.value)}/>
    <label htmlFor="login-surname">{t('Soyadın (isteğe bağlı)')}</label><input id="login-surname" autoComplete="family-name" disabled={busy} maxLength={40} value={surname} onChange={e=>changeIdentity(setSurname,e.target.value)}/>
    {found&&<><p role="status">{t('Bu bilgilerle bir hesap var. 6 haneli kodunla giriş yap.')}</p><label htmlFor="login-code">{t('6 haneli giriş kodu')}</label><input id="login-code" autoFocus type="password" inputMode="numeric" autoComplete="current-password" disabled={busy} pattern="[0-9]{6}" required minLength={6} maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></>}
    {error&&<p className="error-text" role="alert">{t(error)}</p>}
    <button type="submit" className="primary-button" disabled={busy||languageLoading}>{t(busy?(found?'Giriş yapılıyor…':'Kontrol ediliyor…'):(found?'Hesabına giriş yap':'Devam et'))}</button>
    {found&&<p className="profile-device-note">{t('Kodunu kaybettiysen hesabının açık olduğu cihazdan yeni kod oluştur.')}</p>}
  </form>;
}
