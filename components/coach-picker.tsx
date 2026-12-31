'use client';
import { useId } from 'react';
import { Check } from 'lucide-react';
import { coaches, coachById, type CoachId } from '@/lib/coaches';
import { translate } from '@/lib/i18n';
import type { Language } from '@/lib/languages';

export default function CoachPicker({value,onChange,language}:{value:CoachId;onChange:(value:CoachId)=>void;language:Language}){
  const id=useId();const t=(text:string)=>translate(text,language);
  return <fieldset className="coach-picker"><legend>{t('Eğitmenini seç')}</legend>
    <p className="coach-disclosure">{t('Hayran yapımı sanal eğitmenler; gerçek kişilerle resmî bağlantısı yoktur.')}</p>
    <div className="coach-options">{coaches.map(coach=><label key={coach.id} className={`coach-option coach-${coach.id} ${value===coach.id?'is-selected':''}`}>
      <input type="radio" name={id} value={coach.id} checked={value===coach.id} onChange={()=>onChange(coach.id)}/>
      <span className="coach-portrait" aria-hidden="true"><span>{coach.symbol}</span><small>{coach.initials}</small></span>
      <span className="coach-option-copy"><strong>{coach.fullName}</strong><span>{t(coach.style)}</span></span>
      {value===coach.id&&<Check className="coach-check" size={19} aria-hidden="true"/>}
    </label>)}</div><p className="coach-current" aria-live="polite"><Check size={16} aria-hidden="true"/>{coachById(value).fullName}</p>
  </fieldset>;
}
