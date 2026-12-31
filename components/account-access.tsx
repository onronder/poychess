'use client';
import { useState } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { translate } from '@/lib/i18n';
import type { Language, Profile } from '@/lib/profile';
export default function AccountAccess({profile,language,disabled,onCode,onLogout}:{profile:Profile;language:Language;disabled:boolean;onCode:(code:string)=>void;onLogout:()=>void}){
  const t=(text:string)=>translate(text,language);
  const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function action(kind:'renew-code'|'logout'){
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json','X-Profile-Token':localStorage.getItem('poychess-profile-token')||''},body:JSON.stringify({action:kind,confirm:true})});
      const data=await response.json() as {loginCode?:string;loggedOut?:boolean;error?:string};
      if(!response.ok)throw new Error(data.error||'Giriş yapılamadı. Tekrar dene.');
      if(kind==='logout'&&data.loggedOut)onLogout();else if(data.loginCode)onCode(data.loginCode);else throw new Error('Kod oluşturulamadı. Tekrar dene.');
    }catch(e){setError(e instanceof Error?e.message:'Giriş yapılamadı. Tekrar dene.');}finally{setBusy(false);}
  }
  return <div className="account-access">
    <h3><KeyRound size={18}/>{t('6 haneli giriş kodu')}</h3>
    <p>{t(profile.hasLoginCode?'Kodunu kaybettiysen hesabının açık olduğu cihazdan yeni kod oluştur.':'Hesabın açık olan cihazda profil ayarlarından giriş kodu oluşturabilirsin.')}</p>
    {!profile.hasLoginCode?<button type="submit" disabled={disabled||busy} className="secondary-button">{t('Giriş kodu oluştur')}</button>:confirm?<div><p>{t('Eski kodun geçersiz olur. Yeni kod oluşturulsun mu?')}</p><div className="account-access-actions"><button type="button" disabled={disabled||busy} className="secondary-button" onClick={()=>setConfirm(false)}>{t('Vazgeç')}</button><button type="button" disabled={disabled||busy} className="primary-button" onClick={()=>action('renew-code')}>{t(busy?'Kod oluşturuluyor…':'Yeni kod oluştur')}</button></div></div>:<button type="button" disabled={disabled||busy} className="secondary-button" onClick={()=>setConfirm(true)}>{t('Yeni giriş kodu oluştur')}</button>}
    {error&&<p className="error-text" role="alert">{t(error)}</p>}
    <button type="button" className="text-button" disabled={disabled||busy} onClick={()=>action('logout')}><LogOut size={16}/>{t('Çıkış yap')}</button>
  </div>;
}
