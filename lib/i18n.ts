import { isLanguage, type Language } from './languages.ts';
import tr from './locales/tr.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
export type Messages = Record<string,string>;
const catalogs:Partial<Record<Language,Messages>>={tr,en};
const loaders:Record<Exclude<Language,'tr'|'en'>,()=>Promise<{default:Messages}>>= {
  'es':()=>import('./locales/modules/es.ts'),
  'fr':()=>import('./locales/modules/fr.ts'),
  'de':()=>import('./locales/modules/de.ts'),
  'it':()=>import('./locales/modules/it.ts'),
  'pt':()=>import('./locales/modules/pt.ts'),
  'ru':()=>import('./locales/modules/ru.ts'),
  'uk':()=>import('./locales/modules/uk.ts'),
  'ar':()=>import('./locales/modules/ar.ts'),
  'fa':()=>import('./locales/modules/fa.ts'),
  'he':()=>import('./locales/modules/he.ts'),
  'hi':()=>import('./locales/modules/hi.ts'),
  'bn':()=>import('./locales/modules/bn.ts'),
  'ur':()=>import('./locales/modules/ur.ts'),
  'zh-CN':()=>import('./locales/modules/zh-CN.ts'),
  'zh-TW':()=>import('./locales/modules/zh-TW.ts'),
  'ja':()=>import('./locales/modules/ja.ts'),
  'ko':()=>import('./locales/modules/ko.ts'),
  'id':()=>import('./locales/modules/id.ts'),
  'ms':()=>import('./locales/modules/ms.ts'),
  'vi':()=>import('./locales/modules/vi.ts'),
  'th':()=>import('./locales/modules/th.ts'),
  'nl':()=>import('./locales/modules/nl.ts'),
  'pl':()=>import('./locales/modules/pl.ts'),
  'ro':()=>import('./locales/modules/ro.ts'),
  'hu':()=>import('./locales/modules/hu.ts'),
  'cs':()=>import('./locales/modules/cs.ts'),
  'sv':()=>import('./locales/modules/sv.ts'),
  'da':()=>import('./locales/modules/da.ts'),
  'no':()=>import('./locales/modules/no.ts'),
  'fi':()=>import('./locales/modules/fi.ts'),
};
const pending:Partial<Record<Language,Promise<void>>>={};
const ids=Object.keys(en);
const keys:Record<string,string>=Object.fromEntries(Object.entries(tr).map(([id,text])=>[text,id]));
const englishKeys:Record<string,string>=Object.fromEntries(Object.entries(en).map(([id,text])=>[text,id]));
export function validateCatalog(messages:unknown):messages is Messages {
  if(!messages||typeof messages!=='object')return false;
  const value=messages as Messages;
  return Object.keys(value).length===ids.length&&ids.every(id=>typeof value[id]==='string'&&value[id].trim()&&
    JSON.stringify((value[id].match(/\{[a-z]+\}/g)||[]).sort())===JSON.stringify(((en as Messages)[id].match(/\{[a-z]+\}/g)||[]).sort()));
}
export async function loadLocale(language:Language):Promise<void> {
  if(!isLanguage(language))throw new Error('Unsupported language');
  if(catalogs[language]||language==='tr'||language==='en')return;
  if(!pending[language])pending[language]=loaders[language]().then(module=>{
    if(!validateCatalog(module.default))throw new Error('Incomplete language catalog');
    catalogs[language]=module.default;
  }).finally(()=>{delete pending[language];});
  return pending[language];
}
export function translate(text:string,language:Language,values:Record<string,string|number>={}):string {
  const trimmed=text.trim();
  const id=keys[trimmed]||englishKeys[trimmed];
  if(id){const value=((catalogs[language]||en) as Messages)[id]||(en as Messages)[id];return text.replace(trimmed,value.replace(/\{([a-z]+)\}/g,(match,key)=>String(values[key]??match)));}
  // Saved/online results use a stable Turkish server representation. Translate
  // only recognized result formats; never run replacements over player names.
  const result=trimmed.match(/^(Beyaz|Siyah) (şah mat ile kazandı\.|süre ile kazandı\.|kazandı\. Rakibi terk etti\.|kazandı\. Oyunu terk ettin\.)$/);
  if(result)return translate('{color} '+result[2],language,{color:translate(result[1],language)});
  return text;
}
