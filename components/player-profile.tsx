'use client';
import { useMemo, useState } from 'react';
import { ChevronDown, Globe2, ShieldCheck, Swords } from 'lucide-react';
import { countries, countryName, countryFlag, type Language, type Profile } from '@/lib/profile';
export default function PlayerProfile({profile,language,onLanguage,onSaved,onCancel}:{profile:Profile|null;language:Language;onLanguage:(language:Language)=>void;onSaved:(profile:Profile)=>void;onCancel?:()=>void}) {
  const en=language==='en';
  const [name,setName]=useState(profile?.displayName||'');
  const [surname,setSurname]=useState(()=>typeof window==='undefined'?'':localStorage.getItem('poychess-family-name')||'');
  const [country,setCountry]=useState(profile?.country||'');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const choices=useMemo(()=>countries.map(code=>({code,name:countryName(code,language)})).sort((a,b)=>a.name.localeCompare(b.name,language)),[language]);
  async function save(event:React.FormEvent) {
    event.preventDefault();setBusy(true);setError('');
    try {
      const token=localStorage.getItem('poychess-profile-token')||'';
      const response=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json',...(token?{'X-Profile-Token':token}:{})},body:JSON.stringify({displayName:name,country,language})});
      const data=await response.json() as {profile:Profile;token?:string;error?:string};
      if(!response.ok)throw new Error(en?(response.status===400?'Enter a name of 2–24 characters and choose a country.':'Your profile could not be saved. Please try again.'):data.error);
      if(data.token)localStorage.setItem('poychess-profile-token',data.token);
      localStorage.setItem('poychess-family-name',surname.trim());
      localStorage.setItem('poychess-language',language);
      localStorage.setItem('poychess-name',data.profile.displayName);
      onSaved(data.profile);
    }catch(e){setError(e instanceof Error?e.message:(en?'Connection failed. Try again.':'Bağlantı kurulamadı. Tekrar dene.'));}finally{setBusy(false);}
  }
  return <section className={onCancel?'profile-editor':'welcome-screen'}>
    {!onCancel&&<div className="welcome-story"><a href="/" className="welcome-brand">♞ poy<span>chess</span></a><span className="eyebrow">{en?'YOUR NEXT MOVE STARTS HERE':'YENİ HAMLELERİN BURADA BAŞLIYOR'}</span><h1>{en?<>Your board.<br/>Your story.</>:<>Senin tahtan.<br/>Senin hikâyen.</>}</h1><p>{en?'Play with friends, challenge PoyBot and build your own place on the leaderboard.':'Arkadaşlarınla oyna, PoyBot’a meydan oku ve liderlik tablosunda kendi yerini bul.'}</p><div className="welcome-chess" aria-hidden="true"><span>♜</span><span>♞</span><span>♝</span><span>♛</span><span>♚</span><span>♝</span><span>♞</span><span>♜</span></div><div className="welcome-stats"><div><strong>100</strong><span>{en?'Starting Elo':'Başlangıç Elo’su'}</span></div><div><strong>2</strong><span>{en?'Devices, one game':'Cihaz, aynı oyun'}</span></div><div><strong>∞</strong><span>{en?'New possibilities':'Yeni olasılık'}</span></div></div></div>}
    <form className="profile-form" onSubmit={save}>
      <div className="profile-form-heading"><Globe2 size={25}/><div><h2>{onCancel?(en?'Your player profile':'Oyuncu profilin'):(en?'Before your first move':'İlk hamlenden önce')}</h2><p>{en?'Choose how you appear at the board.':'Tahtada nasıl görüneceğini seç.'}</p></div></div>
      <label htmlFor="profile-language">{en?'Language':'Dil'}</label><div className="profile-select"><select id="profile-language" value={language} onChange={e=>onLanguage(e.target.value as Language)}><option value="tr">Türkçe</option><option value="en">English</option></select><ChevronDown size={18}/></div>
      <label htmlFor="profile-country">{en?'Country':'Ülke'}</label><div className="profile-select"><select id="profile-country" required value={country} onChange={e=>setCountry(e.target.value)}><option value="" disabled>{en?'Choose your country':'Ülkeni seç'}</option>{choices.map(c=><option key={c.code} value={c.code}>{countryFlag(c.code)} {c.name}</option>)}</select><ChevronDown size={18}/></div>
      <label htmlFor="profile-name">{en?'First name or nickname':'Adın veya takma adın'}</label><input id="profile-name" required minLength={2} maxLength={24} autoComplete="nickname" value={name} onChange={e=>setName(e.target.value)} placeholder={en?'How should we call you?':'Sana nasıl seslenelim?'}/>
      <label htmlFor="profile-surname">{en?'Last name (optional)':'Soyadın (isteğe bağlı)'}</label><input id="profile-surname" maxLength={40} autoComplete="off" value={surname} onChange={e=>setSurname(e.target.value)} placeholder={en?'You can leave this blank':'Boş bırakabilirsin'}/>
      <p className="profile-privacy"><ShieldCheck size={18}/><span>{en?'Your nickname and country are public. Your last name stays only on this device and is never sent to the server. You do not need to use your real name.':'Adın veya takma adın ve ülken herkese görünür. Soyadın yalnızca bu cihazda kalır, sunucuya gönderilmez. Gerçek adını kullanman gerekmez.'}</span></p>
      {error&&<p className="error-text" role="alert">{error}</p>}
      <button className="primary-button" disabled={busy} type="submit"><Swords size={19}/>{busy?(en?'Saving…':'Kaydediliyor…'):onCancel?(en?'Save profile':'Profili kaydet'):(en?'Enter PoyChess':'PoyChess’e katıl')}</button>
      {onCancel&&<button type="button" className="text-button" onClick={onCancel}>{en?'Cancel':'Vazgeç'}</button>}
      <p className="profile-device-note">{en?'Your Elo is stored online. This browser remembers your player identity; clearing its data or using another device creates a separate profile.':'Elo’n çevrim içi saklanır. Bu tarayıcı oyuncu kimliğini hatırlar; tarayıcı verilerini silmek veya farklı cihaz kullanmak ayrı bir profil oluşturur.'}</p>
    </form>
  </section>;
}
